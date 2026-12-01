/* Classic worker matching @ffmpeg/ffmpeg 0.12's message protocol.
   Loaded from a blob URL so the page never imports ffmpeg's ESM worker
   (Turbopack cannot resolve `new Worker(new URL(..., import.meta.url))`). */
var FFMessageType = {
  LOAD: "LOAD",
  EXEC: "EXEC",
  FFPROBE: "FFPROBE",
  WRITE_FILE: "WRITE_FILE",
  READ_FILE: "READ_FILE",
  DELETE_FILE: "DELETE_FILE",
  RENAME: "RENAME",
  CREATE_DIR: "CREATE_DIR",
  LIST_DIR: "LIST_DIR",
  DELETE_DIR: "DELETE_DIR",
  ERROR: "ERROR",
  PROGRESS: "PROGRESS",
  LOG: "LOG",
  MOUNT: "MOUNT",
  UNMOUNT: "UNMOUNT",
};

var ffmpeg;

function load(data) {
  var coreURL = data.coreURL;
  var wasmURL = data.wasmURL;
  if (!coreURL) throw new Error("missing coreURL");
  importScripts(coreURL);
  if (typeof self.createFFmpegCore !== "function") {
    throw new Error("ffmpeg-core.js did not define createFFmpegCore");
  }
  return self.createFFmpegCore({
    mainScriptUrlOrBlob: coreURL + "#" + btoa(JSON.stringify({ wasmURL: wasmURL })),
  }).then(function (core) {
    ffmpeg = core;
    ffmpeg.setLogger(function (event) {
      self.postMessage({ type: FFMessageType.LOG, data: event });
    });
    ffmpeg.setProgress(function (event) {
      self.postMessage({ type: FFMessageType.PROGRESS, data: event });
    });
    return true;
  });
}

function exec(data) {
  ffmpeg.setTimeout(data.timeout == null ? -1 : data.timeout);
  ffmpeg.exec.apply(ffmpeg, data.args);
  var ret = ffmpeg.ret;
  ffmpeg.reset();
  return ret;
}

self.onmessage = function (event) {
  var id = event.data.id;
  var type = event.data.type;
  var data = event.data.data;
  try { console.log("ffmpeg-worker in", type); } catch (e) { /* ignore */ }
  var done = function (payload) {
    var transfer = [];
    if (payload instanceof Uint8Array) transfer.push(payload.buffer);
    self.postMessage({ id: id, type: type, data: payload }, transfer);
  };
  var fail = function (err) {
    var message = err && err.toString ? err.toString() : String(err);
    try { console.error("ffmpeg-worker", type, message); } catch (e) { /* ignore */ }
    self.postMessage({
      id: id,
      type: FFMessageType.ERROR,
      data: message,
    });
  };
  try {
    if (type !== FFMessageType.LOAD && !ffmpeg) throw new Error("ffmpeg is not loaded");
    if (type === FFMessageType.LOAD) {
      load(data).then(done).catch(fail);
      return;
    }
    if (type === FFMessageType.EXEC) return done(exec(data));
    if (type === FFMessageType.FFPROBE) {
      ffmpeg.setTimeout(data.timeout == null ? -1 : data.timeout);
      ffmpeg.ffprobe.apply(ffmpeg, data.args);
      var probe = ffmpeg.ret;
      ffmpeg.reset();
      return done(probe);
    }
    if (type === FFMessageType.WRITE_FILE) {
      ffmpeg.FS.writeFile(data.path, data.data);
      return done(true);
    }
    if (type === FFMessageType.READ_FILE) {
      return done(ffmpeg.FS.readFile(data.path, { encoding: data.encoding }));
    }
    if (type === FFMessageType.DELETE_FILE) {
      ffmpeg.FS.unlink(data.path);
      return done(true);
    }
    if (type === FFMessageType.RENAME) {
      ffmpeg.FS.rename(data.oldPath, data.newPath);
      return done(true);
    }
    if (type === FFMessageType.CREATE_DIR) {
      ffmpeg.FS.mkdir(data.path);
      return done(true);
    }
    if (type === FFMessageType.LIST_DIR) return done(ffmpeg.FS.readdir(data.path));
    if (type === FFMessageType.DELETE_DIR) {
      ffmpeg.FS.rmdir(data.path);
      return done(true);
    }
    throw new Error("unknown message type " + type);
  } catch (err) {
    fail(err);
  }
};
