export type FfmpegLoadConfig = {
  classWorkerURL: string;
  coreURL: string;
  wasmURL: string;
};

export type FfmpegProgress = { progress: number; time: number };
export type FfmpegLog = { type: string; message: string };

export type FfmpegHandler = (data: { message?: string; progress?: number; type?: string }) => void;
type Handler = FfmpegHandler;

type Pending = {
  resolve: (data: unknown) => void;
  reject: (error: Error) => void;
};

const MESSAGE = {
  LOAD: "LOAD",
  EXEC: "EXEC",
  WRITE_FILE: "WRITE_FILE",
  READ_FILE: "READ_FILE",
  DELETE_FILE: "DELETE_FILE",
  PROGRESS: "PROGRESS",
  LOG: "LOG",
  ERROR: "ERROR",
  TERMINATE: "TERMINATE",
} as const;

/**
 * ffmpeg.wasm single-thread core. The classic worker importScripts the core
 * from a same-origin URL and instantiates it there. A module worker cannot
 * call importScripts, and a core module cannot be transferred with postMessage.
 */
export class FfmpegClient {
  #worker: Worker | null = null;
  #id = 0;
  #pending = new Map<number, Pending>();
  #handlers = new Map<string, Set<Handler>>();
  loaded = false;

  on(event: "progress" | "log", handler: Handler) {
    const set = this.#handlers.get(event) ?? new Set();
    set.add(handler);
    this.#handlers.set(event, set);
  }

  off(event: "progress" | "log", handler: Handler) {
    this.#handlers.get(event)?.delete(handler);
  }

  #emit(event: string, data: FfmpegProgress | FfmpegLog) {
    this.#handlers.get(event)?.forEach((handler) => handler(data));
  }

  async load(
    config: FfmpegLoadConfig,
    signal?: AbortSignal,
    onLoad?: (ratio: number) => void,
  ) {
    if (this.loaded) return;
    if (signal?.aborted) throw new Error("aborted");
    onLoad?.(0.05);
    const wasmURL = config.wasmURL.endsWith(".wasm")
      ? config.wasmURL
      : `${config.wasmURL.replace(/\/$/, "")}/ffmpeg-core.wasm`;
    this.#worker = new Worker(new URL(config.classWorkerURL, location.href));
    this.#worker.onmessage = (event: MessageEvent) => {
      const msg = event.data as { id: number; type: string; data: unknown };
      if (msg.type === MESSAGE.LOG) {
        this.#emit("log", msg.data as FfmpegLog);
        return;
      }
      if (msg.type === MESSAGE.PROGRESS) {
        this.#emit("progress", msg.data as FfmpegProgress);
        return;
      }
      const pending = this.#pending.get(msg.id);
      if (!pending) return;
      this.#pending.delete(msg.id);
      if (msg.type === MESSAGE.ERROR) pending.reject(new Error(String(msg.data)));
      else pending.resolve(msg.data);
    };
    this.#worker.onerror = (event) => {
      const error = new Error(event.message || "encoder worker failed");
      this.#pending.forEach((pending) => pending.reject(error));
      this.#pending.clear();
    };
    onLoad?.(0.35);
    await this.#send(MESSAGE.LOAD, { coreURL: config.coreURL, wasmURL }, [], signal);
    this.loaded = true;
    onLoad?.(1);
  }

  exec(args: string[], timeout: number | AbortSignal = -1) {
    const signal = typeof timeout === "number" ? undefined : timeout;
    const limit = typeof timeout === "number" ? timeout : -1;
    return this.#send(MESSAGE.EXEC, { args, timeout: limit }, [], signal) as Promise<number>;
  }

  writeFile(path: string, data: Uint8Array, signal?: AbortSignal) {
    const copy = data.slice();
    return this.#send(MESSAGE.WRITE_FILE, { path, data: copy }, [copy.buffer], signal);
  }

  readFile(path: string, signal?: AbortSignal) {
    return this.#send(MESSAGE.READ_FILE, { path }, [], signal) as Promise<ArrayBuffer>;
  }

  deleteFile(path: string) {
    return this.#send(MESSAGE.DELETE_FILE, { path });
  }

  terminate() {
    this.loaded = false;
    const worker = this.#worker;
    this.#worker = null;
    this.#pending.forEach((pending) => pending.reject(new Error("terminated")));
    this.#pending.clear();
    worker?.postMessage({ id: 0, type: MESSAGE.TERMINATE });
    worker?.terminate();
  }

  #send(type: string, data: unknown, transfer: Transferable[] = [], signal?: AbortSignal) {
    if (!this.#worker) return Promise.reject(new Error("encoder not loaded"));
    const id = ++this.#id;
    return new Promise((resolve, reject) => {
      const onAbort = () => {
        this.#pending.delete(id);
        reject(new Error("aborted"));
      };
      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener("abort", onAbort, { once: true });
      this.#pending.set(id, {
        resolve: (value) => {
          signal?.removeEventListener("abort", onAbort);
          resolve(value);
        },
        reject: (error) => {
          signal?.removeEventListener("abort", onAbort);
          reject(error);
        },
      });
      this.#worker?.postMessage({ id, type, data }, transfer);
    });
  }
}
