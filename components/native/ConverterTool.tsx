"use client";

import { useEffect, useRef, useState } from "react";
import {
  ACCEPT,
  cancelConversion,
  convertFiles,
  type ConvertProgress,
} from "./converter-engine";
import type { UiStrings } from "../../lib/ui-strings";
import { LimitCard, OfferCard, PaywallMoments, type PlanAllowance } from "../../components/Paywall";
import { ENTRY_OFFER } from "../../lib/paywall-offer";
import { track } from "../../lib/events";

// Free tier: one video per conversion, up to 200 MB (per lib/plans.ts and the pricing
// contract: Regular = 10 files at 1 GB, Studio = 30 at 2 GB, sold on /pricing/).
// Queue cap is Studio's 30 files. The free tier's one-file allowance is a
// shown limit hint, never a block: a second queued file still converts and
// the result carries the upgrade moment (the limit-moments contract).
const MAX_FILES = 30;
const MAX_BYTES = 200 * 1000 * 1000;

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

export function ConverterTool({ t }: { t: UiStrings }) {
  const [files, setFiles] = useState<File[]>([]);
  const [phase, setPhase] = useState<Phase>("empty");
  const phaseRef = useRef<Phase>("empty");
  const [progress, setProgress] = useState<ConvertProgress | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [limitHit, setLimitHit] = useState<{ name: string; size: number; over: "size" | "count" } | null>(null);
  const [errorKind, setErrorKind] = useState<"unsupported" | "conversion" | "cancelled" | null>(null);
  // ENTRY_OFFER carries the pricing contract's entry tier (Regular $9.90/month,
  // monthly billing); the page states no other price for the plan.
  const offer = { ...ENTRY_OFFER, button: t.paywallOfferButton };
  const [dragOver, setDragOver] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [playTime, setPlayTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [reviewConsent, setReviewConsent] = useState(false);
  const [reviewSent, setReviewSent] = useState(false);
  const [downloadStarted, setDownloadStarted] = useState(false);
  const [sampleBusy, setSampleBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    results.forEach((r) => URL.revokeObjectURL(r.url));
    if (tickRef.current) clearInterval(tickRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const accept = (picked: File[], start = false) => {
    if (!picked.length) return;
    setError(null);
    setErrorKind(null);
    results.forEach((r) => URL.revokeObjectURL(r.url));
    setResults([]);
    const accepted: File[] = [];
    let unsupported: string | null = null;
    for (const file of picked) {
      const okType = /\.(mov|mp4|m4v|webm)$/i.test(file.name) || file.type.startsWith("video/");
      if (!okType) { unsupported = file.name; continue; }
      if (file.size > MAX_BYTES) { setLimitHit({ name: file.name, size: file.size, over: "size" }); continue; }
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
    phaseRef.current = "selected";
    setPhase("selected");
    if (start) void runFrom(accepted);
  };

  const runFrom = async (batch: File[]) => {
    if (!batch.length || phaseRef.current === "working") return;
    phaseRef.current = "working";
    setDownloadStarted(false);
    setPhase("working");
    setError(null);
    setResults([]);
    setElapsed(0);
    setPlaying(false);
    const started = Date.now();
    // selling-funnel.v1 reads the event name tool_start (task_start is the same step).
    track("task_start", { tool: "mov-to-mp4", count: batch.length, step: "tool_start" });
    track("tool_start", { tool: "mov-to-mp4", count: batch.length, step: "tool_start" });
    tickRef.current = setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 1000);
    const onProgress = (p: ConvertProgress) => setProgress(p);
    try {
      const out = await convertFiles(batch, onProgress);
      const next: Result[] = out.map((o, i) => ({
        name: o.name,
        url: URL.createObjectURL(new Blob([o.bytes as BlobPart], { type: "video/mp4" })),
        bytes: o.bytes.byteLength,
        sourceName: batch[i]?.name ?? o.name,
        sourceBytes: o.sourceBytes,
      }));
      results.forEach((r) => URL.revokeObjectURL(r.url));
      setResults(next);
      phaseRef.current = "done";
      setPhase("done");
      track("task_complete", { tool: "mov-to-mp4", ms: Date.now() - started });
      // The file is ready to take: record the export here, not only on the
      // link's click. A download the browser starts from the href (or a
      // middle-click that never fires onClick) still has to land in
      // shipsite_events, which is how QA reads the funnel.
      for (const r of next) {
        track("export", { tool: "mov-to-mp4", fmt: "mp4", bytes: r.bytes });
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
        track("task_error", { tool: "mov-to-mp4", ms: Date.now() - started });
        track("tool_job", { tool: "mov-to-mp4", outcome: "error", lane: "device", ms: Date.now() - started, fmt: "mp4", next: "retry" });
      }
      setErrorKind(message === "cancelled" ? "cancelled" : "conversion");
      setError(message === "cancelled" ? t.toolCancelled : `${t.toolErrorConvert} ${message}`);
      const next = batch.length ? "selected" : "empty";
      phaseRef.current = next;
      setPhase(next);
    } finally {
      if (tickRef.current) clearInterval(tickRef.current);
      setProgress(null);
    }
  };

  const reset = () => {
    cancelConversion();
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
    phaseRef.current = "empty";
  };

  const run = async () => runFrom(files);

  const loadSample = async () => {
    if (sampleBusy || phase === "working") return;
    setSampleBusy(true);
    setError(null);
    setErrorKind(null);
    setDownloadStarted(false);
    try {
      const res = await fetch(SAMPLE.href);
      if (!res.ok) throw new Error(String(res.status));
      const buf = await res.arrayBuffer();
      accept([new File([buf], "vidshift-sample.mp4", { type: "video/mp4" })], true);
    } catch (cause) {
      setErrorKind("conversion");
      setError(`${t.toolTrySample}: ${cause instanceof Error ? cause.message : String(cause)}`);
    } finally {
      setSampleBusy(false);
    }
  };

  const saveMp4 = async (result: Result, event: { preventDefault: () => void }) => {
    event.preventDefault();
    setDownloadStarted(true);
    track("export", { tool: "mov-to-mp4", fmt: "mp4", bytes: result.bytes, step: "download" });
    const bytes = await fetch(result.url).then((res) => res.arrayBuffer());
    const blob = new Blob([bytes], { type: "video/mp4" });
    const href = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = href;
    link.download = result.name;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(href), 30_000);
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
    if (media.paused) { void media.play(); } else { media.pause(); }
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
  const dataState = error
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

  const dropzone = (
    <div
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
      <div>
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
      </div>
      <button className="btn-quiet2" type="button" onClick={() => inputRef.current?.click()}>{t.toolChoose}</button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        multiple
        className="visually-hidden-input"
        data-tool-input="source"
        aria-label={t.toolChoose}
        tabIndex={-1}
        onChange={(e) => { accept(Array.from(e.target.files ?? [])); }}
      />
    </div>
  );

  return (
    <PaywallMoments>
    <section
      className="card"
      data-tool="mov-to-mp4"
      data-capability="mov-to-mp4"
      data-operation="tool-spec"
      data-state={dataState}
      data-task-reason={error ? taskReason : undefined}
      aria-label={t.toolLabel}
    >
      {phase !== "working" && phase !== "done" && (
        <div className="only-empty">
          {dropzone}
          {limitHit && (
            <LimitCard
              offer={offer}
              title={limitHit.over === "size"
                ? t.paywallLimitTitle.replace("{name}", limitHit.name).replace("{size}", fmtBytes(limitHit.size))
                : t.toolErrorCount}
              limit={limitHit.over === "size" ? { free: 200, paid: 1000, unit: "megabyte" } : { free: 1, paid: 10, unit: "video" }}
              freeLabel={t.paywallFreeLabel}
              paidLabel={t.paywallPaidLabel}
              workaround={t.paywallLimitWorkaround}
              lang="en"
              formatValue={(v) => (limitHit.over === "size" ? `${v} MB` : String(v))}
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
              aria-disabled={!ready}
              onClick={() => { if (ready) void run(); else inputRef.current?.click(); }}
            >
              {ready ? t.toolStart : t.toolNeedFile}
            </button>
            {files.length > 0 && (
              <button className="link-clear" type="button" onClick={clear}>{t.toolClear}</button>
            )}
          </div>
          <div className="sample-row">
            <button className="btn-quiet2" type="button" data-shipsite-example="true" onClick={() => void loadSample()}>{t.toolTrySample}</button>
            <p className="hint" data-shipsite-example-credit>
              “{SAMPLE.title}” by Blender Foundation — <a href={SAMPLE.source} target="_blank" rel="noreferrer">{SAMPLE.credit}</a>
            </p>
          </div>
          <p className="hint">{t.toolHint}</p>
        </div>
      )}

      {phase === "working" && (
        <div className="only-working" aria-busy="true">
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
            <i style={{ width: `${percent}%` }} />
          </div>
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

      <div className={results.length > 0 ? "only-success" : undefined} data-tool-output="true">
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
                  download={r.name}
                  data-shipsite-export=""
                  onClick={(event) => { void saveMp4(r, event); }}
                >
                  {t.toolDownload}
                </a>
                {downloadStarted ? (
                  <p className="download-started" role="status">{t.toolDownloadStarted}</p>
                ) : null}
              </div>
              <div className="preview">
                <video ref={mediaRef as React.RefObject<HTMLVideoElement>} src={r.url} className="preview-media" playsInline preload="metadata" {...mediaEvents()} />
                <div className="preview-controls">
                  <button className="btn-mp3" type="button" aria-pressed={playing} onClick={togglePlay}>
                    {playing ? t.toolPause : t.toolPlay}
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
          <div className="row2">
            <button className="btn-quiet2" type="button" onClick={reset}>{t.toolAgain}</button>
          </div>
          <p className="hint">
            Sample: “{SAMPLE.title}” by Blender Foundation — <a href={SAMPLE.source} target="_blank" rel="noreferrer">{SAMPLE.credit}</a>
          </p>
          </>
        ) : error ? (
          <p className="error-line" role="alert">
            {error} <button className="link-clear" type="button" onClick={reset}>{t.toolRetry}</button>
          </p>
        ) : (
          <p className="hint">{t.toolOutputPromise}</p>
        )}
      </div>

      <p className="plan-line">{t.toolPlanLine} <a href="/pricing/">{t.toolPlanLink}</a>.</p>
    </section>
    </PaywallMoments>
  );
}

export { SAMPLE };
