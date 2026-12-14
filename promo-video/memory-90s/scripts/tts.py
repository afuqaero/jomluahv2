"""Voiceover with Kokoro (Apache-2.0, runs offline).

Model files (GitHub release thewh1teagle/kokoro-onnx, tag model-files-v1.0):
  kokoro-v1.0.onnx, voices-v1.0.bin  -> put them in $KOKORO_DIR (default ~/models)

Usage (from promo-video/memory-90s): pip install kokoro-onnx soundfile
  python3 scripts/tts.py [voice]      # default af_heart
Writes assets/audio/<id>.wav and scripts/durations.json, then run build.py.
"""
import json
import os
import sys
from pathlib import Path

import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
models = Path(os.environ.get("KOKORO_DIR", Path.home() / "models"))
k = Kokoro(str(models / "kokoro-v1.0.onnx"), str(models / "voices-v1.0.bin"))
voice = sys.argv[1] if len(sys.argv) > 1 else "af_heart"
out = {}
for s in json.loads((ROOT / "scripts" / "script.json").read_text()):
    # spell the name the way it is said
    audio, sr = k.create(s["text"].replace("JomLuah", "Jom Luah"), voice=voice, speed=1.0, lang="en-us")
    sf.write(ROOT / "assets" / "audio" / f"{s['id']}.wav", audio, sr)
    out[s["id"]] = len(audio) / sr
    print(s["id"], round(len(audio) / sr, 2))
print("total", round(sum(out.values()), 2))
(ROOT / "scripts" / "durations.json").write_text(json.dumps(out, indent=1))
