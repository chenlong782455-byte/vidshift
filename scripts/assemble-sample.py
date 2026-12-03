#!/usr/bin/env python3
import json, struct
from pathlib import Path

src = Path(".cache/bbb-iphone.m4v").read_bytes()
meta = json.loads(Path(".cache/cut-meta.json").read_text())
mdat = Path(".cache/cut-mdat.bin").read_bytes()

def u32(buf, i):
    return int.from_bytes(buf[i:i+4], "big")

def kids(buf, start, end):
    p, out = start, []
    while p + 8 <= end:
        size = u32(buf, p)
        typ = bytes(buf[p+4:p+8])
        if size < 8 or p + size > end:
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

def box(typ, payload):
    return struct.pack(">I", 8 + len(payload)) + typ + payload

def fullbox(typ, flags, payload):
    return box(typ, struct.pack(">I", flags) + payload)

print("assemble helpers", len(src), len(mdat))


def box(typ, payload):
    return struct.pack(">I", 8 + len(payload)) + typ + payload

def full(typ, body):
    return box(typ, b"\x00\x00\x00\x00" + body)

def table(typ, rows, width, pack):
    body = struct.pack(">I", len(rows))
    for row in rows:
        body += struct.pack(pack, *row) if isinstance(row, tuple) else struct.pack(pack, row)
    return full(typ, body)

def stsc_box(entries):
    body = struct.pack(">I", len(entries))
    for first, per, desc in entries:
        body += struct.pack(">III", first, per, desc)
    return full(b"stsc", body)

def stsz_box(sizes):
    body = struct.pack(">II", 0, len(sizes))
    for size in sizes:
        body += struct.pack(">I", size)
    return full(b"stsz", body)

def stco_box(offsets):
    body = struct.pack(">I", len(offsets))
    for off in offsets:
        body += struct.pack(">I", off)
    return full(b"stco", body)

def stts_box(count, delta):
    return full(b"stts", struct.pack(">III", 1, count, delta))

def stss_box(keys):
    body = struct.pack(">I", len(keys))
    for key in keys:
        body += struct.pack(">I", key)
    return full(b"stss", body)

print("box helpers")

def rewrite_trak(trak_bytes, sizes, timescale, duration, keys, mdat_base, cursor):
    data = bytearray(trak_bytes)
    # mdhd duration at +24 of mdhd payload after size+type+version = box+20
    mdhd = deep(data, 8, len(data), b"mdhd")
    if mdhd:
        off = mdhd[0]
        data[off+24:off+28] = struct.pack(">I", duration)
    tkhd = deep(data, 8, len(data), b"tkhd")
    if tkhd:
        data[tkhd[0]+28:tkhd[0]+32] = struct.pack(">I", duration)
    elst = deep(data, 8, len(data), b"elst")
    if elst:
        data[elst[0]+16:elst[0]+20] = struct.pack(">I", duration)
    stts = deep(data, 8, len(data), b"stts")
    if stts:
        payload = struct.pack(">II", 0, 1) + struct.pack(">II", len(sizes), 1024 if timescale == 44100 else 24)
        data[stts[0]:stts[0]+stts[1]] = box(b"stts", payload)
    stsz = deep(data, 8, len(data), b"stsz")
    if stsz:
        payload = struct.pack(">III", 0, 0, len(sizes)) + b"".join(struct.pack(">I", n) for n in sizes)
        data[stsz[0]:stsz[0]+stsz[1]] = box(b"stsz", payload)
    stsc = deep(data, 8, len(data), b"stsc")
    if stsc:
        payload = struct.pack(">II", 0, 1) + struct.pack(">III", 1, len(sizes), 1)
        data[stsc[0]:stsc[0]+stsc[1]] = box(b"stsc", payload)
    stco = deep(data, 8, len(data), b"stco")
    if stco:
        offsets = []
        pos = cursor
        for size in sizes:
            offsets.append(mdat_base + pos)
            pos += size
        payload = struct.pack(">II", 0, len(offsets)) + b"".join(struct.pack(">I", n) for n in offsets)
        data[stco[0]:stco[0]+stco[1]] = box(b"stco", payload)
    stss = deep(data, 8, len(data), b"stss")
    if stss and keys:
        payload = struct.pack(">II", 0, len(keys)) + b"".join(struct.pack(">I", n) for n in keys)
        data[stss[0]:stss[0]+stss[1]] = box(b"stss", payload)
    return bytes(data), cursor + sum(sizes)

print("rewrite helper")

meta = json.loads(META.read_text())
src = SRC.read_bytes()
mdat = MDAT.read_bytes()
ftyp = next(i for i in kids(src, 0, len(src)) if i[0] == b"ftyp")
moov = next(i for i in kids(src, 0, len(src)) if i[0] == b"moov")
ftyp_bytes = src[ftyp[1]:ftyp[1]+ftyp[2]]
# ftyp + moov header + rewritten traks + mdat. stco is relative to the finished file, so build moov first then patch.
audio = meta["soun"]
video = meta["vide"]
audio_trak = bytes(src[audio["trak"][0]:audio["trak"][0]+audio["trak"][1]])
video_trak = bytes(src[video["trak"][0]:video["trak"][0]+video["trak"][1]])
# placeholder base; patched after we know moov size
audio_out, _ = rewrite_trak(audio_trak, audio["sizes"], 44100, len(audio["sizes"]) * 1024, [], 0, 0)
video_out, _ = rewrite_trak(video_trak, video["sizes"], 600, len(video["sizes"]) * 24, video["keys"], 0, 0)
mvhd = deep(src, moov[1]+8, moov[1]+moov[2], b"mvhd")
mvhd_bytes = bytearray(src[mvhd[0]:mvhd[0]+mvhd[1]])
mvhd_bytes[24:28] = struct.pack(">I", 2880)
moov_payload = bytes(mvhd_bytes) + audio_out + video_out
moov_box = box(b"moov", moov_payload)
mdat_base = len(ftyp_bytes) + len(moov_box) + 8
audio_out, _ = rewrite_trak(audio_trak, audio["sizes"], 44100, len(audio["sizes"]) * 1024, [], mdat_base, 0)
video_out, _ = rewrite_trak(video_trak, video["sizes"], 600, len(video["sizes"]) * 24, video["keys"], mdat_base, sum(audio["sizes"]))
moov_box = box(b"moov", bytes(mvhd_bytes) + audio_out + video_out)
mdat_box = struct.pack(">I", 8 + len(mdat)) + b"mdat" + mdat
out = ftyp_bytes + moov_box + mdat_box
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_bytes(out)
print("wrote", OUT, len(out), "ftyp", out[4:8], "mdat_base", mdat_base)
