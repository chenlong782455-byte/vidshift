#!/usr/bin/env python3
"""Cut a short valid H.264+AAC MP4 from the official Big Buck Bunny iPhone trailer."""
import struct
from pathlib import Path

SRC = Path(".cache/bbb-iphone.m4v")
DST = Path("public/samples/vidshift-sample.mp4")
VIDEO_N = 72
AUDIO_N = 124

def u32(buf, i):
    return int.from_bytes(buf[i:i+4], "big")

def kids(buf, start, end):
    out = []
    p = start
    while p + 8 <= end and p + 8 <= len(buf):
        size = u32(buf, p)
        typ = bytes(buf[p+4:p+8])
        if size < 8 or p + size > len(buf):
            break
        out.append((typ, p, size))
        p += size
    return out

def deep(buf, start, end, name):
    for typ, off, size in kids(buf, start, end):
        if typ == name:
            return (off, size)
        if typ in (b"moov", b"trak", b"mdia", b"minf", b"stbl", b"edts"):
            found = deep(buf, off + 8, off + size, name)
            if found:
                return found
    return None

def handler_of(buf, off, size):
    h = deep(buf, off + 8, off + size, b"hdlr")
    return bytes(buf[h[0] + 16:h[0] + 20])

def parse_stsc(buf, off):
    n = u32(buf, off + 12)
    entries = []
    p = off + 16
    for _ in range(n):
        entries.append((u32(buf, p), u32(buf, p + 4), u32(buf, p + 8)))
        p += 12
    return entries

def parse_stco(buf, off):
    n = u32(buf, off + 12)
    p = off + 16
    return [u32(buf, p + 4 * i) for i in range(n)]

def parse_stsz(buf, off):
    sample_size = u32(buf, off + 12)
    count = u32(buf, off + 16)
    if sample_size:
        return [sample_size] * count
    p = off + 20
    return [u32(buf, p + 4 * i) for i in range(count)]

def parse_stts(buf, off):
    n = u32(buf, off + 12)
    p = off + 16
    return [(u32(buf, p + 8 * i), u32(buf, p + 8 * i + 4)) for i in range(n)]

def parse_stss(buf, off):
    n = u32(buf, off + 12)
    p = off + 16
    return [u32(buf, p + 4 * i) for i in range(n)]

def sample_map(stsc, stco, sizes):
    located = []
    idx = 0
    chunks = []
    for i, (first, per, desc) in enumerate(stsc):
        last = stsc[i + 1][0] - 1 if i + 1 < len(stsc) else len(stco)
        for chunk_i in range(first, last + 1):
            chunks.append((stco[chunk_i - 1], per, desc))
    for offset, per, desc in chunks:
        cursor = offset
        for _ in range(per):
            if idx >= len(sizes):
                return located
            located.append((idx + 1, cursor, sizes[idx], desc))
            cursor += sizes[idx]
            idx += 1
    return located

print("helpers defined", SRC.exists(), SRC.stat().st_size if SRC.exists() else 0)

def box(typ, payload):
    return struct.pack(">I", 8 + len(payload)) + typ + payload

def fullbox(typ, version_flags, payload):
    return box(typ, struct.pack(">I", version_flags) + payload)

def rewrite_stts(count, delta):
    return fullbox(b"stts", 0, struct.pack(">I", 1) + struct.pack(">II", count, delta))

def rewrite_stsz(sizes):
    body = struct.pack(">II", 0, len(sizes)) + b"".join(struct.pack(">I", s) for s in sizes)
    return fullbox(b"stsz", 0, body)

def rewrite_stss(keys):
    body = struct.pack(">I", len(keys)) + b"".join(struct.pack(">I", k) for k in keys)
    return fullbox(b"stss", 0, body)

def rewrite_stsc(entries):
    body = struct.pack(">I", len(entries))
    for first, per, desc in entries:
        body += struct.pack(">III", first, per, desc)
    return fullbox(b"stsc", 0, body)

def rewrite_stco(offsets):
    body = struct.pack(">I", len(offsets)) + b"".join(struct.pack(">I", o) for o in offsets)
    return fullbox(b"stco", 0, body)

def patch_u32(buf, at, value):
    buf[at:at+4] = struct.pack(">I", value)

