// Captures a full-page screenshot of every route at desktop and phone width, plus basic page facts
// (HTTP status, h1 count, horizontal overflow, page height, small targets, console errors) in baseline.json.
// Needs a running server and Microsoft Edge. Run from frontend/:
//   node scripts/capture-pages.mjs http://localhost:3002 ../reports/frontend-transformation/before
// Reveal animations are forced to their end state so sections below the fold are not blank.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const require = createRequire(join(process.cwd(), "x.js"));
const { chromium } = require("playwright-core");
const [base, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const routes = [["home", "/"], ["product", "/product"], ["use-cases", "/use-cases"], ["studio", "/studio"], ["call", "/call"], ["learn", "/learn"], ["learn-alphabet", "/learn/alphabet"], ["learn-everyday", "/learn/everyday"], ["learn-practice", "/learn/practice"], ["learn-progress", "/learn/progress"], ["learn-sign", null], ["research", "/research"], ["about", "/about"], ["credits", "/credits"], ["design-system", "/design-system"], ["not-found", "/this-page-does-not-exist"]];
const views = [
  ["desktop", { viewport: { width: 1440, height: 900 }, colorScheme: "light" }, null],
  ["mobile", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: "light" }, null],
  ["desktop-dark", { viewport: { width: 1440, height: 900 }, colorScheme: "dark" }, ["home", "studio", "learn", "research"]],
];
const browser = await chromium.launch({ channel: "msedge", headless: true });
const log = [];
let signPath = null;
for (const [vname, vopts, only] of views) {
  const ctx = await browser.newContext({ ...vopts, deviceScaleFactor: 1, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  for (const [name, path0] of routes) {
    if (only && !only.includes(name)) continue;
    const path = path0 ?? signPath;
    if (!path) { log.push({ name, view: vname, error: "no sign link found" }); continue; }
    const errors = [];
    const onErr = (e) => errors.push(String(e.message ?? e).slice(0, 200));
    const onCon = (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); };
    page.on("pageerror", onErr); page.on("console", onCon);
    let status = null;
    try {
      const res = await page.goto(base + path, { waitUntil: "load", timeout: 120000 });
      status = res?.status() ?? null;
      await page.waitForTimeout(2500);
      await page.addStyleTag({ content: "[data-reveal]{opacity:1!important;transform:none!important}" });
      if (name === "learn-alphabet" && !signPath) signPath = await page.evaluate(() => document.querySelector('a[href^="/learn/sign/"]')?.getAttribute("href") ?? null);
      const info = await page.evaluate(() => ({
        title: document.title, h1: document.querySelectorAll("h1").length,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        height: document.documentElement.scrollHeight,
        buttons: document.querySelectorAll("button").length, links: document.querySelectorAll("a[href]").length,
        theme: document.documentElement.dataset.theme ?? null,
        smallTargets: [...document.querySelectorAll("button, a[href], input, select")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 40 || r.width < 40); }).length,
      }));
      await page.screenshot({ path: join(out, `${name}-${vname}.jpg`), type: "jpeg", quality: 68, fullPage: true });
      log.push({ name, view: vname, path, status, ...info, errors: [...new Set(errors)].slice(0, 6) });
    } catch (e) { log.push({ name, view: vname, path, status, error: String(e).slice(0, 300) }); }
    page.off("pageerror", onErr); page.off("console", onCon);
    console.log(vname, name, status);
  }
  await ctx.close();
}
await browser.close();
writeFileSync(join(out, "baseline.json"), JSON.stringify(log, null, 1));
console.log("DONE", log.length);
