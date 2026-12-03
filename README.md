# RTSLR

Studio defaults to the experimental Indian Sign Language alphabet model. It uses coordinated landmarks for its two-hand poses and a separate classifier for the supported one-hand poses. The earlier ASL prototype and user-trained templates remain available as separate options.

See [ISL training](training/README.md) for reproducibility and evaluation limits.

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
