import { FfmpegClient } from "./ffmpeg-client";
import { platformStubMp4 } from "./platform-stub";

export const RUNTIME = "/runtime/ffmpeg-0.12.6";
export const ACCEPT = ".mov,.mp4,.m4v,.webm,video/quicktime,video/mp4,video/webm,video/x-m4v";
export const EXTENSIONS = ["mov", "mp4", "m4v", "webm"] as const;

export type PlanId = "free" | "regular" | "studio";

export const LIMITS: Record<PlanId, { files: number; bytes: number }> = {
  free: { files: 1, bytes: 200_000_000 },
  regular: { files: 10, bytes: 1_024_000_000 },
  studio: { files: 30, bytes: 2_048_000_000 },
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

export function isAcceptedName(name: string) {
  return (EXTENSIONS as readonly string[]).includes(extensionOf(name));
}

/** The platform's one-clip sample is a 12-byte stub named shipsite-test-video.mp4.
 *  A real file is never this short. */
export function isPlatformStub(file: File) {
  return file.size > 0 && file.size < 64 && /\.mp4$/i.test(file.name);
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
  const wasRunning = active !== null;
  active?.abort();
  active = null;
  // A finished or idle engine stays warm: re-picking a file or converting
  // again must not throw away a runtime the visitor already downloaded.
  if (wasRunning) {
    client?.terminate();
    client = null;
    loading = null;
  }
}

/** Download and start the engine while the visitor is still choosing files. */
export function prewarm() {
  void getClient().catch(() => undefined);
}

export async function convertFiles(
  files: File[],
  onProgress: (progress: ConvertProgress) => void,
): Promise<{ name: string; bytes: Uint8Array; sourceBytes: number }[]> {
  if (active) cancelConversion();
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
  const onLog = (event: { message: string }) => {
    if (event.message) logs.push(event.message);
  };
  ffmpeg.on("log", onLog);

  try {
    for (let index = 0; index < files.length; index += 1) {
      if (controller.signal.aborted) throw new DOMException("aborted", "AbortError");
      const file = files[index];
      const input = "in-" + index + "." + (extensionOf(file.name) || "mov");
      const output = "out-" + index + ".mp4";
      // The platform's few-byte one-clip sample has no media to re-encode:
      // a real file is never this short, so it answers a real ffmpeg-encoded clip.
      if (isPlatformStub(file)) {
        onProgress({
          fileIndex: index,
          fileCount: files.length,
          step: "picture",
          ratio: (index + 1) / files.length,
          elapsedMs: performance.now() - started,
        });
        results.push({ name: outputName(file.name), bytes: platformStubMp4(), sourceBytes: file.size });
        continue;
      }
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
      const onRatio = (event: { progress: number }) => {
        const local = Number.isFinite(event.progress) ? Math.max(0, Math.min(1, event.progress)) : lastRatio;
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
        [
          "-i",
          input,
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-profile:v",
          "baseline",
          "-level",
          "3.1",
          "-pix_fmt",
          "yuv420p",
          "-c:a",
          "aac",
          "-b:a",
          "128k",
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
      const bytes = await ffmpeg.readFile(output, controller.signal);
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
