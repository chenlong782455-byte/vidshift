// Inspect the sample descriptions of the exported MP4, not the source extension,
// encoder options, or a byte string that could also occur inside media data.
export function hasAacTrack(bytes: Uint8Array): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const path = ['moov', 'trak', 'mdia', 'minf', 'stbl', 'stsd', 'mp4a'];
  function find(start: number, end: number, depth: number): boolean {
    for (let pos = start; pos + 8 <= end;) {
      let size = view.getUint32(pos), header = 8;
      if (size === 1) {
        if (pos + 16 > end) return false;
        size = view.getUint32(pos + 8) * 4294967296 + view.getUint32(pos + 12);
        header = 16;
      } else if (size === 0) size = end - pos;
      if (size < header || size > end - pos) return false;
      const type = String.fromCharCode(...bytes.subarray(pos + 4, pos + 8));
      if (type === path[depth] && (depth === path.length - 1 || find(pos + header + (type === 'stsd' ? 8 : 0), pos + size, depth + 1))) return true;
      pos += size;
    }
    return false;
  }
  // The fixed encoder writes AAC as mp4a; no other audio encoding is offered.
  return find(0, bytes.byteLength, 0);
}
