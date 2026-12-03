# RTSLR deployment verification

On 22 November 2026 all seven primary destinations on the [existing Render frontend](https://rtslr-do1l.onrender.com/) served HTML. These read-only observations concern the running version. Production remains on its existing release. The responses identify Next.js assets and match the archived route layout. The deployed Git revision remains unknown.

## Public HTTP checks

Each row records one HTTPS GET with curl. The six secondary routes were requested concurrently after the first homepage response. Sizes reflect curl's default request without compressed transfer negotiation. Times include connection setup and transfer.

| Path | HTTP | Bytes | Elapsed, seconds |
| --- | ---: | ---: | ---: |
| / | 200 | 75,397 | 38.355 |
| /studio | 200 | 31,639 | 0.487 |
| /product | 200 | 89,537 | 0.312 |
| /use-cases | 200 | 56,236 | 0.584 |
| /learn | 200 | 325,539 | 0.554 |
| /research | 200 | 338,126 | 0.575 |
| /about | 200 | 42,697 | 0.524 |
| / (repeat) | 200 | 75,397 | 0.673 |
| /mediapipe/wasm/vision_wasm_internal.wasm | 200 | 14,665,716 | 5.193 |

The first homepage request was substantially slower. Server-side timing, instance events and cache histories would be needed to attribute the difference. Studio returned a client-loading shell. The production Edge hydration check stopped at browser launch with a Windows startup error, before navigation. Camera, classifier output and post-hydration privacy behaviour remain unverified on production.

## Assets and API

- The homepage advertises legacy ASL fingerspelling, user-trained experimental ISL and a simulator. Both configured validated-ISL JSON paths returned HTTP 404, consistent with the published limitations.
- The live favicon and the archive's app favicon have matching SHA-256 digests, c28fdd2a4f31e2dc64f653962286da5c82a4cdfc518b242d32812c624e9a19a4. No missing runtime public image was identified. The homepage hand is procedural. The example hand GLB appears in implementation notes. Learning media placeholders require verified demonstrations.
- The WASM response used application/wasm and matched the installed runtime in length. The source loads the hand landmark detector from a versioned Google-hosted URL by default. The detector serves a distinct purpose from the optional ISL classifiers.
- The homepage permission policy permits same-origin camera use and disables the microphone. The production connection policy includes the versioned hand-landmarker directory. A GET to /api/v1/health on the frontend origin returned HTTP 404. The backend implements this route separately. Its production URL and service health remain unverified.
- The archive contains a backend Dockerfile. The connected Render account had no selected workspace during inspection. The private build settings, logs, deployment revision and rollback target have not been checked.

## Candidate rollout

1. Stage a separate frontend web service from the candidate. From the repository root build with `cd frontend && npm ci && npm run build` and start with `cd frontend && npm run start -- --hostname 0.0.0.0 --port "$PORT"`. The install hook copies WASM and the prebuild hook synchronises research data.
2. When connecting an API, set NEXT_PUBLIC_API_BASE_URL before building. Scope backend CORS to that frontend origin. If using SQLite for persistent feedback, provision the database volume and verify the runtime user can write it. The backend Dockerfile uses the repo root as its build context and listens on port 8000.
3. Verify all seven routes, WASM delivery, a complete Studio start/stop cycle, permission denial, simulator labelling, keyboard transcript editing and camera release on a physical device. For an enabled API check its own /api/v1/health for service and database status. Record the deployed revision, observed response and device.
4. Before promotion record the current production revision and settings. Promote only after staging acceptance. If the candidate fails the same checks in production, restore the recorded prior version and repeat the checks.
