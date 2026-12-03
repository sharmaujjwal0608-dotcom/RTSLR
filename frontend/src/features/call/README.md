# Accessible Call (skeleton)

A call between a person who signs and a person who speaks. Signs become text
(and speech) for the hearing person; speech becomes on-screen captions for the
deaf person. Page: `/call`. Screen: `src/components/call/CallClient.tsx`.

**This is a skeleton.** It fixes the structure so the real parts can be plugged
in. It reads ISL alphabet letters only (the same bundled experimental model the
Studio uses: not validated with real signers), turns English speech into text with a
small offline model, and carries text only through a small relay on the RTSLR
server (no audio or video).

## The pipeline

```
SIGNER → SPEAKER
camera → hand landmarks → features → sign model → hold-to-confirm → caption → transport → read aloud
 ready      ready          ready    ISL STAND-IN      ready         ready    SKELETON     ready

SPEAKER → SIGNER
microphone → speech-to-text → caption → transport → on-screen caption
   ready      ready (English)   ready    SKELETON        ready
```

The same list lives in `pipeline.ts` (`CALL_PIPELINE`) and is drawn on the page.

## What works today

- Two browser windows that opened the page from the same RTSLR server join the
  same room code and exchange captions. They can be different browsers. The
  text goes through `/api/call/{room}` (`relayHub.ts`), which stores nothing.
- Either person can type a message or tap a quick phrase. Those lines are
  labelled "typed".
- The signer can start the camera and fingerspell. Each letter held steady goes
  straight into the conversation on both screens, labelled "signed". Letters
  that follow each other grow one message; a pause of 5 s starts a new word and
  12 s a new message (`nextSigning`). Outside a call the letters still show on
  the signer's own screen.
- The speaker can press **Start listening** and talk. Speech is turned into
  English text on the device and goes straight into the conversation on both
  screens, labelled "spoken". A sentence grows while it is being said.
- The speaker can have incoming captions read aloud with the existing speech
  layer (`features/language`).

## What is a placeholder

| Part | Today | To make it real |
|---|---|---|
| Sign model | Same rule as the Studio (`resolveDefaultModel`): the validated ISL model when one is published, otherwise the bundled experimental ISL alphabet model (`models/bundledIsl.ts`). No validated model exists, so the call runs on **experimental ISL letters only** today. | Train and evaluate a validated ISL model with `machine-learning/`, publish it to `public/models/isl/`. The call switches to it with no code change. Conversation needs word-level (dynamic) signs: see `training/train_sequence.py`, which has not been run. |
| Transport | `createRelayTransport`: server-sent events plus POST to `/api/call/{room}`, relayed from the memory of one server process. Works with `next dev` and a single `next start`; not on serverless or several instances. No accounts: anyone with the room code can join. `createLoopbackTransport` (two tabs, one browser) is kept for tests. | Implement `CallTransport` over a WebRTC data channel in `createWebRtcTransport`; move signalling to the backend; add a TURN server and room tokens. |
| Speech-to-text | Offline, English only: Vosk small model in a WebAssembly worker (`speechToText.ts`, `stt/`). Not evaluated by this project. | Hindi: add the Hindi Vosk model to `scripts/fetch_stt_model.py` and to `STT_MODELS`, then offer the language on the page. A larger model or another engine can replace `stt/voskClient.ts` behind the same controller. |
| Audio / video of the call | None. Only text is exchanged. | Add media tracks to the WebRTC connection. |

## Speech-to-text set-up

```
npm install            # also copies the recognition worker to public/stt/vosk-worker.js
npm run stt:model      # downloads the 41 MB English model to public/models/stt/ (needs Python)
```

Neither file is committed to git. Without the model the page says so and
typing still works.

How it runs: `stt/microphone.ts` opens the microphone (only after a click) and
an audio worklet (`public/stt/pcm-worklet.js`) hands samples to the Vosk worker,
which returns partial and final text. Audio never leaves the browser. The model
is downloaded from this site once and cached by the worker in IndexedDB
(database `/vosk`); "Delete all my local data" does not remove that cache yet
(it holds the public model, no user data).

Two site settings were changed for this (`next.config.ts`):

- `Permissions-Policy` now has `microphone=(self)` instead of `microphone=()`.
- `/stt/vosk-worker.js` is served with its own Content-Security-Policy that
  allows `'unsafe-eval'`. The Vosk worker generates code at run time and cannot
  run without it. The pages keep their strict policy; only this worker, which
  cannot touch the page, the camera or the microphone, gets the exception.
  This relies on browsers applying a worker file's own policy to it, which was
  checked in a Chromium browser on a production build. In a browser that
  applies the page's policy instead, the model fails to load and the page says
  so.

The microphone stops when you press Stop, leave the page, or hide the tab.

## Rules this folder keeps

- Only text is sent, through the RTSLR server. No frames, landmarks or audio. The server keeps and logs nothing.
- Speech is recognised on the device. There is no cloud fallback.
- Every caption carries its `source` (`sign`, `speech`, `typed`) and the screen shows it.
- Everything received from the other side is validated by `parseCallMessage`; unknown shapes are dropped.
- Captions are held in memory only. Nothing is written to storage.

## API

```ts
const call = useCallSession({ role, onRemoteCaption });
call.join("room-code");            // false when the code is empty or the transport cannot start
call.send("Hello", "typed");       // adds locally and sends; returns the caption id or null
call.captions; call.peerPresent; call.status; call.room;
call.leave();
```

Tests: `npx vitest run src/features/call`.
