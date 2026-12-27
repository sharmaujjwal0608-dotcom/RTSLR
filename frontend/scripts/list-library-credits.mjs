// Writes the list of code libraries for the Credits page.
//
//   node scripts/list-library-credits.mjs           write
//   node scripts/list-library-credits.mjs --check   exit 1 if the list is stale
//
// Source: package.json, and for each library its own package.json and licence
// file in node_modules. Nothing is looked up online.
// Output: src/content/credits/libraries.json (generated; do not edit).
//
// A library is listed when the site's source imports it, or when a script
// copies it into the site (ALSO_SHIPPED). Any other dependency is not part of
// the site and goes under "notUsed". A value that is in no local file is
// written as null, and the page says "not confirmed".
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "src", "content", "credits", "libraries.json");
const check = process.argv.includes("--check");

/** Served with the site although no source file imports them. */
const ALSO_SHIPPED = {
  // Its generated styles are the site's CSS.
  tailwindcss: "build",
  // scripts/copy-vosk-worker.mjs copies its worker, unchanged, to public/stt.
  "vosk-browser": "copied",
};

/** Where package.json names no person or company. The reason is given for each. */
const AUTHORS = {
  // package.json gives only the address mediapipe@google.com.
  "@mediapipe/tasks-vision": "Google (MediaPipe)",
};

const read = (path) => readFileSync(path, "utf8");
const json = (path) => JSON.parse(read(path));

function sourceFiles(dir, found = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) sourceFiles(path, found);
    else if (/\.(ts|tsx|css)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) found.push(path);
  }
  return found;
}

const source = sourceFiles(join(root, "src")).map(read).join("\n");
const escaped = (name) => name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const isImported = (name) => new RegExp(`(from|import|import\\()\\s*["']${escaped(name)}(/[^"']*)?["']`).test(source);

function author(name, pkg, dir) {
  if (AUTHORS[name]) return AUTHORS[name];
  const raw = typeof pkg.author === "string" ? pkg.author : pkg.author?.name;
  const person = raw?.replace(/<[^>]*>|\([^)]*\)/g, "").trim();
  if (person && !person.includes("@")) return person;
  // No author field: the copyright line of the licence file names the holder.
  const licenceFile = readdirSync(dir).find((file) => /^licen[cs]e/i.test(file));
  const line = licenceFile && read(join(dir, licenceFile)).match(/^\s*Copyright (?:\(c\) )?(?:\d{4}(?:-\d{4}|-present)?,? )?(.+)$/im);
  return line ? line[1].replace(/[.\s]+$/, "") : null;
}

function link(pkg) {
  const repository = typeof pkg.repository === "string" ? pkg.repository : pkg.repository?.url;
  const raw = pkg.homepage ?? repository;
  if (!raw) return null;
  if (/^[\w.-]+\/[\w.-]+$/.test(raw)) return `https://github.com/${raw}`;
  return raw.replace(/^git\+/, "").replace(/^git:\/\//, "https://").replace(/^http:\/\//, "https://").replace(/\.git$/, "").replace(/#readme$/, "");
}

const { dependencies = {}, devDependencies = {} } = json(join(root, "package.json"));
const libraries = [];
const notUsed = [];

for (const name of [...new Set([...Object.keys(dependencies), ...Object.keys(ALSO_SHIPPED)])].sort()) {
  if (!(name in dependencies) && !(name in devDependencies)) continue;
  if (!(name in ALSO_SHIPPED) && !isImported(name)) {
    notUsed.push(name);
    continue;
  }
  const dir = join(root, "node_modules", name);
  if (!existsSync(dir)) {
    console.error(`library credits: ${name} is not installed; run npm install first`);
    process.exit(1);
  }
  const pkg = json(join(dir, "package.json"));
  libraries.push({
    name,
    version: pkg.version,
    licence: typeof pkg.license === "string" ? pkg.license : null,
    author: author(name, pkg, dir),
    url: link(pkg),
  });
}

const text = `${JSON.stringify({ generatedBy: "scripts/list-library-credits.mjs; do not edit", libraries, notUsed }, null, 2)}\n`;

if (check) {
  const current = existsSync(out) ? read(out).replace(/\r\n/g, "\n") : "";
  if (current !== text) {
    console.error("library credits: src/content/credits/libraries.json is stale; run node scripts/list-library-credits.mjs");
    process.exit(1);
  }
  console.log("library credits: up to date");
} else {
  writeFileSync(out, text);
  console.log(`library credits: ${libraries.length} listed, ${notUsed.length} not used by the site`);
}
