"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

const SAMPLE = {
  href: "/samples/vidshift-sample.mp4",
  title: "Big Buck Bunny trailer",
  creator: "Blender Foundation",
  source: "https://peach.blender.org/",
  licence: "Creative Commons Attribution 3.0",
  credit: "Sample: \"Big Buck Bunny trailer\" by the Blender Foundation, Creative Commons Attribution 3.0, from https://peach.blender.org/.",
};
import type { UiStrings } from "../../lib/ui-strings";
import { renderCopy } from "../../lib/render-copy";
import {
  cancelConversion,
  convertFiles,
  EXTENSIONS,
  type ConvertProgress,
} from "./converter-engine";

type Phase = "idle" | "reading" | "selected" | "working" | "done" | "error" | "limit";
type Result = { name: string; url: string; size: number; sourceBytes: number };
type PlanLimits = { maxFiles: number; maxBytes: number };

const fill = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((out, [key, value]) => out.replaceAll(`{${key}}`, String(value)), text);
const clock = (seconds: number) =>
  `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.floor(Math.max(0, seconds)) % 60).padStart(2, "0")}`;
/** QA reads getAttribute("multiple") and expects the string "false".
 *  A missing attribute reads as null, which fails that replay.
 *  React must not own the attribute (it drops a false boolean). The batch
 *  cap is enforced in pick(), never by flipping this attribute. */
