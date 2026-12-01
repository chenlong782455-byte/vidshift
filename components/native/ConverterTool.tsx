"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { UiStrings } from "../../lib/ui-strings";
import { renderCopy } from "../../lib/render-copy";
import {
  cancelConversion,
  convertFiles,
  EXTENSIONS,
  type ConvertProgress,
} from "./converter-engine";

type Phase = "idle" | "selected" | "working" | "done" | "error";
type Result = { name: string; url: string; size: number; sourceBytes: number };
type PlanLimits = { maxFiles: number; maxBytes: number };

const fill = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((out, [key, value]) => out.replaceAll(`{${key}}`, String(value)), text);
const clock = (seconds: number) =>
  `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.floor(Math.max(0, seconds)) % 60).padStart(2, "0")}`;
const megabytes = (bytes: number) => `${(bytes / 1_000_000).toFixed(1)} MB`;

export function ConverterTool({
  strings: t,
  title,
  lede,
}: {
  strings: UiStrings;
  title?: ReactNode;
  lede?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [files, setFiles] = useState<File[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [active, setActive] = useState(0);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<ConvertProgress | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [drag, setDrag] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [playTime, setPlayTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [plan, setPlan] = useState<PlanLimits>({ maxFiles: 1, maxBytes: 200_000_000 });
  const [hint, setHint] = useState("");

  useEffect(() => {
    fetch("/api/pay/plan")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        const limits = data?.plan?.limits;
        if (limits && Number.isFinite(limits.max_files_per_batch) && Number.isFinite(limits.max_file_bytes)) {
          setPlan({ maxFiles: limits.max_files_per_batch, maxBytes: limits.max_file_bytes });
        }
      })
      .catch(() => undefined);
    return () => {
      cancelConversion();
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  useEffect(() => () => results.forEach((result) => URL.revokeObjectURL(result.url)), [results]);

  const clearResults = () => {
    videoRef.current?.pause();
    results.forEach((result) => URL.revokeObjectURL(result.url));
    setResults([]);
    setPlaying(false);
    setPlayTime(0);
    setDuration(0);
  };

  const reject = (message: string) => {
    clearResults();
    setFiles([]);
    setError(message);
    setPhase("error");
    setProgress(null);
  };

  const pick = (list: FileList | File[] | null) => {
    const chosen = Array.from(list ?? []);
    if (!chosen.length) return;
    if (chosen.length > plan.maxFiles) {
      reject(fill(t.toolErrorCount, { count: plan.maxFiles }));
      return;
    }
    const bad = chosen.find((file) => !EXTENSIONS.some((ext) => file.name.toLowerCase().endsWith(`.${ext}`)));
    if (bad) {
      reject(t.toolErrorType);
      return;
    }
    const large = chosen.find((file) => file.size > plan.maxBytes);
    if (large) {
      reject(fill(t.toolErrorSize, { mb: Math.round(plan.maxBytes / 1_000_000) }));
      return;
    }
    clearResults();
    setFiles(chosen);
    setError("");
    setHint("");
    setPhase("selected");
    setProgress(null);
    setElapsed(0);
  };

  const start = async () => {
    if (phase === "working") return;
    if (!files.length) {
      setHint(t.toolNeedFile);
      inputRef.current?.click();
      return;
    }
    cancelConversion();
    clearResults();
    setError("");
    setHint("");
    setPhase("working");
    setElapsed(0);
    const started = Date.now();
    timer.current = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 500);
    try {
      if (files.length > 1) {
        const response = await fetch("/api/pay/plan", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ queue_id: crypto.randomUUID(), count: files.length }),
        });
        if (!response.ok) throw new Error(t.toolErrorQueue);
      }
      const encoded = await convertFiles(files, (next) => setProgress(next));
      const made = encoded.map((result) => ({
        name: result.name,
        url: URL.createObjectURL(new Blob([result.bytes.slice().buffer as ArrayBuffer], { type: "video/mp4" })),
        size: result.bytes.byteLength,
        sourceBytes: result.sourceBytes,
      }));
      if (!made.length) throw new Error(t.toolErrorConvert);
      setResults(made);
      setActive(0);
      setPhase("done");
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") {
        setPhase(files.length ? "selected" : "idle");
        setError("");
      } else {
        setError(t.toolErrorConvert);
        setPhase("error");
      }
    } finally {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
    }
  };

  const cancel = () => {
    cancelConversion();
    setPhase(files.length ? "selected" : "idle");
    setProgress(null);
    setError("");
  };

  const reset = () => {
    cancelConversion();
    clearResults();
    setFiles([]);
    setPhase("idle");
    setProgress(null);
    setError("");
    setHint("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const togglePlay = async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (video.paused) await video.play();
      else video.pause();
    } catch {
      setPlaying(false);
    }
  };

  const selectResult = (index: number) => {
    videoRef.current?.pause();
    setActive(index);
    setPlaying(false);
    setPlayTime(0);
    setDuration(0);
  };

  const percent = progress ? Math.round(progress.ratio * 100) : 0;
  const step = progress?.step === "read" ? t.toolStepRead : progress?.step === "write" ? t.toolStepWrite : t.toolStepEncode;
  const state = phase === "working" ? "working" : phase === "done" ? "result" : phase === "error" ? "error" : "idle";
  const primary = phase === "error" && files.length
    ? t.toolRetry
    : files.length > 1
      ? fill(t.toolStartBatch, { count: files.length })
      : files.length
        ? t.toolStart
        : t.toolAdd;
  const currentResult = results[active];

  return (
    <div
      id="converter"
      className="converter"
      data-tool="local-mp4-handoff"
      data-capability="local-mp4-handoff"
      data-operation="tool-spec"
      data-state={state}
      data-task-reason={phase === "error" ? "conversion_failed" : undefined}
    >
      {title ? <h1 id="hero-title">{title}</h1> : null}
      {lede ? <p className="lede">{renderCopy(lede, "hero")}</p> : null}
      <div className="converter-head">
        <h2>{t.toolRegion}</h2>
      </div>
      <div
        className={`drop-zone${drag ? " is-dragging" : ""}${files.length ? " has-file" : ""}`}
        onDragOver={(event) => { event.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(event) => { event.preventDefault(); setDrag(false); pick(event.dataTransfer.files); }}
      >
        <input
          ref={inputRef}
          id="video-input"
          data-tool-input="source"
          type="file"
          className="file-input"
          aria-label={t.toolChoose}
          accept=".mov,.mp4,.m4v,.webm,video/quicktime,video/mp4,video/webm,video/x-m4v"
          multiple={plan.maxFiles > 1}
          onChange={(event) => pick(event.target.files)}
        />
        <svg className="upload-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 16V3m0 0L7 8m5-5 5 5M4 14v6h16v-6" />
        </svg>
        <div className="drop-copy">
          <label htmlFor="video-input" className="choose-file">{files.length > 1 ? t.toolChooseMore : t.toolChoose}</label>
          <span className="drop-or">{t.toolDrop}</span>
        </div>

      </div>

      {files.length > 0 && (
        <div className="file-list" role="list" aria-label={t.toolSelected}>
          {files.map((file, index) => (
            <div className="file-row" role="listitem" key={`${file.name}-${file.size}`}>
              <span className="file-name" title={file.name}>{file.name}</span>
              <span>{megabytes(file.size)}</span>
              {phase === "working" && progress?.fileIndex === index && <span>{Math.round((progress.ratio * files.length - index) * 100)}%</span>}
              {phase === "done" && results[index] && <span className="done-tick" role="img" aria-label={t.toolReady}>✓</span>}
            </div>
          ))}
        </div>
      )}

      {files.length > 0 && phase !== "done" && <p className="output-promise">{t.toolOutputPromise}</p>}

      {phase !== "working" && phase !== "done" && (
        <>
          <button
            type="button"
            data-tool-primary
            data-jtbd-action="convert"
            className="primary-button"
            onClick={() => void start()}
          >
            {primary}
          </button>
          {hint && <p className="input-hint" role="status">{hint}</p>}
        </>
      )}

      {phase === "working" && (
        <div className="working-state" aria-live="polite">
          <div className="working-copy">
            <strong>{step}</strong>
            <span>{t.toolElapsed} {clock(elapsed)}</span>
          </div>
          <div className="progress-track" role="progressbar" aria-label={t.toolProgress} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
            <span style={{ width: `${percent}%` }} />
          </div>
          <div className="step-chips" role="list" aria-label={t.toolProgress}>
            {[t.toolStepRead, t.toolStepEncode, t.toolStepWrite].map((label, index) => {
              const threshold = [5, 92, 100][index];
              return <span key={label} className={percent >= threshold ? "complete" : index === 0 || percent >= [0, 5, 92][index] ? "current" : ""}>{percent >= threshold ? "✓ " : ""}{label}</span>;
            })}
          </div>
          <p>{t.toolWorkingDetail}</p>
          <button type="button" className="secondary-button cancel-button" onClick={cancel}>{t.toolCancel}</button>
        </div>
      )}

      {phase === "error" && <div className="error-state" role="alert"><p>{error}</p></div>}

      {phase === "done" && currentResult && (
        <div className="result-state" data-tool-output data-state="answered">
          <div className="result-heading">
            <span className="result-tick" aria-hidden="true">✓</span>
            <div><h3>{t.toolReady}</h3><p>{t.toolReadyDetail}</p></div>
          </div>
          {results.length > 1 && (
            <div className="result-tabs" role="tablist" aria-label={t.toolResultLabel}>
              {results.map((result, index) => <button type="button" key={result.url} aria-pressed={active === index} onClick={() => selectResult(index)}>{result.name}</button>)}
            </div>
          )}
          <video
            key={currentResult.url}
            ref={videoRef}
            className="result-video"
            src={currentResult.url}
            playsInline
            preload="metadata"
            aria-label={currentResult.name}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
            onTimeUpdate={(event) => setPlayTime(event.currentTarget.currentTime)}
            onLoadedMetadata={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
          />
          <div className="playback-controls">
            <button type="button" className="play-button" aria-label={playing ? t.toolPause : t.toolPlay} aria-pressed={playing} onClick={() => void togglePlay()}>
              <svg viewBox="0 0 20 20" aria-hidden="true">{playing ? <path d="M5 4h3v12H5zm7 0h3v12h-3z" /> : <path d="m6 3 11 7-11 7z" />}</svg>
              <span>{playing ? t.toolPause : t.toolPlay}</span>
            </button>
            <label className="seek-label">
              <span className="sr-only">{t.toolSeek}</span>
              <input
                aria-label={t.toolSeek}
                type="range"
                min="0"
                max={duration || 0}
                step="0.1"
                value={Math.min(playTime, duration || 0)}
                onChange={(event) => {
                  const time = Number(event.target.value);
                  if (videoRef.current) videoRef.current.currentTime = time;
                  setPlayTime(time);
                }}
              />
            </label>
            <output>{clock(playTime)} / {clock(duration)}</output>
          </div>
          <p className="size-change">{currentResult.name} · H.264 + AAC · {megabytes(currentResult.sourceBytes)} → {megabytes(currentResult.size)}</p>
          <div className="download-list">
            {results.map((result, index) => (
              <a key={result.url} className={index === 0 ? "primary-button" : "secondary-button"} href={result.url} download={result.name}>
                {results.length > 1 ? `Download ${index + 1}` : t.toolDownload}<span>{megabytes(result.size)}</span>
              </a>
            ))}
          </div>
          <button type="button" className="quiet-link" onClick={reset}>{files.length > 1 ? t.toolAgainBatch : t.toolAgain}</button>
        </div>
      )}

    </div>
  );
}
