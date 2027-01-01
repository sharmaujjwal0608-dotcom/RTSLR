# RTSLR

RTSLR reads Indian Sign Language (ISL) from a camera and writes it as text, in the browser. The Studio opens with an experimental model for 26 letters and 139 words. An earlier model with 52 words (Stage A), simple rules for American Sign Language (ASL) letters, and signs you record yourself can be chosen too. Nothing is validated, so expect mistakes. The simulator shows ASL sample hands and is a demo only.

The datasets, their licences and the code used are listed on the Credits page (`/credits`). [ISL training](training/README.md) describes the earlier letters-only model, which the Studio no longer uses.

## Development

Use Node.js 20.9 or newer and Python 3.12 or newer.

```powershell
cd frontend
npm ci
npm run dev
```

Open http://localhost:3000. Camera access requires localhost or HTTPS. Recognition runs in the browser. The camera starts after an explicit user action.

## Verification

```powershell
cd frontend
npm test
npx next typegen
npm run typecheck
npm run lint
npm run build
```

For backend setup, configuration and tests see backend/README.md. Research and evaluation instructions appear in machine-learning/README.md. Production checks, measured results and remaining limitations appear in docs/RELEASE_REPORT.md. Original source identity and discovery evidence appear in docs/PROJECT_AUDIT.md.

## Rollout

Build the frontend with the bundled assets, validate Studio and health endpoints on staging, then review the deployment report before production promotion. Keep the original archive and previous production release for rollback. Recognition accuracy requires separate camera-domain and signer-independent evaluation.
