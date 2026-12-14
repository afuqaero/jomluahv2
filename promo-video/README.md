# JomLuah promo video (Remotion)

60-second 1920x1080 promo, built with Remotion in JomLuah's theme (#563bfa, indigo gradient, Plus Jakarta Sans).

```bash
npm install
python3 music.py public/music.wav   # generates the soft background track (needs numpy)
npx remotion studio src/index.ts    # preview
npx remotion render src/index.ts JomLuahPromo out/jomluah_promo.mp4 --crf=18
```

Storyline: hook (student pressures) → problem → meet JomLuah → Companion AI → Journal → Mood analysis → Idea board and Memories → privacy and safety → call to action.