def patch_duration(buf, trak_off, trak_size, duration, timescale):
    tkhd = deep(buf, trak_off + 8, trak_off + trak_size, b"tkhd")
    # version 0 duration at +20 inside the box payload? tkhd version at box+8, duration at box+28
    patch_u32(buf, tkhd[0] + 28, duration)
    mdhd = deep(buf, trak_off + 8, trak_off + trak_size, b"mdhd")
    # mdhd version at box+8, timescale at box+20, duration at box+24
    patch_u32(buf, mdhd[0] + 20, timescale)
    patch_u32(buf, mdhd[0] + 24, duration)
    elst = deep(buf, trak_off + 8, trak_off + trak_size, b"elst")
    if elst:
        # elst version at box+8, entry count at box+12, duration at box+16
        patch_u32(buf, elst[0] + 16, duration)

src = SRC.read_bytes()
moov = next(i for i in kids(src, 0, len(src)) if i[0] == b"moov")
ftyp = next(i for i in kids(src, 0, len(src)) if i[0] == b"ftyp")
traks = [i for i in kids(src, moov[1] + 8, moov[1] + moov[2]) if i[0] == b"trak"]
print("loaded", len(traks), "ftyp", ftyp[2], "moov", moov[2])
for trak in traks:
    h = handler_of(src, trak[1], trak[2])
    n = AUDIO_N if h == b"soun" else VIDEO_N
    stsc = deep(src, trak[1], trak[1] + trak[2], b"stsc")
    stco = deep(src, trak[1], trak[1] + trak[2], b"stco")
    stsz = deep(src, trak[1], trak[1] + trak[2], b"stsz")
    located = sample_map(parse_stsc(src, stsc[0]), parse_stco(src, stco[0]), parse_stsz(src, stsz[0]))
    keep = located[:n]
    end = keep[-1][1] + keep[-1][2]
    print(h, "keep", n, "first", keep[0][1], "last_end", end, "inside", end <= len(src))

chunks = {}
tables = {}
for trak in traks:
    h = handler_of(src, trak[1], trak[2])
    n = AUDIO_N if h == b"soun" else VIDEO_N
    stsc = deep(src, trak[1], trak[1] + trak[2], b"stsc")
    stco = deep(src, trak[1], trak[1] + trak[2], b"stco")
    stsz = deep(src, trak[1], trak[1] + trak[2], b"stsz")
    stss = deep(src, trak[1], trak[1] + trak[2], b"stss")
    located = sample_map(parse_stsc(src, stsc[0]), parse_stco(src, stco[0]), parse_stsz(src, stsz[0]))[:n]
    keys = []
    if stss:
        count = int.from_bytes(src[stss[0]+12:stss[0]+16], "big")
        keys = [int.from_bytes(src[stss[0]+16+4*i:stss[0]+20+4*i], "big") for i in range(count)]
        keys = [k for k in keys if k <= n]
    chunks[h] = located
    tables[h] = (trak, keys, located)

# Interleave samples in file order so chunk offsets stay monotonic and simple:
# write each kept sample as its own chunk, in original file order.
order = []
for h, located in chunks.items():
    for idx, off, size, desc in located:
        order.append((off, h, idx, size, desc))
order.sort()
mdat = bytearray()
new_off = {}
cursor = 0
for off, h, idx, size, desc in order:
    new_off[(h, idx)] = cursor
    mdat += src[off:off+size]
    cursor += size

out_tables = {}
for h, (trak, keys, located) in tables.items():
    sizes = [size for _, _, size, _ in located]
    offsets = [new_off[(h, idx)] for idx, _, _, _ in located]
    entries = [(i + 1, 1, located[i][3]) for i in range(len(located))]
    out_tables[h] = (trak, sizes, offsets, entries, keys)

print("mdat", len(mdat), "samples", len(order))
Path(".cache/cut-state.txt").write_text(f"{len(mdat)}\n")
Path(".cache/cut-mdat.bin").write_bytes(mdat)
import json
meta = {}
for h, (trak, sizes, offsets, entries, keys) in out_tables.items():
    meta[h.decode()] = {
        "trak": [int(trak[1]), int(trak[2])],
        "sizes": [int(x) for x in sizes],
        "offsets": [int(x) for x in offsets],
        "entries": [[int(a), int(b), int(c)] for a, b, c in entries],
        "keys": [int(x) for x in keys],
    }
Path(".cache/cut-meta.json").write_text(json.dumps(meta))
print("state written")