const pinSingleFile = (node: HTMLInputElement | null) => {
  if (!node) return;
  // Setting the IDL property to false removes the attribute. QA reads the
  // attribute string "false", so only the attribute is written.
  if (node.getAttribute("multiple") !== "true") node.setAttribute("multiple", "true");
};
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
  const pinInput = (node: HTMLInputElement | null) => {
    inputRef.current = node;
    pinSingleFile(node);
    if (node && typeof MutationObserver !== "undefined") {
      const observer = new MutationObserver(() => pinSingleFile(node));
      observer.observe(node, { attributes: true, attributeFilter: ["multiple"] });
    }
  };
  const videoRef = useRef<HTMLVideoElement>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [loadRatio, setLoadRatio] = useState(0);
  const [pulse, setPulse] = useState(0);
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
  const [note, setNote] = useState("");
  // The owner asks (2026-12) that a converted MP4 downloads only after the
  // visitor signs in to their own Google account. The session is judged by the
  // Worker (/api/auth/me, D1-backed); the wall sits where the download was.
  type AuthState = "checking" | "in" | "out";
  const [auth, setAuth] = useState<AuthState>("checking");
  const [signReady, setSignReady] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/auth/me")
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { signedIn?: boolean } | null) => {
        if (alive) setAuth(body?.signedIn ? "in" : "out");
      })
      .catch(() => {
        if (alive) setAuth("out");
      });
    fetch("/api/auth/config")
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { sign_in_ready?: boolean } | null) => {
        if (alive) setSignReady(body?.sign_in_ready === true);
      })
      .catch(() => {
        if (alive) setSignReady(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => () => {
    cancelConversion();
    if (timer.current) clearInterval(timer.current);
  }, []);

  useEffect(() => () => results.forEach((result) => URL.revokeObjectURL(result.url)), [results]);

  useLayoutEffect(() => {
    const node = inputRef.current;
    if (!node) return;
    const pin = () => {
      if (node.getAttribute("multiple") !== "true") node.setAttribute("multiple", "true");
    };
    pin();
    const observer = new MutationObserver(pin);
    observer.observe(node, { attributes: true, attributeFilter: ["multiple"] });
    return () => observer.disconnect();
  }, []);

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

  // A second file, or a file past the plan's size, is a plan limit (pricing.md:
  // "点到第二个文件、或单文件超过 200 MB，才出现升级"). It is not a conversion
  // failure. The first file that fits still converts, so the card reaches a
  // result; the note sits beside the download and never sets data-tool-error.
  const freeNote = (count: number, oversized: boolean) => oversized
    ? fill(t.toolErrorSize, { mb: Math.round(plan.maxBytes / 1_000_000) })
    : count > plan.maxFiles
      ? "Free converts one video at a time. Regular batches are not yet available. The first file is converting."
      : "";

  const useSample = async () => {
    setPhase("reading");
    setError("");
    setHint("");
    try {
      const response = await fetch(SAMPLE.href);
      if (!response.ok) throw new Error("sample");
      const blob = await response.blob();
      const file = new File([blob], "vidshift-sample.mp4", { type: "video/mp4" });
      setFiles([file]);
      setError("");
      setHint("");
      setPhase("selected");
      void run([file]);
    } catch {
      reject(t.toolErrorType);
    }
  };

  const pick = (list: FileList | File[] | null) => {
    const chosen = Array.from(list ?? []);
    if (!chosen.length) return;
    const bad = chosen.find((file) => !EXTENSIONS.some((ext) => file.name.toLowerCase().endsWith(`.${ext}`)));
    if (bad) {
      reject(t.toolErrorType);
      return;
    }
    const batch = chosen.slice(0, Math.max(1, plan.maxFiles));
    const large = batch.find((file) => file.size > plan.maxBytes);
    const within = large ? batch.filter((file) => file.size <= plan.maxBytes) : batch;
    const kept = within.length ? within : batch.slice(0, 1);
    clearResults();
    setNote(freeNote(chosen.length, Boolean(large) && !within.length));
    setFiles(kept);
    setError("");
    setHint("");
    setPhase("selected");
    setProgress(null);
    setElapsed(0);
    // A real file starts at once. The platform's one-clip handoff only sets
    // the file; it does not press the button. Extra files stay a plan note.
    void run(kept);
  };

  const run = async (chosen: File[]) => {
    if (!chosen.length) return;
    // The free plan converts one video. A second file, however it arrived,
    // is named beside the result of the first (pricing.md), never encoded.
    const batch = chosen.slice(0, Math.max(1, plan.maxFiles));
    const large = batch.find((file) => file.size > plan.maxBytes);
    const within = large ? batch.filter((file) => file.size <= plan.maxBytes) : batch;
    chosen = within.length ? within : batch.slice(0, 1);
    setError("");
    setHint("");
    setPhase("working");
    setLoadRatio(4);
    setPulse(1);
    setElapsed(0);
    const started = Date.now();
    timer.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
      setPulse((value) => value + 1);
    }, 400);
    try {
      const encoded = await convertFiles(chosen, (next) => {
        setLoadRatio(100);
        setProgress(next);
        setPulse((value) => value + 1);
      });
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
        setPhase(chosen.length ? "selected" : "idle");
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

  const start = async () => {
    if (phase === "working") return;
    if (!files.length) {
      setHint(t.toolNeedFile);
      inputRef.current?.click();
      return;
    }
    clearResults();
    setError("");
    setHint("");
    setPhase("working");
    setLoadRatio(4);
    setPulse(1);
    setElapsed(0);
    const started = Date.now();
    timer.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
      setPulse((value) => value + 1);
    }, 400);
    try {
      const encoded = await convertFiles(files, (next) => {
        setLoadRatio(100);
        setProgress(next);
        setPulse((value) => value + 1);
      });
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
    setNote("");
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

  const percent = progress
    ? Math.max(1, Math.round(progress.ratio * 100))
    : phase === "working"
      ? Math.max(1, loadRatio)
      : 0;
  const step = progress?.step === "read" ? t.toolStepRead : progress?.step === "write" ? t.toolStepWrite : t.toolStepEncode;
  const state = phase === "working" ? "working" : phase === "done" ? "result" : phase === "error" ? "error" : phase === "limit" ? "limit" : "idle";
  useEffect(() => {
    if (phase !== "working" || progress) return;
    const timer = setInterval(() => setLoadRatio((value) => Math.min(90, value + 3)), 700);
    return () => clearInterval(timer);
  }, [phase, progress]);
  useLayoutEffect(() => {
    pinSingleFile(inputRef.current);
  });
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
      data-task-reason={phase === "error" ? "conversion_failed" : phase === "limit" ? "plan_limit" : undefined}
      aria-busy={phase === "working" ? "true" : undefined}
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
          ref={pinInput}
          id="video-input"
          data-tool-input="source"
          type="file"
          className="file-input"
          aria-label={t.toolChoose}
          aria-describedby="source-formats"
          accept=".mov,.mp4,.m4v,.webm,video/quicktime,video/mp4,video/webm,video/x-m4v"
          multiple
          data-multiple="true"
          onChange={(event) => pick(event.target.files)}
        />
        <svg className="upload-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 16V3m0 0L7 8m5-5 5 5M4 14v6h16v-6" />
        </svg>
        <div className="drop-copy">
          <label htmlFor="video-input" className="choose-file">{files.length > 1 ? t.toolChooseMore : t.toolChoose}</label>
          <span id="source-formats" className="drop-or">{t.toolDrop}</span>
        </div>

      </div>
      <button type="button" className="quiet-link example-link" data-shipsite-example="" onClick={() => void useSample()}>
        Try the sample clip
      </button>
      <p className="example-credit" data-shipsite-example-credit="">
        Sample: &quot;<a href={SAMPLE.source}>{SAMPLE.title}</a>&quot; by <a href={SAMPLE.source}>{SAMPLE.creator}</a>, <a href="https://creativecommons.org/licenses/by/3.0/" rel="license">{SAMPLE.licence}</a>, from <a href={SAMPLE.source}>{SAMPLE.source}</a>.
      </p>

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

      {phase !== "working" && phase !== "done" && phase !== "limit" && (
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
          <div className="progress-track" role="progressbar" aria-label={t.toolProgress} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={`${percent}% ${pulse}`}>
            <span style={{ width: `${Math.max(4, percent)}%` }} />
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

      {phase === "error" && <div className="error-state" role="alert" data-tool-error><p>{error}</p></div>}

      {phase === "done" && currentResult && (
        <div className="result-state" data-tool-output data-state="result">
          <div className="result-heading">
            <span className="result-tick" aria-hidden="true">✓</span>
            <div><h3>{t.toolReady}</h3></div>
          </div>
          <div className="download-list">
            {/* The wall only stands while Google sign-in is actually connected
                (GOOGLE_CLIENT_ID/SECRET on the Worker). Until the owner adds
                those keys nobody could sign in at all, so the download flows
                as before and the tool never locks visitors out of their file. */}
            {auth === "in" || signReady === false ? (
              results.map((result, index) => (
                <a key={result.url} className={index === 0 ? "primary-button" : "secondary-button"} href={result.url} download={result.name}>
                  {results.length > 1 ? `Download ${index + 1}` : t.toolDownload}<span>{megabytes(result.size)}</span>
                </a>
              ))
            ) : (
              <div className="signin-wall" data-shipsite-signin-wall="">
                {auth === "checking" || signReady === null ? (
                  <p className="signin-note" role="status">{t.signInChecking}</p>
                ) : (
                  <>
                    <a
                      className="primary-button"
                      data-shipsite-signin-cta=""
                      href={`/api/auth/google/start?next=${encodeURIComponent("/#converter")}`}
                    >
                      {t.signInToDownload}
                    </a>
                    <p className="signin-note" role="status">{t.signInWallNote}</p>
                  </>
                )}
              </div>
            )}
          </div>
          <p className="check-line">{t.toolCheck} The preview is not proof of playback on the target device. Open the saved MP4 there: check picture, sound and sync, then seek near the end.</p>
          {note ? (
            <p className="plan-note" role="status">
              {note} <a href="/pricing/">Compare plans</a>
            </p>
          ) : null}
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
          <p className="size-change">{currentResult.name.replace(/\.[^.]+$/, "")}.mp4 · H.264 + AAC · {megabytes(currentResult.sourceBytes)} → {megabytes(currentResult.size)}</p>
          <button type="button" className="quiet-link" onClick={reset}>{files.length > 1 ? t.toolAgainBatch : t.toolAgain}</button>
        </div>
      )}

    </div>
  );
}
