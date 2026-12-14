# JomLuah promo: how Companion AI memory works (90 s)

1920x1080, 30 fps, about 1:30. Built with [HyperFrames](https://hyperframes.heygen.com) (HTML + GSAP rendered to video) and a Three.js memory model, in the same theme as the 60 s promo (#563bfa, indigo gradient, Plus Jakarta Sans, JomLuah avatar and doodles).

Storyline: hook (student pressures) → meet JomLuah → journal, mood, ideas → "how does JomLuah remember?" → four memory layers → safety gate → your controls → privacy → call to action.

The four layers, as the code does them:

| Layer | In the video | Code |
| --- | --- | --- |
| 1. This chat | Older messages fold into a short summary, encrypted in the browser before it is saved | `app/api/chat/route.ts` (summary), `app/chat/page.tsx` + `app/lib/chatEncryption.ts` (AES-GCM) |
| 2. Recent chats | Browser sends a recap of up to 3 other chats from the last 14 days (8 messages each), used for one reply, never stored | `app/lib/recentChatContext.ts` |
| 3. Saved memories | Saved only when the student asks or says yes; passwords, PINs and bank details refused | `save_memory` in `app/api/chat/route.ts`, `app/lib/aiPolicy.ts` |
| 4. Recall by meaning | Searches memories and journal with embeddings plus keywords, cites `[Journal: title \| date]` | `app/lib/aiRetrieval.ts`, `app/lib/journalRetrieval.ts`, `app/lib/recallAgent.ts` |
| Safety | Memory, journal and recent chats are only used when the safety level is `none` | `shouldRetrieveForSafety` in `app/lib/chatSafety.ts` |
| Controls | "Use saved memory" switch, delete in Saved memories, "forget that" in chat | `app/components/PersonalizationModal.tsx`, `app/api/memories/route.ts` |

## Rebuild

```bash
pip install kokoro-onnx soundfile numpy
python3 scripts/tts.py            # voiceover -> assets/audio, scripts/durations.json (needs the Kokoro model files, see the script)
python3 scripts/build.py          # times every scene to the voice -> index.html, timings.json
python3 scripts/music.py music.wav 90   # original ambient bed
npx hyperframes@0.10.43 preview   # edit in the browser
npx hyperframes@0.10.43 render -o silent.mp4 -q delivery
python3 scripts/mix.py silent.mp4 music.wav JomLuah_Promo_Memory_90s.mp4   # ffmpeg: voice + ducked music, -14 LUFS
```

Edit `scripts/index.template.html` and `scripts/script.json`, not `index.html` (generated).
Captions are timed per phrase from each voice line's length. Whisper word timing was not used because the build machine could not download Whisper model weights.
