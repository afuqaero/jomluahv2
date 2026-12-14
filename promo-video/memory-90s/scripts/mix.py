"""Mixes the voiceover lines and the music bed onto the rendered picture with ffmpeg.

Usage (from promo-video/memory-90s):
  python3 scripts/mix.py <silent_render.mp4> <music.wav> <out.mp4>

Each voice line is placed at its start time from timings.json, the music is
ducked under the voice with a sidechain compressor, and the result is
normalised to about -14 LUFS with a -1.5 dBTP ceiling.
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
video, music, out = sys.argv[1:4]
timings = json.loads((ROOT / "timings.json").read_text())
voice = timings["voice"]
total = timings["total"]

cmd = ["ffmpeg", "-y", "-i", video, "-i", music]
for vid in voice:
    cmd += ["-i", str(ROOT / "assets" / "audio" / f"{vid}.wav")]

parts = []
labels = []
for i, (vid, v) in enumerate(voice.items()):
    ms = int(round(v["start"] * 1000))
    parts.append(f"[{i + 2}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={ms}|{ms}[v{i}]")
    labels.append(f"[v{i}]")
parts.append(f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0,apad,atrim=0:{total}[vo]")
parts.append("[vo]asplit=2[vo1][vo2]")
parts.append(f"[1:a]aresample=48000,volume=0.55,atrim=0:{total}[mus]")
parts.append("[mus][vo1]sidechaincompress=threshold=0.03:ratio=6:attack=60:release=500[duck]")
parts.append("[vo2]highpass=f=80,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,volume=1.6[vop]")
parts.append("[duck][vop]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]")

cmd += ["-filter_complex", ";".join(parts), "-map", "0:v", "-map", "[a]",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", str(total), out]
subprocess.run(cmd, check=True)
print("wrote", out)
