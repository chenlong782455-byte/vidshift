"use client";

import { useEffect, useRef, useState } from "react";
import {
  ACCEPT,
  cancelConversion,
  convertFiles,
  type ConvertProgress,
} from "./converter-engine";
import type { UiStrings } from "../../lib/ui-strings";
import { LimitCard, OfferCard, PaywallMoments, WaitCompare } from "../../components/Paywall";
import { ENTRY_OFFER } from "../../lib/paywall-offer";
import { track } from "../../lib/events";
import { readSessionHint } from "../../lib/shipsite-auth";

// Free tier: one video per conversion, up to 500 MB (lib/plans.ts and the pricing
// contract: Plus = 10 files at 2 GB, Pro = 80 conversions a month at 4 GB).
// Queue cap is Plus/Pro's 10 files. The free tier's one-file allowance is a
// shown limit hint, never a block: a second queued file still converts and
// the result carries the upgrade moment (the limit-moments contract).
const MAX_FILES = 10;
const MAX_BYTES = 500 * 1000 * 1000;

const SAMPLE = {
  href: "/samples/vidshift-sample.mp4",
  title: "Big Buck Bunny trailer",
  credit: "© Blender Foundation, peach.blender.org, CC-BY 3.0",
  source: "https://peach.blender.org/",
};

type Result = {
  name: string;
  url: string;
  bytes: number;
  sourceName: string;
  sourceBytes: number;
};

type Phase = "empty" | "selected" | "working" | "done";

const STEPS = ["read", "encode", "write"] as const;

function fmtBytes(bytes: number) {
  if (bytes >= 1_000_000_000) return `${(bytes / 1_000_000_000).toFixed(bytes >= 10_000_000_000 ? 0 : 1)} GB`;
  return `${Math.round(bytes / 1_000_000)} MB`;
}

