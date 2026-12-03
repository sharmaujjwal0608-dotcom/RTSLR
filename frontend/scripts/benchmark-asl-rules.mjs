import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("../", import.meta.url));
const server = await createServer({ root, configFile: false, logLevel: "error",
  server: { host: "127.0.0.1", port: 0 }, optimizeDeps: { noDiscovery: true } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.RTSLR_BROWSER || undefined });
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0] + "src/types/recognition.ts");
  const timing = await page.evaluate(async () => {
    const { LegacyAslModel } = await import("/src/features/recognition/models/legacyAsl.ts");
    const { makeFeatures, flatHand, schematicHand } = await import("/src/features/recognition/__tests__/testUtils.ts");
    const model = new LegacyAslModel();
    const poses = [
      schematicHand(["up", "up", "up", "up"], "tucked"),
      schematicHand(["up", "curled", "curled", "curled"], "out"),
      schematicHand(["curled", "curled", "curled", "curled"], "side"),
    ].map((pose) => makeFeatures(1, { hands: [flatHand(0, pose)] }));
    let index = 0;
    function batch() {
      for (let i = 0; i < 100; i++) {
        const features = poses[index % poses.length];
        features.timestamp = (++index) * 33;
        model.predict(features);
      }
    }
    for (let warmup = 0; warmup < 10; warmup++) batch();
    const samples = [];
    for (let sample = 0; sample < 100; sample++) {
      const start = performance.now();
      batch();
      samples.push((performance.now() - start) / 100);
    }
    samples.sort((a, b) => a - b);
    return { measuredPredictions: 10000, batchSize: 100,
      medianBatchMeanMs: samples[49], p95BatchMeanMs: samples[94] };
  });
  console.log(JSON.stringify({ browserVersion: browser.version(), ...timing }, null, 2));
} finally {
  await browser?.close();
  await server.close();
}
