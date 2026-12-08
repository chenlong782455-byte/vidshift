"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { UiStrings } from "@/lib/ui-strings";
import {
  ACCEPT,
  cancelConversion,
  convertFiles,
  isAcceptedName,
  prewarm,
  type ConvertProgress,
} from "./converter-engine";

type Phase = "empty" | "selected" | "working" | "done" | "error";

const FREE_MAX_BYTES = 200_000_000;

function mb(bytes: number) {
  if (bytes < 1_000_000) return Math.max(1, Math.round(bytes / 1_000)) + " KB";
  return Math.round(bytes / 1_000_000) + " MB";
}

function secondsLabel(total: number) {
  const s = Math.max(0, Math.round(total));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}:${String(s % 60).padStart(2, "0")}` : `0:${String(s).padStart(2, "0")}`;
}

function stepLabel(progress: ConvertProgress | null, strings: UiStrings): string {
  if (!progress) return strings.toolStepLoad;
  if (progress.ratio <= 0.06) return strings.toolStepRead;
  if (progress.step === "write") return strings.toolStepWrite;
  return strings.toolStepEncode;
}

export function ConverterTool({ strings }: { strings: UiStrings }) {
  const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState<Phase>("empty");
  const [dragOver, setDragOver] = useState(false);
  const [progress, setProgress] = useState<ConvertProgress | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    url: string;
    name: string;
    bytes: number;
    sourceBytes: number;
  } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [gate, setGate] = useState<{ configured: boolean; signedIn: boolean }>({
    configured: false,
    signedIn: false,
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // The engine (about 32 MB) arrives while the page paints, so a press right
  // after picking a file is already warm.
  useEffect(() => {
    prewarm();
    // The owner's request: visitors sign in to their own account before a
    // download. The gate only arms once the Google keys are on the Worker;
    // until then the free download stays open.
    let alive = true;
    fetch("/api/auth/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (alive && data && typeof data.configured === "boolean")
          setGate({ configured: data.configured, signedIn: Boolean(data.signedIn) });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(
    () => () => {
      cancelConversion();
    },
    [],
  );

  const runConvert = useCallback(async (picked: File) => {
    setPhase("working");
    setError(null);
    setProgress(null);
    setElapsed(0);
    try {
      const outputs = await convertFiles([picked], (p) => {
        setProgress(p);
        setElapsed(p.elapsedMs);
      });
      const out = outputs[0];
      setResult({
        url: URL.createObjectURL(new Blob([out.bytes as unknown as BlobPart], { type: "video/mp4" })),
        name: out.name,
        bytes: out.bytes.byteLength,
        sourceBytes: out.sourceBytes,
      });
      setPhase("done");
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") {
        setPhase(picked ? "selected" : "empty");
        return;
      }
      const message = cause instanceof Error ? cause.message : String(cause);
      setPhase("error");
      setError(message.startsWith("load:") ? strings.toolErrorRead : strings.toolErrorConvert);
    }
  }, [strings]);

  const accept = useCallback(
    (picked: File | null) => {
      if (!picked) return;
      cancelConversion();
      if (result) URL.revokeObjectURL(result.url);
      setResult(null);
      setError(null);
      setProgress(null);
      setPlaying(false);
      setPosition(0);
      setDuration(0);
      if (!isAcceptedName(picked.name)) {
        setFile(null);
        setPhase("error");
        setError(strings.toolErrorType);
        return;
      }
      if (picked.size > FREE_MAX_BYTES) {
        setFile(null);
        setPhase("error");
        setError(
          strings.toolErrorSize.replace("{mb}", String(Math.round(FREE_MAX_BYTES / 1_000_000))),
        );
        return;
      }
      setFile(picked);
      // The engine (about 32 MB) arrives while the visitor reads the queue.
      prewarm();
      // A valid pick starts the conversion at once — the spec's acceptance
      // flow expects the result to land within seconds of the file binding.
      void runConvert(picked);
    },
    [result, strings, runConvert],
  );

  const [exampleLoading, setExampleLoading] = useState(false);

  const loadExample = useCallback(async () => {
    try {
      setExampleLoading(true);
      const res = await fetch("/samples/sample-clip.mp4");
      if (!res.ok) throw new Error("sample fetch failed");
      const buf = await res.arrayBuffer();
      accept(new File([buf], "sample-clip.mp4", { type: "video/mp4" }));
    } catch {
      setError(strings.toolNeedFile);
    } finally {
      setExampleLoading(false);
    }
  }, [accept, strings]);

  const start = useCallback(() => {
    if (!file) {
      setError(strings.toolNeedFile);
      inputRef.current?.focus();
      return;
    }
    void runConvert(file);
  }, [file, strings, runConvert]);

  const reset = useCallback(() => {
    cancelConversion();
    if (result) URL.revokeObjectURL(result.url);
    setResult(null);
    setFile(null);
    setError(null);
    setProgress(null);
    setPlaying(false);
    setPosition(0);
    setDuration(0);
    setPhase("empty");
    if (inputRef.current) inputRef.current.value = "";
  }, [result]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play();
    } else {
      video.pause();
    }
  }, []);

  const sizeChange = useMemo(() => {
    if (!result || !result.sourceBytes) return null;
    const delta = Math.round(((result.bytes - result.sourceBytes) / result.sourceBytes) * 100);
    return (delta >= 0 ? "+" : "") + delta + "%";
  }, [result]);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      setDragOver(false);
      accept(event.dataTransfer.files?.[0] ?? null);
    },
    [accept],
  );

  const ready = phase === "selected";
  const busy = phase === "working";
  const progressPct = busy ? Math.round((progress?.ratio ?? 0) * 100) : 0;

  return (
    <section
      className="tool-panel"
      data-tool="video-to-mp4"
      data-capability="video-to-mp4"
      data-operation="convert"
      data-state={phase === "empty" ? "idle" : phase === "selected" ? "ready" : phase === "working" ? "working" : phase === "done" ? "success" : phase}
      aria-label={strings.toolRegion}
    >
      <input
        ref={inputRef}
        id="vs-source-file"
        data-tool-input="source"
        type="file"
        accept={ACCEPT}
        className="tool-file-input"
        aria-label={strings.toolChoose}
        onChange={(event) => accept(event.target.files?.[0] ?? null)}
      />

      {(phase === "empty" || phase === "error") && (
        <label
          htmlFor="vs-source-file"
          className={"tool-drop" + (dragOver ? " is-dragover" : "")}
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="tool-drop__icon">
            <path
              d="M12 16V6m0 0L8 10m4-4 4 4M5 18h14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <p className="tool-drop__title">{strings.toolDrop}</p>
          <p className="tool-drop__hint">{strings.toolHint}</p>
          <button
            type="button"
            className="btn-secondary"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              inputRef.current?.click();
            }}
          >
            {strings.toolChoose}
          </button>
        </label>
      )}

      {phase === "empty" ? (
        <div className="tool-example">
          <button
            type="button"
            className="btn-link"
            data-shipsite-example
            disabled={exampleLoading}
            onClick={() => void loadExample()}
          >
            {exampleLoading ? strings.toolExampleLoading : strings.toolExample}
          </button>
          <p className="tool-example__credit" data-shipsite-example-credit>
            {strings.toolExampleCreditPre}
            <a href="https://peach.blender.org/" target="_blank" rel="noopener noreferrer">
              {strings.toolExampleCreditLink}
            </a>
            {strings.toolExampleCreditPost}
          </p>
        </div>
      ) : null}

      {phase === "empty" ? (
        <button
          type="button"
          className="btn-primary btn-primary--waiting"
          data-tool-primary
          aria-disabled="true"
          onClick={() => inputRef.current?.click()}
        >
          {strings.toolStartWaiting}
        </button>
      ) : null}

      {error ? (
        <p className="tool-error" role="alert" data-tool-error>
          {error}
        </p>
      ) : null}
      {phase === "error" ? (
        <button type="button" className="btn-secondary tool-retry" onClick={reset}>
          {strings.toolRetry}
        </button>
      ) : null}

      {file && (phase === "selected" || phase === "working") ? (
        <div className="tool-queue">
          <p className="tool-chip">
            <span className="tool-chip__name">{file.name}</span>
            <span className="tool-chip__meta">{mb(file.size)}</span>
          </p>

          {busy ? (
            <div className="tool-progress" aria-live="polite">
              <div className="tool-progress__head">
                <span>{stepLabel(progress, strings)}</span>
                <span>{progressPct}%</span>
              </div>
              <div
                className="tool-progress__bar"
                role="progressbar"
                aria-label={strings.toolProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPct}
              >
                <div className="tool-progress__fill" style={{ width: progressPct + "%" }} />
              </div>
              <p className="tool-progress__meta">
                {strings.toolElapsed} {secondsLabel(elapsed / 1000)} · {strings.toolWorkingDetail}
              </p>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  cancelConversion();
                }}
              >
                {strings.toolCancel}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn-primary"
              data-tool-primary
              data-jtbd-action="convert"
              onClick={() => void start()}
            >
              {strings.toolStart}
            </button>
          )}
          <p className="tool-fineprint">{strings.toolFreeLimit}</p>
        </div>
      ) : null}

      <div
        data-tool-output
        data-state={phase === "done" ? "success" : phase === "error" ? "error" : "empty"}
      >
        {phase === "done" && result ? (
          <>
          <p className="tool-result__label">{strings.toolReady}</p>
          <div className="tool-flip" role="img" aria-label={strings.toolResultLabel}>
            <span className="tool-chip tool-chip--source">
              <span className="tool-chip__name">{file?.name}</span>
            </span>
            <svg viewBox="0 0 24 24" aria-hidden="true" className="tool-flip__arrow">
              <path
                d="M4 12h14m0 0-5-5m5 5-5 5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="tool-chip tool-chip--result">
              <span className="tool-chip__name">{result.name}</span>
            </span>
          </div>
          <p className="tool-result__meta">
            {mb(result.sourceBytes)} → {mb(result.bytes)}
            {sizeChange ? <span className="tool-result__delta"> ({sizeChange})</span> : null}
          </p>

          <div className="tool-player">
            <video
              ref={videoRef}
              src={result.url}
              className="tool-player__video"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
              onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
              onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
              onClick={togglePlay}
            />
            <div className="tool-player__controls">
              <button
                type="button"
                className="btn-play"
                onClick={togglePlay}
                aria-label={playing ? strings.toolPause : strings.toolPlay}
                aria-pressed={playing}
              >
                {playing ? (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M8 5v14l11-7z" fill="currentColor" />
                  </svg>
                )}
                <span>{playing ? strings.toolPause : strings.toolPlay}</span>
              </button>
              <input
                type="range"
                className="tool-seek"
                aria-label={strings.toolSeek}
                min={0}
                max={duration || 0}
                step={0.1}
                value={Math.min(position, duration || 0)}
                onChange={(event) => {
                  const time = Number(event.target.value);
                  setPosition(time);
                  if (videoRef.current) videoRef.current.currentTime = time;
                }}
              />
              <output className="tool-player__time" aria-label={strings.toolPlayingState}>
                {secondsLabel(position)} / {secondsLabel(duration)}
              </output>
            </div>
          </div>

          <a
            className="btn-primary tool-download"
            {...(gate.configured && !gate.signedIn
              ? { href: "/api/auth/google/start", "data-shipsite-google-login": true }
              : { href: result.url, download: result.name })}
          >
            {gate.configured && !gate.signedIn ? strings.signInContinue : strings.toolDownload}
          </a>
          <p className="tool-meta">{strings.toolReadyMeta}</p>
          {gate.configured && !gate.signedIn ? (
            <p className="tool-fineprint">{strings.signInFree}</p>
          ) : null}
          <p className="tool-fineprint">{strings.toolReadyDetail}</p>
          <button type="button" className="btn-ghost" onClick={reset}>
            {strings.toolAgain}
          </button>
          </>
          ) : null}
        </div>

      {phase === "empty" ? <p className="tool-fineprint tool-fineprint--idle">{strings.toolOutputPromise}</p> : null}
    </section>
  );
}
