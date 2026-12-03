#!/usr/bin/env python3
from pathlib import Path
src = Path(".cache/bbb-head.mp4").read_bytes()

def u32(b, i):
    return int.from_bytes(b[i:i+4], "big")

def set_u32(b, i, n):
    b[i:i+4] = int(n).to_bytes(4, "big")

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

def find_box(buf, start, end, name):
    for typ, off, size in kids(buf, start, end):
        if typ == name:
            return off, size
    return None

def patch_durations(buf, video_dur, audio_dur, movie_dur):
    for typ, off, size in kids(buf, 8, len(buf)):
        if typ != b"mvhd":
            continue
        ver = buf[off+8]
        if ver == 0:
            set_u32(buf, off+24, movie_dur)
        else:
            buf[off+28:off+36] = int(movie_dur).to_bytes(8, "big")
    for typ, off, size in kids(buf, 8, len(buf)):
        if typ != b"trak":
            continue
        mdhd = find_box(buf, off+8, off+size, b"mdia")
        if not mdhd:
            continue
        moff, msize = mdhd
        h = find_box(buf, moff+8, moff+msize, b"mdhd")
        if not h:
            continue
        hoff, hsize = h
        ver = buf[hoff+8]
        ts_at = hoff+20 if ver == 0 else hoff+28
        timescale = u32(buf, ts_at)
        dur = video_dur if timescale == 12288 else audio_dur if timescale == 44100 else movie_dur
        if ver == 0:
            set_u32(buf, ts_at+4, dur)
        else:
            buf[ts_at+4:ts_at+12] = int(dur).to_bytes(8, "big")
        edts = find_box(buf, off+8, off+size, b"edts")
        if not edts:
            continue
        eoff, esize = edts
        elst = find_box(buf, eoff+8, eoff+esize, b"elst")
        if not elst:
            continue
        loff, lsize = elst
        ver = buf[loff+8]
        count = u32(buf, loff+12)
        p = loff+16
        step = 12 if ver == 0 else 20
        for _ in range(count):
            if ver == 0:
                set_u32(buf, p, movie_dur)
            else:
                buf[p:p+8] = int(movie_dur).to_bytes(8, "big")
            p += step


V_STSZ, A_STSZ = 1232, 186875
V_STCO, A_STCO = 58512, 289655
V_STTS, A_STTS = 592, 116183
V_STSS = 616
MDAT = 347209
V_COUNT = 192
A_COUNT = 344
V_DUR = 192 * 512
A_DUR = 344 * 1024
MOVIE_DUR = 7993

def sample_sizes(off, count):
    uniform = u32(src, off + 12)
    n = u32(src, off + 16)
    if uniform:
        return [uniform] * count
    return [u32(src, off + 20 + 4 * i) for i in range(count)]

def chunk_offsets(off, count):
    return [u32(src, off + 16 + 4 * i) for i in range(count)]

v_sizes = sample_sizes(V_STSZ, V_COUNT)
a_sizes = sample_sizes(A_STSZ, A_COUNT)
v_offs = chunk_offsets(V_STCO, V_COUNT)
a_offs = chunk_offsets(A_STCO, A_COUNT)
pieces = []
for off, size in zip(v_offs, v_sizes):
    pieces.append((off, size, "v"))
for off, size in zip(a_offs, a_sizes):
    pieces.append((off, size, "a"))
pieces.sort()
end = pieces[-1][0] + pieces[-1][1]
if end > len(src) + 32:
    raise SystemExit(f"media runs past download: {end}")
media = bytearray(src[MDAT:end])
new_v, new_a = [], []
for off, size, kind in pieces:
    rel = off - MDAT
    (new_v if kind == "v" else new_a).append(rel + 8)

def rewrite_stsz(buf, off, sizes):
    set_u32(buf, off, 20 + 4 * len(sizes))
    set_u32(buf, off + 12, 0)
    set_u32(buf, off + 16, len(sizes))
    for i, n in enumerate(sizes):
        set_u32(buf, off + 20 + 4 * i, n)

def rewrite_stco(buf, off, offsets):
    set_u32(buf, off, 16 + 4 * len(offsets))
    set_u32(buf, off + 12, len(offsets))
    for i, n in enumerate(offsets):
        set_u32(buf, off + 16 + 4 * i, n)

moov = bytearray(src[32:32+347161])
rewrite_stsz(moov, V_STSZ - 32, v_sizes)
rewrite_stsz(moov, A_STSZ - 32, a_sizes)
rewrite_stco(moov, V_STCO - 32, new_v)
rewrite_stco(moov, A_STCO - 32, new_a)
set_u32(moov, V_STTS - 32 + 16, V_COUNT)
set_u32(moov, A_STTS - 32 + 16, A_COUNT)
set_u32(moov, V_STSS - 32, 16 + 4 * 1)
set_u32(moov, V_STSS - 32 + 12, 1)
set_u32(moov, V_STSS - 32 + 16, 1)
patch_durations(moov, V_DUR, A_DUR, MOVIE_DUR)
set_u32(moov, 0, len(moov))
mdat = bytearray(8 + len(media))
set_u32(mdat, 0, len(mdat))
mdat[4:8] = b"mdat"
mdat[8:] = media
out = bytearray(src[:32]) + moov + mdat
Path("public/samples").mkdir(parents=True, exist_ok=True)
Path("public/samples/vidshift-sample.mp4").write_bytes(out)
print("wrote", len(out), "video", sum(v_sizes), "audio", sum(a_sizes), "dur_ms", MOVIE_DUR)
