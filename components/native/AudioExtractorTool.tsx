"use client";

import { useEffect, useRef, useState } from "react";
import {
  ACCEPT,
  cancelConversion,
  extractAudio,
  type ConvertProgress,
} from "./converter-engine";
import type { UiStrings } from "../../lib/ui-strings";
import { LimitCard, OfferCard, PaywallMoments } from "../../components/Paywall";
import { ENTRY_OFFER } from "../../lib/paywall-offer";
import { SAMPLE } from "./ConverterTool";

// The mp3-extract tool (tool-specs.json): reads local video files with an audio
// track and hands back MP3 files, in the same in-browser ffmpeg lane as the MP4
// converter. The source never leaves the device. Free tier: one video per run,
// up to 200 MB; Regular and Studio lift the batch and size limits on this device.
const MAX_FILES = 30;
const MAX_BYTES = 200 * 1000 * 1000;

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

export function AudioExtractorTool({ t }: { t: UiStrings }) {
  const [files, setFiles] = useState<File[]>([]);
  const [phase, setPhase] = useState<Phase>("empty");
  const [progress, setProgress] = useState<ConvertProgress | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [limitHit, setLimitHit] = useState<{ name: string; size: number; over: "size" | "count" } | null>(null);
  const [errorKind, setErrorKind] = useState<"unsupported" | "conversion" | "cancelled" | null>(null);
  const offer = { ...ENTRY_OFFER, button: t.paywallOfferButton };
  const [dragOver, setDragOver] = useState(false);
  const [playingIdx, setPlayingIdx] = useState<number | null>(null);
  const [times, setTimes] = useState<Record<number, number>>({});
  const [durations, setDurations] = useState<Record<number, number>>({});
  const [elapsed, setElapsed] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const mediaRefs = useRef<(HTMLAudioElement | null)[]>([]);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    results.forEach((r) => URL.revokeObjectURL(r.url));
    if (tickRef.current) clearInterval(tickRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const accept = (picked: File[]) => {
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
      setLimitHit({ name: accepted[1].name, size: accepted[1].size, over: "count" });
    }
    if (!accepted.length) return;
    setFiles(accepted);
    setPhase("selected");
  };

  const run = async () => {
    if (!files.length || phase === "working") return;
    setPhase("working");
    setError(null);
    setResults([]);
    setElapsed(0);
    setPlayingIdx(null);
    const started = Date.now();
    tickRef.current = setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 1000);
    const onProgress = (p: ConvertProgress) => setProgress(p);
    try {
      const out = await extractAudio(files, onProgress);
      const next: Result[] = out.map((o, i) => ({
        name: o.name,
        url: URL.createObjectURL(new Blob([o.bytes as BlobPart], { type: "audio/mpeg" })),
        bytes: o.bytes.byteLength,
        sourceName: files[i]?.name ?? o.name,
        sourceBytes: o.sourceBytes,
      }));
      results.forEach((r) => URL.revokeObjectURL(r.url));
      mediaRefs.current = [];
      setResults(next);
      setPhase("done");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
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
    results.forEach((r) => URL.revokeObjectURL(r.url));
    setFiles([]);
    setResults([]);
    setPhase("empty");
    setError(null);
    setErrorKind(null);
    setProgress(null);
    setLimitHit(null);
    setPlayingIdx(null);
    setTimes({});
    setDurations({});
  };

  const clear = () => {
    if (phase === "working") cancelConversion();
    setFiles([]);
    setPhase("empty");
    setError(null);
    setErrorKind(null);
    setLimitHit(null);
  };

  const togglePlay = (idx: number) => {
    const media = mediaRefs.current[idx];
    if (!media) return;
    if (media.paused) { void media.play(); } else { media.pause(); }
  };

  const seek = (idx: number, seconds: number) => {
    const media = mediaRefs.current[idx];
    if (!media) return;
    media.currentTime = seconds;
    setTimes((prev) => ({ ...prev, [idx]: seconds }));
  };

  const mediaEvents = (idx: number) => ({
    onPlay: () => setPlayingIdx(idx),
    onPause: () => setPlayingIdx((cur) => (cur === idx ? null : cur)),
    onEnded: () => setPlayingIdx((cur) => (cur === idx ? null : cur)),
    onTimeUpdate: () => {
      const m = mediaRefs.current[idx];
      if (m) setTimes((prev) => ({ ...prev, [idx]: m.currentTime }));
    },
    onLoadedMetadata: () => {
      const m = mediaRefs.current[idx];
      if (m) setDurations((prev) => ({ ...prev, [idx]: m.duration }));
    },
  });

  const percent = progress
    ? Math.max(1, Math.round(progress.ratio * 100))
    : phase === "working" ? Math.max(1, Math.min(12, Math.round((elapsed / 6) * 12))) : 0;
  const stepIndex = progress ? STEPS.indexOf(progress.step as (typeof STEPS)[number]) : -1;
  const ready = files.length > 0 && phase !== "working";
  const oneFile = files.length === 1 ? files[0] : null;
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

  return (
    <PaywallMoments>
    <section
      className="card"
      id="mp3-extract-tool"
      data-tool="mp3-extract"
      data-capability="mp3-extract"
      data-operation="tool-spec"
      data-state={dataState}
      data-task-reason={error ? taskReason : undefined}
      aria-label={t.mp3Label}
    >
      <h2>{t.mp3CardTitle}</h2>

      {phase !== "working" && phase !== "done" && (
        <div className="only-empty">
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
              <strong>{t.mp3Drop}</strong>
            </div>
            <button className="btn-quiet2" type="button" onClick={() => inputRef.current?.click()}>{t.toolChoose}</button>
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT}
              multiple
              className="visually-hidden-input"
              data-tool-input="files-audio"
              aria-label={t.toolChoose}
              tabIndex={-1}
              onChange={(e) => { accept(Array.from(e.target.files ?? [])); }}
            />
          </div>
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
              data-jtbd-action="extract-audio"
              aria-disabled={!ready}
              onClick={() => { if (ready) void run(); else inputRef.current?.click(); }}
            >
              {ready ? t.toolMp3Start : t.mp3NeedFile}
            </button>
            {files.length > 0 && (
              <button className="link-clear" type="button" onClick={clear}>{t.toolClear}</button>
            )}
          </div>
          <p className="hint">{t.mp3Hint}</p>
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
              : progress?.step === "write" ? t.mp3StepWrite
              : t.toolMp3StepEncode}
            {" · "}{fmtTime(elapsed)}
          </p>
          <div className="bar" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={t.toolProgress}>
            <i style={{ width: `${percent}%` }} />
          </div>
          <div className="chips" aria-hidden="true">
            {STEPS.map((s, i) => (
              <span key={s} className={`chip${i <= stepIndex ? " on" : ""}`}>
                {s === "read" ? t.toolStepRead.replace("…", "") : s === "encode" ? t.toolMp3StepEncode.replace("Extracting the audio track to MP3…", "Extract audio").replace("…", "") : "Write"}
              </span>
            ))}
          </div>
          <button className="btn-mp3" type="button" style={{ marginTop: 14 }} onClick={() => { cancelConversion(); }}>{t.toolCancel}</button>
        </div>
      )}

      <div className={results.length > 0 ? "only-success" : undefined} data-tool-output="true">
        {results.length > 0 ? (
          <>
          {results.map((r, idx) => (
            <div className="result-block" data-result-row="true" key={r.name + idx}>
              <div className="result">
                <div className="meta">
                  <strong>{r.name}</strong>
                  <p className="swap"><s>{r.sourceName} · {fmtBytes(r.sourceBytes)}</s> → {fmtBytes(r.bytes)}</p>
                  <p className="check">{t.toolMp3Ready}</p>
                </div>
                <a className="btn-dl" href={r.url} download={r.name}>{t.toolMp3Download}</a>
              </div>
              <div className="preview">
                <audio
                  ref={(el) => { mediaRefs.current[idx] = el; }}
                  src={r.url}
                  className="preview-media"
                  preload="metadata"
                  {...mediaEvents(idx)}
                />
                <div className="preview-controls">
                  <button className="btn-mp3" type="button" aria-pressed={playingIdx === idx} onClick={() => togglePlay(idx)}>
                    {playingIdx === idx ? t.toolPause : t.toolPlay}
                  </button>
                  <input
                    className="seek"
                    type="range"
                    min={0}
                    max={Math.max(durations[idx] ?? 0, 0.1)}
                    step={0.1}
                    value={times[idx] ?? 0}
                    aria-label={t.toolSeek}
                    onChange={(e) => seek(idx, Number(e.target.value))}
                  />
                  <output className="seek-out">{fmtTime(times[idx] ?? 0)} / {fmtTime(durations[idx] ?? 0)}</output>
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
          <div className="row2">
            <button className="btn-quiet2" type="button" onClick={reset}>{t.toolAgainBatch}</button>
          </div>
          <p className="hint">{SAMPLE.title} — {SAMPLE.credit}</p>
          </>
        ) : error ? (
          <p className="error-line" role="alert">
            {error} <button className="link-clear" type="button" onClick={reset}>{t.toolRetry}</button>
          </p>
        ) : (
          <p className="hint">{t.mp3OutputPromise}</p>
        )}
      </div>

      <p className="plan-line">{t.toolPlanLine} <a href="/pricing/">{t.toolPlanLink}</a>.</p>
    </section>
    </PaywallMoments>
  );
}
