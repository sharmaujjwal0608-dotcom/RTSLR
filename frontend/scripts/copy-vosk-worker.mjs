// Writes the Vosk speech-recognition worker to public/stt/vosk-worker.js so it
// is served same-origin as its own file.
//
// Why not just import "vosk-browser"? The package starts its worker from a
// blob: URL, and that worker generates code at run time (Emscripten embind),
// which needs 'unsafe-eval'. A blob worker inherits the page's
// Content-Security-Policy, and the page does not allow 'unsafe-eval'. A worker
// loaded from its own URL gets the policy sent with that file instead, so
// next.config.ts can allow 'unsafe-eval' for this one worker only. The worker
// has no access to the page, the camera or the microphone: it receives audio
// samples and returns text.
//
// The worker code is taken unchanged from the installed package.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "node_modules", "vosk-browser", "dist", "vosk.js");
const toDir = join(root, "public", "stt");
const to = join(toDir, "vosk-worker.js");

let bundle;
try {
  bundle = readFileSync(from, "utf8");
} catch {
  console.warn("vosk-browser is not installed: speech-to-text worker not copied.");
  process.exit(0);
}

// The worker is embedded as one long base64 string literal.
const match = bundle.match(/createBase64WorkerFactory\('([A-Za-z0-9+/=]+)'/);
if (!match) {
  console.error("Could not find the embedded worker in vosk-browser. Has the package version changed?");
  process.exit(1);
}

const source = Buffer.from(match[1], "base64").toString("utf8");
if (!source.startsWith("/* rollup-plugin-web-worker-loader */") || !source.includes("new RecognizerWorker()")) {
  console.error("The embedded vosk-browser worker does not look as expected. Not writing it.");
  process.exit(1);
}

mkdirSync(toDir, { recursive: true });
writeFileSync(to, source);
console.log(`Vosk worker copied to public/stt/vosk-worker.js (${(source.length / 1e6).toFixed(1)} MB)`);
