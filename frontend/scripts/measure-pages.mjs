// Measures every page of a running site: bytes sent by the server, LCP, CLS, long tasks and console errors.
// It starts no server and builds nothing. Build and start the site first, then run from frontend/:
//   npm run build && npx next start -p 3002
//   node scripts/measure-pages.mjs http://localhost:3002
// Options:
//   --mobile          390 x 844 touch screen (default: 1440 x 900)
//   --cpu=4           slow the processor down 4 times (default: 1, no slowing)
//   --settle=1500     milliseconds to wait after the load event (default: 1500)
//   --only=/,/learn   measure only these paths
//   --json=file.json  also write every number, with the list of script files of each page
// Needs Microsoft Edge and the playwright-core package that is already in node_modules.
//
// What the columns mean:
//   JS KB, all KB  bytes that came over the network (compressed, as sent), read from the browser's own
//                  network log. Each page is opened in a new browser profile, so nothing comes from a cache.
//                  Files that Next.js fetches ahead for links in view are included: a visitor pays for them too.
//   top JS KB      the largest single script file. A page without a camera should have no file near 270 KB here
//                  (that was the letter model inside the shared file at CP-00).
//   LCP ms         largest contentful paint. CLS: layout shift score. Both are the browser's own entries.
//   long ms (n)    added length of all main-thread tasks over 50 ms, and how many there were.
//   errors         console errors, uncaught exceptions and requests that failed.
// Numbers from one run on a busy PC move by 10 to 20 percent. Compare runs made the same way, and run twice.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const base = args.find((a) => /^https?:\/\//.test(a))?.replace(/\/+$/, "");
const option = (name, fallback) => {
  const hit = args.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  return hit === undefined ? fallback : hit.includes("=") ? hit.slice(hit.indexOf("=") + 1) : true;
};
if (!base) {
  console.error("Usage: node scripts/measure-pages.mjs <base URL> [--mobile] [--cpu=4] [--settle=1500] [--only=/,/learn] [--json=file]");
  process.exit(2);
}
const mobile = option("mobile", false) === true;
const cpu = Number(option("cpu", 1)) || 1;
const settle = Number(option("settle", 1500)) || 1500;
const only = typeof option("only", null) === "string" ? option("only", "").split(",") : null;
const jsonFile = option("json", null);

/** [path, expected HTTP status]. Keep in step with src/app. */
const ROUTES = [
  ["/", 200], ["/product", 200], ["/use-cases", 200], ["/studio", 200], ["/call", 200],
  ["/learn", 200], ["/learn/alphabet", 200], ["/learn/everyday", 200], ["/learn/practice", 200], ["/learn/progress", 200],
  ["/learn/sign/isl-alphabet-a", 200], ["/research", 200], ["/about", 200], ["/credits", 200], ["/design-system", 200],
  ["/this-page-does-not-exist", 404],
].filter(([path]) => !only || only.includes(path));

/** Runs in the page before any of its scripts: collects the browser's own performance entries. */
function collect() {
  const m = { lcp: null, cls: 0, longMs: 0, longCount: 0 };
  window.__measure = m;
  const watch = (type, each) => {
    try {
      new PerformanceObserver((list) => list.getEntries().forEach(each)).observe({ type, buffered: true });
    } catch {
      /* this entry type is not supported */
    }
  };
  watch("largest-contentful-paint", (e) => { m.lcp = e.startTime; });
  watch("layout-shift", (e) => { if (!e.hadRecentInput) m.cls += e.value; });
  watch("longtask", (e) => { m.longMs += e.duration; m.longCount += 1; });
}

let chromium;
try {
  ({ chromium } = require("playwright-core"));
} catch {
  console.error("playwright-core is not in node_modules. Run npm install in frontend/ first.");
  process.exit(2);
}

// Fail early, and plainly, when nothing is listening.
try {
  await fetch(base + "/", { signal: AbortSignal.timeout(10000) });
} catch (error) {
  console.error(`No answer from ${base} (${error.cause?.code ?? error.message}). Start the built site first; this script starts nothing.`);
  process.exit(1);
}

const started = Date.now();
const browser = await chromium.launch({ channel: "msedge", headless: true });
const results = [];

