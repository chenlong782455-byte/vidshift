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
      ffmpeg = await createFFmpegCore({
        mainScriptUrlOrBlob: coreURL + "#" + btoa(JSON.stringify({ wasmURL: wasmURL })),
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
