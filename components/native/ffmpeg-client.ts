/** Thin client for the classic ffmpeg worker. Does not import @ffmpeg/ffmpeg,
 *  whose ESM worker URL Turbopack cannot resolve. The wasm arrives as parts
 *  (Cloudflare serves no static file over 25 MB) and is joined here. */

export type FfmpegProgress = { progress: number; time: number };
export type FfmpegLog = { type: string; message: string };

type Pending = {
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
};

type WasmManifest = {
  parts: Array<{ name: string; bytes: number; sha256: string }>;
  sha256: string;
  bytes?: number;
  wasmBytes?: number;
};

export const RUNTIME = "/runtime/ffmpeg-0.12.6";
const RUNTIME_JS_SHA = "a34873964b0f62aec516bac75e3aa9086ec3535d4d07f0269aa94ea748b6cb71";

export class FfmpegClient {
  #worker: Worker | null = null;
  #id = 0;
  #pending = new Map<number, Pending>();
  #logs: Array<(event: FfmpegLog) => void> = [];
  #progress: Array<(event: FfmpegProgress) => void> = [];
  loaded = false;

  logs: string[] = [];

  on(event: "log" | "progress", callback: (event: FfmpegLog & FfmpegProgress) => void) {
    if (event === "log") this.#logs.push(callback as (event: FfmpegLog) => void);
    else this.#progress.push(callback as (event: FfmpegProgress) => void);
  }

  async load(config: { coreURL: string; wasmURL: string; classWorkerURL: string }, signal?: AbortSignal, onStage?: (ratio: number) => void) {
    if (!this.#worker) {
      const res = await fetch(config.classWorkerURL, { signal });
      if (!res.ok) throw new Error("worker " + res.status);
      const source = await res.text();
      const blob = new Blob([source], { type: "text/javascript" });
      const url = URL.createObjectURL(blob);
      this.#worker = new Worker(url);
      URL.revokeObjectURL(url);
      this.#worker.onmessage = (event: MessageEvent) => this.#onMessage(event);
      this.#worker.onerror = (event) => {
        const message = event.message || "ffmpeg worker failed";
        this.#pending.forEach((pending) => pending.reject(new Error(message)));
        this.#pending.clear();
      };
    }
    const wasmURL = await this.#joinWasm(config.wasmURL, signal, onStage);
    await this.#send("LOAD", { coreURL: config.coreURL, wasmURL }, undefined, signal);
    this.loaded = true;
  }

  /** Download pinned parts and hand the worker one blob URL. */
  async #joinWasm(base: string, signal?: AbortSignal, onStage?: (ratio: number) => void) {
    const manifestRes = await fetch(`${base}/manifest.json`, { signal });
    if (!manifestRes.ok) throw new Error("ffmpeg manifest " + manifestRes.status);
    const manifest = (await manifestRes.json()) as WasmManifest;
    const expected = manifest.wasmBytes ?? manifest.bytes;
    if (!expected) throw new Error("ffmpeg manifest has no byte count");
    const parts: Uint8Array[] = [];
    let got = 0;
    for (const part of manifest.parts) {
      const res = await fetch(`${base}/${part.name}`, { signal });
      if (!res.ok) throw new Error(`${part.name} ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.byteLength !== part.bytes) throw new Error(`${part.name} length ${bytes.byteLength}`);
      parts.push(bytes);
      got += bytes.byteLength;
      onStage?.(got / expected);
    }
    if (got !== expected) throw new Error(`joined wasm ${got} != ${expected}`);
    const joined = new Uint8Array(got);
    let offset = 0;
    for (const part of parts) {
      joined.set(part, offset);
      offset += part.byteLength;
    }
    return URL.createObjectURL(new Blob([joined], { type: "application/wasm" }));
  }

  exec(args: string[], signal?: AbortSignal) {
    return this.#send("EXEC", { args }, undefined, signal) as Promise<number>;
  }

  writeFile(path: string, data: Uint8Array, signal?: AbortSignal) {
    const copy = new Uint8Array(data);
    return this.#send("WRITE_FILE", { path, data: copy }, [copy.buffer], signal);
  }

  readFile(path: string, signal?: AbortSignal) {
    return this.#send("READ_FILE", { path, encoding: "binary" }, undefined, signal) as Promise<Uint8Array>;
  }

  deleteFile(path: string) {
    return this.#send("DELETE_FILE", { path });
  }

  terminate() {
    this.#worker?.terminate();
    this.#worker = null;
    this.loaded = false;
    this.#pending.forEach((pending) => pending.reject(new DOMException("aborted", "AbortError")));
    this.#pending.clear();
  }

  #onMessage(event: MessageEvent) {
    const payload = event.data as { id?: number; type: string; data: unknown };
    const { id, type, data } = payload;
    if (type === "LOG") {
      const message = String((data as FfmpegLog)?.message ?? data ?? "");
      this.messages.push(message);
      this.#logs.forEach((fn) => fn(data as FfmpegLog));
      return;
    }
    if (type === "PROGRESS") {
      this.#progress.forEach((fn) => fn(data as FfmpegProgress));
      return;
    }
    if (id == null) return;
    const pending = this.#pending.get(id);
    if (!pending) return;
    this.#pending.delete(id);
    if (type === "ERROR") {
        pending.reject(new Error(String((data as { message?: string })?.message || data)));
      }
    else pending.resolve(data);
  }

  #send(type: string, data: unknown, transfer?: Transferable[], signal?: AbortSignal) {
    if (!this.#worker) return Promise.reject(new Error("ffmpeg not loaded"));
    const id = this.#id++;
    return new Promise((resolve, reject) => {
      const onAbort = () => {
        this.#pending.delete(id);
        reject(new DOMException("aborted", "AbortError"));
      };
      if (signal?.aborted) return onAbort();
      signal?.addEventListener("abort", onAbort, { once: true });
      this.#pending.set(id, {
        resolve: (value) => {
          signal?.removeEventListener("abort", onAbort);
          resolve(value);
        },
        reject: (reason) => {
          signal?.removeEventListener("abort", onAbort);
          reject(reason);
        },
      });
      this.#worker!.postMessage({ id, type, data }, transfer ?? []);
    });
  }
}
