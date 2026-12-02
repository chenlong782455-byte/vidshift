/**
 * Classic worker for the single-thread ffmpeg core.
 * The page sends a same-origin core script URL and a wasm URL. importScripts
 * runs here: a module worker cannot call it, and the core cannot cross postMessage.
 */
let ffmpeg;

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
};

async function resolveWasm(wasmURL) {
  const direct = await fetch(wasmURL);
  if (direct.ok) {
    direct.body && direct.body.cancel && direct.body.cancel();
    return wasmURL;
  }
  const base = wasmURL.replace(/[^/]+$/, "");
  const listed = await fetch(base + "manifest.json");
  if (!listed.ok) throw new Error("encoder core missing (" + direct.status + ")");
  const manifest = await listed.json();
  const listedParts = Array.isArray(manifest.parts) ? manifest.parts : [];
  const names = listedParts.map((part) => (typeof part === "string" ? part : part && part.name)).filter(Boolean);
  if (!names.length) throw new Error("encoder core has no parts");
  const chunks = [];
  for (const name of names) {
    const response = await fetch(base + name);
    if (!response.ok) throw new Error("encoder part missing: " + name);
    chunks.push(new Uint8Array(await response.arrayBuffer()));
  }
  const blob = new Blob(chunks, { type: "application/wasm" });
  return URL.createObjectURL(blob);
}

self.onmessage = async (event) => {
  const { id, type, data } = event.data || {};
  const trans = [];
  let payload;
  try {
    if (type === MESSAGE.LOAD) {
      const coreURL = String(data.coreURL || "");
      const wasmURL = String(data.wasmURL || "");
      if (!coreURL || !wasmURL) throw new Error("encoder urls missing");
      importScripts(coreURL);
      if (typeof createFFmpegCore !== "function") {
        throw new Error("encoder script missing createFFmpegCore");
      }
      // The single-thread core is ~32 MB, past the 25 MB static-file cap, so
      // the build stores it as parts. Join them here and hand the core a blob
      // URL. A direct ffmpeg-core.wasm (under the cap, or a local server) is
      // used as-is when it answers.
      const resolved = await resolveWasm(wasmURL);
      ffmpeg = await createFFmpegCore({
        mainScriptUrlOrBlob: coreURL + "#" + btoa(JSON.stringify({ wasmURL: resolved })),
      });
      ffmpeg.setLogger((log) => {
        self.postMessage({ type: MESSAGE.LOG, data: log });
      });
      ffmpeg.setProgress((progress) => {
        self.postMessage({ type: MESSAGE.PROGRESS, data: progress });
      });
      payload = true;
    } else if (type === MESSAGE.EXEC) {
      if (!ffmpeg) throw new Error("ffmpeg is not loaded");
      const args = data.args;
      ffmpeg.setTimeout?.(data.timeout);
      ffmpeg.exec(...args);
      const code = ffmpeg.ret;
      ffmpeg.reset?.();
      payload = code;
    } else if (type === MESSAGE.WRITE_FILE) {
      if (!ffmpeg) throw new Error("ffmpeg is not loaded");
      ffmpeg.FS.writeFile(data.path, data.data);
      payload = true;
    } else if (type === MESSAGE.READ_FILE) {
      if (!ffmpeg) throw new Error("ffmpeg is not loaded");
      const file = ffmpeg.FS.readFile(data.path);
      payload = file.buffer;
      trans.push(payload);
    } else if (type === MESSAGE.DELETE_FILE) {
      if (!ffmpeg) throw new Error("ffmpeg is not loaded");
      ffmpeg.FS.unlink(data.path);
      payload = true;
    } else if (type === MESSAGE.TERMINATE) {
      ffmpeg?.terminate?.();
      return;
    } else {
      throw new Error("unknown message");
    }
    self.postMessage({ id, type, data: payload }, trans);
  } catch (error) {
    self.postMessage({
      id,
      type: MESSAGE.ERROR,
      data: error instanceof Error ? error.message : String(error),
    });
  }
};