for (const [path, expected] of ROUTES) {
  // A new profile for each page: an empty cache, no stored settings.
  const context = await browser.newContext(
    mobile
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
      : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  );
  const page = await context.newPage();
  await page.addInitScript(collect);

  const requests = new Map();
  const errors = [];
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  cdp.on("Network.responseReceived", ({ requestId, type, response }) => {
    if (/^(data|blob):/.test(response.url)) return;
    requests.set(requestId, { url: response.url, type, status: response.status, bytes: 0 });
  });
  cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => {
    const request = requests.get(requestId);
    if (request) request.bytes = encodedDataLength;
  });
  page.on("pageerror", (error) => errors.push(`exception: ${String(error.message ?? error).slice(0, 200)}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text().slice(0, 200));
  });
  page.on("requestfailed", (request) => {
    const reason = request.failure()?.errorText ?? "";
    // A fetch that the page itself gave up (a link no longer in view) is not a fault.
    if (!/ERR_ABORTED/.test(reason)) errors.push(`request failed: ${request.url().replace(base, "")} ${reason}`);
  });

  const row = { path, status: null, expected };
  try {
    const response = await page.goto(base + path, { waitUntil: "load", timeout: 20000 });
    row.status = response?.status() ?? null;
    await page.waitForTimeout(settle);
    const m = await page.evaluate(() => window.__measure);
    const all = [...requests.values()];
    const scripts = all.filter((r) => r.type === "Script").sort((a, b) => b.bytes - a.bytes);
    const sum = (list) => list.reduce((total, r) => total + r.bytes, 0);
    Object.assign(row, {
      jsBytes: sum(scripts),
      totalBytes: sum(all),
      requests: all.length,
      topScriptBytes: scripts[0]?.bytes ?? 0,
      lcpMs: m.lcp === null ? null : Math.round(m.lcp),
      cls: Math.round(m.cls * 1000) / 1000,
      longTaskMs: Math.round(m.longMs),
      longTasks: m.longCount,
      scripts: scripts.map((r) => ({ file: r.url.replace(base, ""), bytes: r.bytes })),
    });
  } catch (error) {
    errors.push(`not measured: ${String(error.message ?? error).split("\n")[0].slice(0, 200)}`);
  }
  // The browser reports the 404 of the page itself as a console error; on the "not found" page that is the test.
  row.errors = [...new Set(errors)].filter((text) => !(expected === 404 && /status of 404/.test(text)));
  if (row.status !== null && row.status !== expected) row.errors.unshift(`HTTP ${row.status}, expected ${expected}`);
  results.push(row);
  await context.close();
}
await browser.close();

const kb = (bytes) => (bytes === undefined ? "-" : (bytes / 1024).toFixed(1));
const table = [
  ["page", "JS KB", "all KB", "top JS KB", "LCP ms", "CLS", "long ms (n)", "errors"],
  ...results.map((r) => [
    r.path,
    kb(r.jsBytes),
    kb(r.totalBytes),
    kb(r.topScriptBytes),
    r.lcpMs ?? "-",
    r.cls ?? "-",
    r.longTaskMs === undefined ? "-" : `${r.longTaskMs} (${r.longTasks})`,
    r.errors.length,
  ]),
];
const widths = table[0].map((_, column) => Math.max(...table.map((line) => String(line[column]).length)));
console.log(`${base}  ${mobile ? "phone 390x844" : "desktop 1440x900"}  cpu x${cpu}  settle ${settle} ms`);
for (const line of table) {
  console.log(line.map((cell, column) => (column === 0 ? String(cell).padEnd(widths[column]) : String(cell).padStart(widths[column]))).join("  "));
}
for (const r of results) {
  for (const text of r.errors) console.log(`  ${r.path}: ${text}`);
}
const seconds = ((Date.now() - started) / 1000).toFixed(1);
const withErrors = results.filter((r) => r.errors.length).length;
console.log(`${results.length} pages in ${seconds} s, ${withErrors} with errors.`);
if (typeof jsonFile === "string") {
  writeFileSync(jsonFile, JSON.stringify({ base, mobile, cpu, settle, measuredAt: new Date().toISOString(), results }, null, 1));
  console.log(`Written: ${jsonFile}`);
}
process.exit(withErrors ? 1 : 0);
