#!/usr/bin/env python3
"""Cut the official BBB iPhone trailer to 72 video frames and 216 audio samples."""
import struct
from pathlib import Path

SRC = Path(".cache/bbb-iphone.m4v")
DST = Path("public/samples/vidshift-sample.mp4")
VIDEO_N = 72
AUDIO_N = 216

def u32(b, i):
    return int.from_bytes(b[i:i+4], "big")

def kids(buf, start, end):
    i = start
    out = []
    while i + 8 <= end:
        size = u32(buf, i)
        typ = bytes(buf[i+4:i+8])
        if size < 8 or i + size > end:
            break
        out.append((typ, i, size))
        i += size
    return out

def deep(buf, start, end, name):
    for typ, off, size in kids(buf, start, end):
        if typ == name:
            return off, size
        if typ in (b"moov", b"trak", b"mdia", b"minf", b"stbl", b"edts"):
            hit = deep(buf, off + 8, off + size, name)
            if hit:
                return hit
    return None

def parse_stsc(buf, off):
    n = u32(buf, off + 12)
    return [(u32(buf, off + 16 + 12 * i), u32(buf, off + 20 + 12 * i), u32(buf, off + 24 + 12 * i)) for i in range(n)]

def parse_stsz(buf, off):
    count = u32(buf, off + 16)
    return [u32(buf, off + 20 + 4 * i) for i in range(count)]

def parse_stco(buf, off):
    n = u32(buf, off + 12)
    return [u32(buf, off + 16 + 4 * i) for i in range(n)]

def parse_stss(buf, off):
    n = u32(buf, off + 12)
    return [u32(buf, off + 16 + 4 * i) for i in range(n)]

def expand_chunks(stsc, stco):
    chunks = []
    for i, (first, spc, desc) in enumerate(stsc):
        last = stsc[i + 1][0] - 1 if i + 1 < len(stsc) else len(stco)
        for c in range(first, last + 1):
            chunks.append((stco[c - 1], spc, desc))
    return chunks

print("part1 loaded")

def sample_map(stsc, stco, sizes, n):
    chunks = expand_chunks(stsc, stco)
    located = []
    idx = 0
    for offset, spc, desc in chunks:
        cursor = offset
        for _ in range(spc):
            if idx >= n:
                return located
            located.append((idx + 1, cursor, sizes[idx], desc))
            cursor += sizes[idx]
            idx += 1
    return located

def box(typ, payload):
    return struct.pack(">I", 8 + len(payload)) + typ + payload

def fullbox(typ, version, flags, payload):
    return box(typ, struct.pack(">I", (version << 24) | flags) + payload)

src = SRC.read_bytes()
moov = next(item for item in kids(src, 0, len(src)) if item[0] == b"moov")
ftyp = next(item for item in kids(src, 0, len(src)) if item[0] == b"ftyp")
mdat_box = next(item for item in kids(src, 0, len(src)) if item[0] == b"mdat")
traks = [item for item in kids(src, moov[1] + 8, moov[1] + moov[2]) if item[0] == b"trak"]

def handler_of(off, size):
    h = deep(src, off + 8, off + size, b"hdlr")
    return bytes(src[h[0] + 16:h[0] + 20])

print("part2", len(traks), handler_of(*traks[0][1:]), handler_of(*traks[1][1:]))

def deep(buf, start, end, name):
    for typ, off, size in kids(buf, start, end):
        if typ == name:
            return off, size
        if typ in (b"moov", b"trak", b"mdia", b"minf", b"stbl", b"edts"):
            hit = deep(buf, off + 8, off + size, name)
            if hit:
                return hit
    return None

def parse_stsz(buf, off, size):
    body = buf[off + 12:off + size]
    sample_size = int.from_bytes(body[4:8], "big")
    count = int.from_bytes(body[8:12], "big")
    if sample_size:
        return [sample_size] * count
    sizes = []
    pos = 12
    for _ in range(count):
        sizes.append(int.from_bytes(body[pos:pos+4], "big"))
        pos += 4
    return sizes

def parse_stsc(buf, off, size):
    body = buf[off + 12:off + size]
    count = int.from_bytes(body[4:8], "big")
    entries = []
    pos = 8
    for _ in range(count):
        entries.append(tuple(int.from_bytes(body[pos+i*4:pos+i*4+4], "big") for i in range(3)))
        pos += 12
    return entries

def parse_stco(buf, off, size):
    body = buf[off + 12:off + size]
    count = int.from_bytes(body[4:8], "big")
    return [int.from_bytes(body[8+i*4:12+i*4], "big") for i in range(count)]

def locate(sizes, entries, chunks):
    located = []
    idx = 0
    for c in range(len(chunks)):
        first, per, desc = next(e for e in reversed(entries) if e[0] <= c + 1)
        cursor = chunks[c]
        for _ in range(per):
            if idx >= len(sizes):
                return located
            located.append((idx + 1, cursor, sizes[idx]))
            cursor += sizes[idx]
            idx += 1
    return located

print("helpers ready")