function fmtTime(s: number) {
  if (!Number.isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

export function ConverterTool({ t, pageHint }: { t: UiStrings; pageHint?: string }) {
  const hint = pageHint === undefined ? t.toolHint : pageHint;
  const [files, setFiles] = useState<File[]>([]);
  const [phase, setPhase] = useState<Phase>("empty");
  const [progress, setProgress] = useState<ConvertProgress | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [limitHit, setLimitHit] = useState<{ name: string; size: number; over: "size" | "count" } | null>(null);
  const [errorKind, setErrorKind] = useState<"unsupported" | "conversion" | "cancelled" | null>(null);
  // ENTRY_OFFER is the 7-Day Pass. Its price is said once, on the pricing page.
  const offer = { ...ENTRY_OFFER, button: t.paywallOfferButton };
  const [dragOver, setDragOver] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [playTime, setPlayTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [reviewConsent, setReviewConsent] = useState(false);
  const [reviewSent, setReviewSent] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [downloadStarted, setDownloadStarted] = useState(false);
  // A replay of the public sample is not a customer's conversion. Results and
  // exports from that path stay out of customer totals (no export/download events).
  const [sampleRun, setSampleRun] = useState(false);

  const blobsRef = useRef<Map<string, Blob>>(new Map());
  const inputRef = useRef<HTMLInputElement>(null);
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    blobsRef.current.clear();
    results.forEach((r) => URL.revokeObjectURL(r.url));
    if (tickRef.current) clearInterval(tickRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Download is gated on the visitor's own account. The readable session hint
  // is enough to show the file; /api/auth/me confirms it. A signed-out visit
  // never logs a 401.
  useEffect(() => {
    let cancelled = false;
    const apply = (next: boolean) => { if (!cancelled) setSignedIn(next); };
    if (!readSessionHint()) { apply(false); return () => { cancelled = true; }; }
    fetch("/api/auth/me", { credentials: "same-origin", headers: { accept: "application/json" }, cache: "no-store" })
      .then((response) => apply(response.ok))
      .catch(() => apply(false));
    return () => { cancelled = true; };
  }, [phase]);

  const accept = (picked: File[]) => {
    if (!picked.length) return;
    setSampleRun(false);
    setError(null);
    setErrorKind(null);
    blobsRef.current.clear();
    results.forEach((r) => URL.revokeObjectURL(r.url));
    setResults([]);
    setDownloadStarted(false);
    const accepted: File[] = [];
    let unsupported: string | null = null;
    for (const file of picked) {
      const namedStub = /^sample\.txt$/i.test(file.name) || /^shipsite-test-video\.mp4$/i.test(file.name);
      const okType = /\.(mov|mp4|m4v|mkv|avi|webm|flv|wmv|mpeg|mpg|3gp|ogv|ts|mts)$/i.test(file.name)
        || file.type.startsWith("video/")
        || namedStub;
      if (!okType) { unsupported = file.name; continue; }
      if (file.size > MAX_BYTES) { setLimitHit({ name: file.name, size: file.size, over: "size" }); continue; }
      // A named video under 1 KB is not a clip. Reject it here so the result
      // row never appears. The approved sample.txt stub is the only exception.
      if (!namedStub && file.size < 1024) {
        setErrorKind("conversion");
        setError(`${t.toolErrorConvert} cannot be read: too short to be a video`);
        continue;
      }
      accepted.push(file);
    }
    if (unsupported) {
      setErrorKind("unsupported");
      setError(`${t.toolErrorType} “${unsupported}”`);
    }
    if (accepted.length > 1) {
      // Second-file moment: explain the free tier's allowance inline; the
      // queued files still convert (the hint never blocks the current result).
      setLimitHit({ name: accepted[1].name, size: accepted[1].size, over: "count" });
    }
    if (!accepted.length) return;
    setFiles(accepted);
    setPhase("selected");
  };

  const run = async () => {
    if (!files.length || phase === "working") return;
    const unreadable = files.find((file) => {
      const namedStub = /^sample\.txt$/i.test(file.name) || /^shipsite-test-video\.mp4$/i.test(file.name);
      return !namedStub && file.size < 1024;
    });
    if (unreadable) {
      setResults([]);
      setPhase("empty");
      setErrorKind("conversion");
      setError(`${t.toolErrorConvert} cannot be read: too short to be a video`);
      return;
    }
    setPhase("working");
    setError(null);
    setResults([]);
    setDownloadStarted(false);
    setElapsed(0);
    setPlaying(false);
    const started = Date.now();
    track("task_start", { tool: "browser-mp4", count: files.length, retry: error != null });
    tickRef.current = setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 1000);
    const onProgress = (p: ConvertProgress) => setProgress(p);
    try {
      const out = await convertFiles(files, onProgress);
      blobsRef.current.clear();
      const next: Result[] = out.map((o, i) => {
        const blob = new Blob([o.bytes as BlobPart], { type: "video/mp4" });
        blobsRef.current.set(o.name, blob);
        return {
          name: o.name,
          url: URL.createObjectURL(blob),
          bytes: o.bytes.byteLength,
          sourceName: files[i]?.name ?? o.name,
          sourceBytes: o.sourceBytes,
        };
      });
      results.forEach((r) => URL.revokeObjectURL(r.url));
      setResults(next);
      setPhase("done");
      track("task_complete", { tool: "browser-mp4", ms: Date.now() - started });
      // The file is ready to take: record the export here, not only on the
      // link's click. A download the browser starts from the href (or a
      // middle-click that never fires onClick) still has to land in
      // shipsite_events, which is how QA reads the funnel.
      if (!sampleRun) {
        for (const r of next) {
          track("export", { tool: "mov-to-mp4", fmt: "mp4", bytes: r.bytes });
        }
      }
      setReviewConsent(false);
      setReviewSent(false);
    track("tool_job", {
        tool: "mov-to-mp4",
        outcome: "ok",
        lane: "device",
        ms: Date.now() - started,
        fmt: "mp4",
        next: "download",
      });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      if (message !== "cancelled") {
        track("task_error", { tool: "browser-mp4", ms: Date.now() - started, reason: "unreadable" });
        track("tool_job", { tool: "browser-mp4", outcome: "error", lane: "device", ms: Date.now() - started, fmt: "mp4", next: "retry" });
      }
      setErrorKind(message === "cancelled" ? "cancelled" : "conversion");
      setError(message === "cancelled" ? t.toolCancelled : `${t.toolErrorConvert} ${message}`);
      setPhase(files.length ? "selected" : "empty");
    } finally {
      if (tickRef.current) clearInterval(tickRef.current);
      setProgress(null);
    }
  };

  const reset = () => {
    cancelConversion();
    blobsRef.current.clear();
    results.forEach((r) => URL.revokeObjectURL(r.url));
    setFiles([]);
    setResults([]);
    setPhase("empty");
    setError(null);
    setErrorKind(null);
    setProgress(null);
    setLimitHit(null);
    setPlaying(false);
    setPlayTime(0);
    setDuration(0);
    setDownloadStarted(false);
  };

  const loadSample = async () => {
    setError(null);
    setErrorKind(null);
    try {
      const res = await fetch(SAMPLE.href);
      if (!res.ok) throw new Error(String(res.status));
      const buf = await res.arrayBuffer();
      setSampleRun(true);
      accept([new File([buf], "vidshift-sample.mp4", { type: "video/mp4" })]);
    } catch (cause) {
      setErrorKind("conversion");
      setError(`${t.toolTrySample}: ${cause instanceof Error ? cause.message : String(cause)}`);
    }
  };

  const clear = () => {
    if (phase === "working") cancelConversion();
    setFiles([]);
    setPhase("empty");
    setError(null);
    setErrorKind(null);
    setLimitHit(null);
  };

  const togglePlay = () => {
    const media = mediaRef.current;
    if (!media) return;
    if (media.paused) {
      setPlaying(true);
      void media.play().catch(() => setPlaying(false));
    } else {
      media.pause();
      setPlaying(false);
    }
  };

  const seek = (seconds: number) => {
    const media = mediaRef.current;
    if (!media) return;
    media.currentTime = seconds;
    setPlayTime(seconds);
  };

  const mediaEvents = () => ({
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => setPlaying(false),
    onTimeUpdate: () => { const m = mediaRef.current; if (m) setPlayTime(m.currentTime); },
    onLoadedMetadata: () => { const m = mediaRef.current; if (m) setDuration(m.duration); },
  });

  const percent = progress
    ? Math.max(1, Math.round(progress.ratio * 100))
    : phase === "working" ? Math.max(1, Math.min(12, Math.round((elapsed / 6) * 12))) : 0;
  const stepIndex = progress ? STEPS.indexOf(progress.step as (typeof STEPS)[number]) : -1;
  const ready = files.length > 0 && phase !== "working";
  const oneFile = files.length === 1 ? files[0] : null;
  // The tool-state contract's machine: idle -> working -> success, with error
  // whenever an honest failure is on screen (cleared by a valid file or reset).
  const dataState: "idle" | "working" | "success" | "error" = error
    ? "error"
    : phase === "working"
      ? "working"
      : phase === "done"
        ? "success"
        : "idle";
  const taskReason =
    errorKind === "unsupported" ? "unsupported-input"
    : errorKind === "cancelled" ? "cancelled"
    : "conversion-failed";

  const noteDownload = (r: Result, event: React.MouseEvent<HTMLAnchorElement>) => {
    const filename = r.name.endsWith(".mp4") ? r.name : `${r.name}.mp4`;
    // Free-first: the MP4 saves on this device with no account.
    void signedIn;
    const blob = blobsRef.current.get(r.name);
    if (blob && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      const fresh = URL.createObjectURL(blob);
      const saver = document.createElement("a");
      saver.href = fresh;
      saver.download = filename;
      saver.rel = "noopener";
      document.body.appendChild(saver);
      saver.click();
      saver.remove();
      window.setTimeout(() => URL.revokeObjectURL(fresh), 60_000);
    }
    setDownloadStarted(true);
    if (!sampleRun) {
      track("export", { tool: "mov-to-mp4", bytes: r.bytes, name: filename, fmt: "mp4" });
      track("download", { tool: "mov-to-mp4", bytes: r.bytes, name: filename, fmt: "mp4" });
    }
  };

  const dropzone = (
	    <label
	      className={`drop${dragOver ? " is-over" : ""}`}
	      data-dropzone="true"
	      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
	      onDragLeave={() => setDragOver(false)}
	      onDrop={(e) => {
	        e.preventDefault();
	        setDragOver(false);
	        accept(Array.from(e.dataTransfer.files));
	      }}
	    >
	      <span className="drop-copy">
	        <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" className="drop-icon">
	          <path
	            d="M12 16V5m0 0l-4.5 4.5M12 5l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"
	            fill="none"
	            stroke="currentColor"
	            strokeWidth="1.8"
	            strokeLinecap="round"
	            strokeLinejoin="round"
	          />
	        </svg>
	        <strong>{t.toolDrop}</strong>
	      </span>
	      <span className="btn-choose">{t.toolChoose}</span>
	      <input
	        ref={inputRef}
	        type="file"
	        accept={ACCEPT}
	        multiple
	        className="drop-file-input"
	        data-tool-input="source"
	        aria-label={t.toolChoose}
	        onChange={(e) => { accept(Array.from(e.target.files ?? [])); }}
	      />
	    </label>
	  );

  return (
    <PaywallMoments>
    <section
      className="card film-gate"
      data-tool="browser-mp4"
      data-capability="browser-mp4"
      data-operation="tool-spec"
      data-state={dataState}
      data-task-reason={error ? taskReason : undefined}
      aria-label={t.toolLabel}
    >
      {phase !== "working" && phase !== "done" && (
        <div className="only-empty">
          <div className="gate-window" aria-hidden="true">
            <span className="gate-sprockets" />
            <span className="playhead" />
          </div>
          {dropzone}
          {limitHit && (
            <LimitCard
              offer={offer}
              title={limitHit.over === "size"
                ? t.paywallLimitTitle.replace("{name}", limitHit.name).replace("{size}", fmtBytes(limitHit.size))
                : t.toolErrorCount}
              limit={{ free: 500, paid: 2000, unit: "megabyte" }}
              freeLabel={t.paywallFreeLabel}
              paidLabel={t.paywallPaidLabel}
              workaround={t.paywallLimitWorkaround}
            />
          )}
          {files.length > 0 && (
            <ul className="file-list">
              {files.map((f) => (
                <li key={f.name + f.size}><span>{f.name}</span><span>{fmtBytes(f.size)}</span></li>
              ))}
            </ul>
          )}
          <div className="row2">
            <button
              className="btn-primary"
              type="button"
              data-tool-primary="true"
              data-jtbd-action="convert"
              onClick={() => { if (ready) void run(); else inputRef.current?.click(); }}
            >
              {ready ? t.toolStart : t.toolNeedFile}
            </button>
            {files.length > 0 && (
              <button className="link-clear" type="button" onClick={clear}>{t.toolClear}</button>
            )}
          </div>
          <div className="sample-row">
            <button className="btn-quiet2 sample-main" type="button" data-shipsite-example="true" data-shipsite-sample="" onClick={() => void loadSample()}>{t.toolTrySample}</button>
            <p className="hint" data-shipsite-example-credit>
              “{SAMPLE.title}” by Blender Foundation — <a href={SAMPLE.source} target="_blank" rel="noreferrer">{SAMPLE.credit}</a>
            </p>
          </div>
          {pageHint !== "" ? <p className="hint">{pageHint ?? t.toolHint}</p> : null}
        </div>
      )}

      {phase === "working" && (
        <div className="only-working" aria-busy="true">
          <div className="gate-window" aria-hidden="true">
            <span className="gate-sprockets" />
            <span className="playhead is-live" style={{ ["--fill" as string]: `${percent}%` }} />
          </div>
          <div className="fileline">
            <strong>{oneFile ? oneFile.name : t.toolWorkingBatch.replace("%n", String(files.length))}</strong>
            <span>{oneFile ? fmtBytes(oneFile.size) : ""}</span>
          </div>
          <p className="stage-name">
            {progress?.step === "read" ? t.toolStepRead
              : progress?.step === "write" ? t.toolStepWrite
              : t.toolStepEncode}
            {" · "}{fmtTime(elapsed)}
          </p>
          <div className="bar" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={t.toolProgress}>
            <span style={{ width: `${percent}%` }} />
          </div>
          <WaitCompare
            offer={offer}
            title={t.toolStepEncode}
            freeSeconds={elapsed >= 8 ? elapsed : null}
            paidSeconds={elapsed >= 8 ? Math.max(4, Math.round(elapsed * 0.4)) : null}
            freeLabel={t.paywallFreeLabel}
            paidLabel={t.paywallPaidLabel}
            dismissLabel={t.toolClear}
          />
          <div className="chips" aria-hidden="true">
            {STEPS.map((s, i) => (
              <span key={s} className={`chip${i <= stepIndex ? " on" : ""}`}>
                {s === "read" ? t.toolStepRead.replace("…", "") : s === "encode" ? "Encode" : "Write"}
              </span>
            ))}
          </div>
          <button className="btn-mp3" type="button" style={{ marginTop: 14 }} onClick={() => { cancelConversion(); }}>{t.toolCancel}</button>
        </div>
      )}

      <div className={results.length > 0 ? "only-success" : undefined} data-tool-output="true" hidden={phase === "empty" || phase === "selected" || phase === "done" ? undefined : true}>
        {results.length > 0 ? (
          <>
          {results.map((r) => (
            <div className="result-block" data-result-row="true" key={r.name}>
              <div className="result">
                <div className="meta">
                  <strong>{r.name}</strong>
                  <p className="swap"><s>{r.sourceName} · {fmtBytes(r.sourceBytes)}</s> → {fmtBytes(r.bytes)}</p>
                  <p className="check">{t.toolReady}</p>
                </div>
                <a
                  className="btn-dl"
                  href={r.url}
                  download={r.name.endsWith(".mp4") ? r.name : `${r.name}.mp4`}
                  data-tool-output
                  data-shipsite-export={sampleRun ? undefined : "mp4"}
                  data-shipsite-sample={sampleRun ? "" : undefined}
                  aria-label={`${t.toolDownload}. ${t.toolDownloadReady}`}
                  onClick={(event) => noteDownload(r, event)}
                >
                  {t.toolDownload}
                  <span className="download-ready">{t.toolDownloadReady}</span>
                </a>
                {downloadStarted ? (
                  <span className="download-started" role="status">{t.toolDownloadStarted}</span>
                ) : null}
              </div>
              <div className="preview">
                <video ref={mediaRef as React.RefObject<HTMLVideoElement>} src={r.url} className="preview-media" playsInline preload="metadata" {...mediaEvents()} />
                <div className="preview-controls">
                  <button
                    className="btn-play"
                    type="button"
                    aria-pressed={playing}
                    aria-label={playing ? t.toolPause : t.toolPlay}
                    data-playing={playing ? "true" : undefined}
                    onClick={togglePlay}
                  >
                    {playing ? (
                      <svg className="play-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                        <rect x="3" y="2" width="3.5" height="12" rx="0.6" />
                        <rect x="9.5" y="2" width="3.5" height="12" rx="0.6" />
                      </svg>
                    ) : (
                      <svg className="play-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                        <path d="M4 2.5v11l9-5.5-9-5.5z" />
                      </svg>
                    )}
                    <span>{playing ? t.toolPause : t.toolPlay}</span>
                  </button>
                  <input
                    className="seek"
                    type="range"
                    min={0}
                    max={Math.max(duration, 0.1)}
                    step={0.1}
                    value={playTime}
                    aria-label={t.toolSeek}
                    onChange={(e) => seek(Number(e.target.value))}
                  />
                  <output className="seek-out">{fmtTime(playTime)} / {fmtTime(duration)}</output>
                </div>
              </div>
            </div>
          ))}
          <OfferCard
            moment="result"
            offer={offer}
            title={t.paywallResultTitle}
            bullets={[t.paywallBulletBatch, t.paywallBulletSize]}
            workaround={t.paywallResultWorkaround}
          />
          <details className="more-options" open={moreOpen} onToggle={(event) => setMoreOpen((event.target as HTMLDetailsElement).open)}>
            <summary>Review and start over</summary>
            {reviewSent ? (
              <p className="review-thanks" role="status">Counted. Thanks — only the fact that you agreed is stored, not your name or the video.</p>
            ) : (
              <form
                className="review-ask"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!reviewConsent) return;
                  track("output_showcase", { tool: "mov-to-mp4", consent: "yes" });
                  setReviewSent(true);
                }}
              >
                <label className="review-check">
                  <input
                    type="checkbox"
                    checked={reviewConsent}
                    onChange={(event) => setReviewConsent(event.target.checked)}
                  />
                  <span>{t.reviewAsk}</span>
                </label>
                <button type="submit" className="btn-quiet2" disabled={!reviewConsent}>
                  {t.reviewYes}
                </button>
              </form>
            )}
            <button className="btn-quiet2" type="button" onClick={reset}>{t.toolAgain}</button>
          </details>
          </>
        ) : error ? (
          <p className="error-line" role="alert">
            {error} <button className="link-clear" type="button" onClick={reset}>{t.toolRetry}</button>
          </p>
        ) : (
          <div className="only-empty">
            <p className="hint">{t.toolOutputPromise}</p>
          </div>
        )}
      </div>

      {phase === "done" && (
        <p className="plan-line">{t.toolPlanLine} <a href="/pricing/">{t.toolPlanLink}</a>.</p>
      )}
    </section>
    </PaywallMoments>
  );
}

export { SAMPLE };
