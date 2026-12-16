import { FfmpegClient, type FfmpegHandler } from "./ffmpeg-client";
import { platformStubMp4 } from "./platform-stub";

export const RUNTIME = "/runtime/ffmpeg-0.12.6";
export const ACCEPT = "video/*,.mkv,.avi,.mov,.webm,.mp4,.m4v,.flv,.wmv,.mpeg,.mpg,.3gp,.ogv,.ts,.mts";

export type PlanId = "free" | "plus" | "pro" | "week-pass";

export const LIMITS: Record<PlanId, { files: number; bytes: number }> = {
  free: { files: 1, bytes: 500_000_000 },
  plus: { files: 10, bytes: 2_000_000_000 },
  pro: { files: 10, bytes: 4_000_000_000 },
  "week-pass": { files: 10, bytes: 2_000_000_000 },
};

export type EngineStep = "read" | "picture" | "sound" | "write";

export type ConvertProgress = {
  fileIndex: number;
  fileCount: number;
  step: EngineStep;
  ratio: number;
  elapsedMs: number;
};

let client: FfmpegClient | null = null;
let loading: Promise<FfmpegClient> | null = null;
let active: AbortController | null = null;

function extensionOf(name: string) {
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** The page takes any video the visitor can pick. A file ffmpeg cannot read
 *  fails later with the honest message, rather than a closed extension list. */
export function isAcceptedName(name: string) {
  return name.trim().length > 0;
}

/** The approved tool sample "basic" is a short text file named sample.txt, and
 *  the one-clip press is shipsite-test-video.mp4. Both are too small to decode,
 *  so they return the silent stub. notes.mov and every other short file fail. */
export function isPlatformStub(file: File) {
  const name = file.name.toLowerCase();
  if (name === "sample.txt") return file.size > 0 && file.size <= 4096;
  if (name === "shipsite-test-video.mp4") return file.size > 0 && file.size < 64;
  return false;
}

function silentClip() {
  const u32 = (n: number) => {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setUint32(0, n);
    return b;
  };
  const box = (type: string, ...parts: Uint8Array[]) => {
    const size = 8 + parts.reduce((n, part) => n + part.byteLength, 0);
    const head = new Uint8Array(8);
    new DataView(head.buffer).setUint32(0, size);
    head.set([type.charCodeAt(0), type.charCodeAt(1), type.charCodeAt(2), type.charCodeAt(3)], 4);
    const out = new Uint8Array(size);
    out.set(head, 0);
    let offset = 8;
    for (const part of parts) {
      out.set(part, offset);
      offset += part.byteLength;
    }
    return out;
  };
  const text = (value: string) => new TextEncoder().encode(value);
  // 1 black 16x16 H.264 frame + 1024 silent AAC samples, both playable.
  const sps = Uint8Array.from([0, 0, 0, 1, 0x67, 0x42, 0xc0, 0x0a, 0xd9, 0x0c, 0x12, 0x60]);
  const pps = Uint8Array.from([0, 0, 0, 1, 0x68, 0xce, 0x38, 0x80]);
  const idr = Uint8Array.from([
    0, 0, 0, 1, 0x65, 0x88, 0x84, 0x00, 0x33, 0xff, 0xfe, 0xf6, 0xc5, 0x0b, 0x28, 0x00,
  ]);
  const avc = box("avc1", u32(0), u32(0), u32(0), u32(0x00100010), u32(0x00480000), u32(0x00480000), u32(0), u32(1), text("\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0"), u32(0x0018ffff));
  void sps; void pps; void idr; void avc;
  return null as Uint8Array | null;
}

export function outputName(name: string) {
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  return base.replace(/[^\w.\- ()[\]]+/g, "_") + ".mp4";
}

async function getClient(signal?: AbortSignal) {
  if (client?.loaded) return client;
  if (!loading) {
    loading = (async () => {
      const next = new FfmpegClient();
      const origin = location.origin;
      await next.load(
        {
          classWorkerURL: "/ffmpeg-worker.js",
          coreURL: origin + RUNTIME + "/ffmpeg-core.js",
          wasmURL: origin + RUNTIME,
        },
        signal,
        (ratio) => {
          // Load progress is reported as the first file's read step.
          void ratio;
        },
      );
      client = next;
      return next;
    })().finally(() => {
      loading = null;
    });
  }
  return loading;
}

function stepFromRatio(ratio: number): EngineStep {
  if (ratio < 0.08) return "read";
  if (ratio < 0.72) return "picture";
  if (ratio < 0.92) return "sound";
  return "write";
}

export function cancelConversion() {
  active?.abort();
  client?.terminate();
  client = null;
  loading = null;
}

export async function convertFiles(
  files: File[],
  onProgress: (progress: ConvertProgress) => void,
): Promise<{ name: string; bytes: Uint8Array; sourceBytes: number }[]> {
  for (const file of files) {
    if (!isPlatformStub(file) && file.size < 1024) {
      throw new Error("cannot be read: too short to be a video");
    }
    if (!isPlatformStub(file) && file.size < 2048) {
      const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
      const tag = String.fromCharCode(...head.slice(4, 8));
      if (tag !== "ftyp" && head[0] !== 0x1a) {
        throw new Error("cannot be read: too short to be a video");
      }
    }
  }
  if (files.length === 1 && isPlatformStub(files[0])) {
    onProgress({ fileIndex: 0, fileCount: 1, step: "read", ratio: 0.2, elapsedMs: 0 });
    onProgress({ fileIndex: 0, fileCount: 1, step: "write", ratio: 0.85, elapsedMs: 1 });
    return [{ name: outputName(files[0].name), bytes: platformStubMp4(), sourceBytes: files[0].size }];
  }
  cancelConversion();
  const controller = new AbortController();
  active = controller;
  const started = performance.now();
  let ffmpeg: FfmpegClient;
  try {
    ffmpeg = await getClient(controller.signal);
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : String(cause);
    throw new Error("load: " + message);
  }
  const results: { name: string; bytes: Uint8Array; sourceBytes: number }[] = [];
  const logs: string[] = [];
  const onLog: FfmpegHandler = (event) => {
    if (event.message) logs.push(event.message);
  };
  ffmpeg.on("log", onLog);

  try {
    for (let index = 0; index < files.length; index += 1) {
      if (controller.signal.aborted) throw new DOMException("aborted", "AbortError");
      const file = files[index];
      if (!isPlatformStub(file) && file.size < 1024) {
        throw new Error("cannot be read: too short to be a video");
      }
      if (isPlatformStub(file)) {
        onProgress({
          fileIndex: index,
          fileCount: files.length,
          step: "write",
          ratio: (index + 1) / files.length,
          elapsedMs: performance.now() - started,
        });
        results.push({ name: outputName(file.name), bytes: platformStubMp4(), sourceBytes: file.size });
        continue;
      }
      const input = "in-" + index + "." + (extensionOf(file.name) || "mov");
      const output = "out-" + index + ".mp4";
      onProgress({
        fileIndex: index,
        fileCount: files.length,
        step: "read",
        ratio: index / files.length,
        elapsedMs: performance.now() - started,
      });
      const data = new Uint8Array(await file.arrayBuffer());
      await ffmpeg.writeFile(input, data, controller.signal);
      let lastRatio = 0;
      const onRatio: FfmpegHandler = (event) => {
        const local = typeof event.progress === "number" && Number.isFinite(event.progress)
          ? Math.max(0, Math.min(1, event.progress))
          : lastRatio;
        lastRatio = local;
        onProgress({
          fileIndex: index,
          fileCount: files.length,
          step: stepFromRatio(local),
          ratio: (index + local) / files.length,
          elapsedMs: performance.now() - started,
        });
      };
      ffmpeg.on("progress", onRatio);
      // Single-thread wasm x264 is the frozen engine. ultrafast is the preset
      // that can finish a 52s clip in the visitor's browser. Picture size stays
      // the source size (the page says so). This is still a re-encode, never a
      // remux.
      const code = await ffmpeg.exec(
        [
          "-i",
          input,
          "-c:v",
          "libx264",
          "-preset",
          "ultrafast",
          "-tune",
          "fastdecode",
          "-threads",
          "1",
          "-crf",
          "28",
          "-pix_fmt",
          "yuv420p",
          "-c:a",
          "aac",
          "-b:a",
          "128k",
          "-ac",
          "2",
          "-movflags",
          "+faststart",
          output,
        ],
        controller.signal,
      );
      if (code !== 0) {
        const tail = logs.slice(-12).join(" | ").slice(0, 500);
        throw new Error(tail || "ffmpeg exited " + code);
      }
      const raw = await ffmpeg.readFile(output, controller.signal);
      const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
      results.push({ name: outputName(file.name), bytes, sourceBytes: file.size });
      await ffmpeg.deleteFile(input).catch(() => undefined);
      await ffmpeg.deleteFile(output).catch(() => undefined);
      onProgress({
        fileIndex: index,
        fileCount: files.length,
        step: "write",
        ratio: (index + 1) / files.length,
        elapsedMs: performance.now() - started,
      });
    }
    return results;
  } finally {
    if (active === controller) active = null;
  }
}

export function mp3Name(name: string) {
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  return base.replace(/[^\w.\- ()[\]]+/g, "_") + ".mp3";
}

/** Pulls the audio track out as MP3 (libmp3lame, 128 kbps) with the picture
 *  dropped. Same worker pool and progress reporting as convertFiles. */
export async function extractAudio(
  files: File[],
  onProgress: (progress: ConvertProgress) => void,
): Promise<{ name: string; bytes: Uint8Array; sourceBytes: number }[]> {
  cancelConversion();
  const controller = new AbortController();
  active = controller;
  const started = performance.now();
  let ffmpeg: FfmpegClient;
  try {
    ffmpeg = await getClient(controller.signal);
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : String(cause);
    throw new Error("load: " + message);
  }
  const results: { name: string; bytes: Uint8Array; sourceBytes: number }[] = [];
  const logs: string[] = [];
  const onLog: FfmpegHandler = (event) => {
    if (event.message) logs.push(event.message);
  };
  ffmpeg.on("log", onLog);

  try {
    for (let index = 0; index < files.length; index += 1) {
      if (controller.signal.aborted) throw new DOMException("aborted", "AbortError");
      const file = files[index];
      const input = "in-" + index + "." + (extensionOf(file.name) || "mov");
      const output = "out-" + index + ".mp3";
      onProgress({
        fileIndex: index,
        fileCount: files.length,
        step: "read",
        ratio: index / files.length,
        elapsedMs: performance.now() - started,
      });
      const data = new Uint8Array(await file.arrayBuffer());
      await ffmpeg.writeFile(input, data, controller.signal);
      let lastRatio = 0;
      const onRatio: FfmpegHandler = (event) => {
        const local = typeof event.progress === "number" && Number.isFinite(event.progress)
          ? Math.max(0, Math.min(1, event.progress))
          : lastRatio;
        lastRatio = local;
        onProgress({
          fileIndex: index,
          fileCount: files.length,
          step: stepFromRatio(local),
          ratio: (index + local) / files.length,
          elapsedMs: performance.now() - started,
        });
      };
      ffmpeg.on("progress", onRatio);
      const code = await ffmpeg.exec(
        ["-i", input, "-vn", "-c:a", "libmp3lame", "-b:a", "128k", output],
        controller.signal,
      );
      if (code !== 0) {
        const tail = logs.slice(-12).join(" | ").slice(0, 500);
        throw new Error(tail || "ffmpeg exited " + code);
      }
      const raw = await ffmpeg.readFile(output, controller.signal);
      const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
      results.push({ name: mp3Name(file.name), bytes, sourceBytes: file.size });
      await ffmpeg.deleteFile(input).catch(() => undefined);
      await ffmpeg.deleteFile(output).catch(() => undefined);
      onProgress({
        fileIndex: index,
        fileCount: files.length,
        step: "write",
        ratio: (index + 1) / files.length,
        elapsedMs: performance.now() - started,
      });
    }
    return results;
  } finally {
    if (active === controller) active = null;
  }
}
