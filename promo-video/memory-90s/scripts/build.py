"""Builds index.html and timings.json from the voiceover lengths.

Each scene starts, its voice lines play at fixed offsets, and the scene holds
for a short tail after the last line. Changing a line in script.json and
re-running tts.py + build.py re-times the whole film.

Usage (from promo-video/memory-90s): python3 scripts/build.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
dur = json.loads((ROOT / "scripts" / "durations.json").read_text())
script = {s["id"]: s["text"] for s in json.loads((ROOT / "scripts" / "script.json").read_text())}

# scene id, [(voice id, offset from previous line end or scene start)], tail after last line
SCENES = [
    ("hook", [("hook1", 0.6), ("hook2", 0.9)], 1.5),
    ("meet", [("meet", 0.4)], 0.6),
    ("feat", [("feat", 0.4)], 1.3),
    ("memq", [("memq", 0.4)], 0.7),
    ("l1", [("l1", 0.4)], 0.8),
    ("l2", [("l2", 0.4)], 0.5),
    ("l3", [("l3", 0.4)], 0.6),
    ("l4", [("l4", 0.4)], 0.7),
    ("safe", [("safe", 0.4)], 0.6),
    ("ctrl", [("ctrl", 0.4)], 0.8),
    ("priv", [("priv", 0.4)], 0.8),
    ("cta", [("cta", 0.6)], 2.6),
]

t = 0.0
scenes = {}
voice = {}
for sid, lines, tail in SCENES:
    start = t
    cur = start
    for vid, gap in lines:
        cur += gap
        voice[vid] = {"start": round(cur, 3), "dur": round(dur[vid], 3), "text": script[vid]}
        cur += dur[vid]
    end = cur + tail
    scenes[sid] = {"start": round(start, 3), "dur": round(end - start, 3)}
    t = end
TOTAL = round(t, 3)


# Captions: split each line into short groups at punctuation (max 6 words) and
# spread the line's time across them by character count.
def groups(text, max_words=8):
    words = text.split()
    out, cur = [], []
    for w in words:
        cur.append(w)
        end = re.search(r"[.?!]$", w) and len(cur) >= 2
        comma = re.search(r",$", w) and len(cur) >= 4
        if end or comma or len(cur) >= max_words:
            out.append(" ".join(cur))
            cur = []
    if cur:
        if out and len(cur) <= 2 and len(out[-1].split()) + len(cur) <= max_words + 1:
            out[-1] += " " + " ".join(cur)
        else:
            out.append(" ".join(cur))
    return out


captions = []
for vid, v in voice.items():
    gs = groups(script[vid])
    total_chars = sum(len(g) for g in gs)
    t0 = v["start"]
    for g in gs:
        d = v["dur"] * len(g) / total_chars
        captions.append({"text": g, "start": round(t0, 3), "dur": round(d, 3)})
        t0 += d

timings = {"total": TOTAL, "scenes": scenes, "voice": voice, "captions": captions}
(ROOT / "timings.json").write_text(json.dumps(timings, indent=1))

tpl = (ROOT / "scripts" / "index.template.html").read_text()
caption_html = "\n".join(
    f'        <div id="cap{i}" class="clip cap" data-start="{c["start"]}" data-duration="{c["dur"]}" data-track-index="9"><span>{c["text"]}</span></div>'
    for i, c in enumerate(captions)
)
repl = {"TOTAL": str(TOTAL), "TIMINGS": json.dumps(timings), "CAPTIONS": caption_html}
for sid, s in scenes.items():
    repl[f"S_{sid}"] = str(s["start"])
    repl[f"D_{sid}"] = str(s["dur"])
# The 3D layer spans from the memory question to the end of the safety scene.
repl["S_3d"] = str(scenes["memq"]["start"])
repl["D_3d"] = str(round(scenes["ctrl"]["start"] + 0.9 - scenes["memq"]["start"], 3))
html = re.sub(r"@@(\w+)@@", lambda m: repl[m.group(1)], tpl)
(ROOT / "index.html").write_text(html)
print("total", TOTAL)
for sid, s in scenes.items():
    print(f"{sid:5s} {s['start']:6.2f} +{s['dur']:.2f}")
