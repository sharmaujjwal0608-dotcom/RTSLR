# Call

A call between a person who signs and a person who speaks. Signs become text (and can be read aloud) for the hearing
person; speech becomes text for the deaf person. Page: `/call`. Screens: `src/components/call/` (`CallSetup` before
the call, `CallRoom` in it).

**Experimental.** It reads the 26 ISL letters and 139 word signs with the model the Studio opens with (not validated),
turns English speech into text with a small offline model, and carries text only, through a relay on the RTSLR server
(no audio or video).

## The pipeline

```
SIGNER → SPEAKER
camera → hand landmarks → features → sign model → hold-to-confirm → caption → transport → read aloud
 ready      ready          ready    EXPERIMENTAL      ready         ready    SKELETON     ready

SPEAKER → SIGNER
microphone → speech-to-text → caption → transport → on-screen caption
   ready      ready (English)   ready    SKELETON        ready
```

The same list lives in `pipeline.ts` (`CALL_PIPELINE`) and is drawn on the page.

## Rooms and who can read them

- The page creates the room code (`roomCode.ts`): 14 characters, about 69 bits, so it cannot be guessed. People never
  make one up, and the server refuses anything that is not such a code.
- The invite link is `/call#room=<code>`. The part after `#` is never sent to a server, so the code stays out of
  access logs. After joining, the code does appear in the path of the `/api/call/{room}` requests.
- Everyone who has the link or code can read the conversation. The screen says how many are connected and warns when
  there are more than two.
- Only connected clients can send. The role of a client is fixed by its first message and stamped on its captions by
  the server, together with a sender tag made from the client id (the id itself is a secret and is never passed on).
  A caption can be replaced only by the same sender, and "You" on the screen means "no sender tag", so two people
  with the same role still read correctly. Messages are limited in size and rate. Requests from other sites are
  refused (`Origin`, and `Sec-Fetch-Site` when the browser sends it).
- The source label of a caption ("signed", "spoken", "typed") is a claim by the sender's page. The server cannot check
  it: a changed client could label typed text as signed.
- Hidden characters that change how a line reads (direction overrides, zero-width fillers) are removed from every
  caption, on sending and on receiving. The joiner and non-joiner stay inside Devanagari words, where they are needed.
- The server passes text on from memory and stores nothing. Whoever runs the server can read the text as it passes:
  this is not end-to-end encrypted. The address of each request holds the room code, and the listening request also
  the client id, so a host's access log may keep both. `next dev` is told not to print these requests
  (`logging.incomingRequests` in `next.config.ts`); a proxy in front of the server needs its own setting.
- A message sent while nobody else is connected is kept on the sender's screen as "waiting for the other person" and
  sent again when someone says hello (also after their connection dropped). Every message that has reached nobody is
  sent again, however many; of those that had arrived, the last 20 (for a person who joins later). Ids and version
  numbers keep it from showing twice or going backwards.
- Messages leave one at a time with a short pause (`SEND_PACE_MS`), under the server's limit. Of a growing message
  only the newest version waits. A message the server refuses as "too many" is sent again after a second.
- A message the network did not take, or that the server answered with 403 (it does not know our connection any
  more) or a 5xx error, is marked "Not sent" at once, together with everything still waiting, and tried again by
  itself every second (`postLost`, `cutOff`; up to `MAX_NETWORK_TRIES` times). The mark goes when the server takes
  the message. This covers a short loss of the network that the browser has not noticed yet.
- A message written while the page is connecting or reconnecting is marked "Not sent yet" and goes out by itself.
- For as long as a person stays with one room they keep one client id, so the server stamps the same sender tag:
  after **Try again**, and when they go to another page and come back. Next.js keeps the Call page mounted and hidden
  then (`cacheComponents`); the connection is closed while hidden, so the other side sees them gone, and the same
  room is joined again on return. Leaving the call ends this.
- Text signed or spoken while the room is full, closed or unreachable is shown as not sent, and goes out after
  **Try again**. A cleared conversation stays cleared: the other side's resend does not bring its lines back.
- The server ends a listening connection after 30 minutes (the page connects again by itself), drops one that is
  never read or stops reading, and closes a room after 8 hours. A closed room is told apart from a full one.
- There are no accounts and no limit per address. The limits are written at the top of `relayHub.ts`.

## What works today

- Two people open the page from the same RTSLR server, one sends the invite link to the other, and both exchange text.
- Either person can type a message or tap a quick phrase. Those lines are labelled "typed".
- The signer can start the camera and sign letters or words. They go straight into the conversation on both screens,
  labelled "signed". Signs that follow each other grow one message; a pause of 5 s starts a new word and 12 s a new
  message (`nextSigning`). Letters the hands passed through on the way to a word are taken back
  (`features/recognition/strayLetters.ts`, shared with the Studio).
- A dropped connection is retried by itself; messages wait and are sent when it is back. A message that could not be
  sent is marked and can be sent again. A full, closed or unreachable room has its own message and next step.
- The speaker can press **Start microphone** and talk. Speech is turned into
  English text on the device and goes straight into the conversation on both
  screens, labelled "spoken". A sentence grows while it is being said.
- The speaker can have incoming captions read aloud with the existing speech
  layer (`features/language`). If the only voice belongs to a company's server, the page asks first.

## What is a placeholder

| Part | Today | To make it real |
|---|---|---|
| Sign model | The model the Studio opens with (experimental): 26 letters and 139 words, shoulders must be in view. Not validated. | Validate a model with a written method on people it never saw. Longer conversation needs more words and whole sentences. |
| Transport | `createRelayTransport`: server-sent events plus POST to `/api/call/{room}`, relayed from the memory of one server process. Works with `next dev` and a single `next start`; not on serverless or several instances. No accounts: anyone with the invite can join. `createLoopbackTransport` (two tabs, one browser) is kept for tests. | Implement `CallTransport` over a WebRTC data channel in `createWebRtcTransport`; move signalling to the backend; add a TURN server and room tokens. |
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

- Only text is sent, through the RTSLR server. No frames, landmarks or audio. The relay code stores and logs nothing; see above for what the operator and a host's access log can still see.
- Speech is recognised on the device. There is no cloud fallback.
- Every caption carries its `source` (`sign`, `speech`, `typed`) and the screen shows it.
- Everything received from the other side is validated by `parseCallMessage`; unknown shapes are dropped.
- Captions are held in memory only. Nothing is written to storage.

## API

```ts
const call = useCallSession({ role, onRemoteCaption });
call.join(createRoomCode());       // false when it is not a room code or the transport cannot start
call.send("Hello", "typed");       // adds locally and sends; returns the caption id or null
call.captions; call.unsent; call.waiting; call.peerPresent; call.people; call.status; call.room;
call.leave();
```

Tests: `npx vitest run src/features/call src/components/call src/app/api`.
