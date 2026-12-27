// Lists every Hindi string that is new or changed since the last commit, for a native reader.
//
//   node scripts/list-hindi-review.mjs                 write docs/frontend-transformation/HINDI_REVIEW.md
//   node scripts/list-hindi-review.mjs --all <file>    write every English and Hindi pair to <file> instead
//
// It reads every .ts and .tsx file under src (tests excluded) with the TypeScript parser and takes each object that
// has both an `en` and a `hi` part: the messages of a component (`defineMessages`) and single sentences in content
// files. A Hindi string is "new or changed" when the same file at the last commit (git show HEAD:<file>, read only)
// does not contain it. Nothing is typed by hand, so nothing is left out.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ts = createRequire(import.meta.url)("typescript");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(root, "..");
const out = join(repo, "docs", "frontend-transformation", "HINDI_REVIEW.md");
const allTo = process.argv.includes("--all") ? process.argv[process.argv.indexOf("--all") + 1] : null;

function files(dir, found = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files(path, found);
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) found.push(path);
  }
  return found;
}

const nameOf = (property) => (property.name && (property.name.text ?? property.name.getText())) || "?";

/** Every piece of text under a node, by its path of keys. A function or a joined string is kept as written. */
function leaves(node, path, into) {
  while (ts.isSatisfiesExpression(node) || ts.isAsExpression(node) || ts.isParenthesizedExpression(node)) node = node.expression;
  if (ts.isStringLiteralLike(node)) into.set(path, node.text);
  else if (ts.isObjectLiteralExpression(node)) {
    for (const property of node.properties) {
      if (ts.isPropertyAssignment(property)) leaves(property.initializer, path ? `${path}.${nameOf(property)}` : nameOf(property), into);
    }
  } else if (ts.isArrayLiteralExpression(node)) node.elements.forEach((element, i) => leaves(element, `${path}[${i}]`, into));
  else if (ts.isTemplateExpression(node) || ts.isArrowFunction(node) || ts.isBinaryExpression(node)) into.set(path, node.getText());
  return into;
}

/** [key, English, Hindi] for every pair in one source text. */
function pairs(text, fileName) {
  const source = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, fileName.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found = [];
  const visit = (node, path) => {
    if (ts.isObjectLiteralExpression(node)) {
      const part = (name) => node.properties.find((p) => ts.isPropertyAssignment(p) && nameOf(p) === name)?.initializer;
      const [en, hi] = [part("en"), part("hi")];
      if (en && hi) {
        const english = leaves(en, "", new Map());
        for (const [key, hindi] of leaves(hi, "", new Map())) found.push([[path, key].filter(Boolean).join("."), english.get(key) ?? "", hindi]);
        return;
      }
    }
    let next = path;
    if (ts.isPropertyAssignment(node)) next = path ? `${path}.${nameOf(node)}` : nameOf(node);
    else if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && !path) next = node.name.text;
    if (ts.isArrayLiteralExpression(node)) node.elements.forEach((element, i) => visit(element, `${path}[${i}]`));
    else ts.forEachChild(node, (child) => visit(child, next));
  };
  visit(source, "");
  // Only what has Devanagari in it is Hindi: codes such as "hi" for a language are not.
  return found.filter(([, , hindi]) => /[\u0900-\u097F]/.test(hindi));
}

function atLastCommit(file) {
  try {
    return execFileSync("git", ["show", `HEAD:${file}`], { cwd: repo, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null; // a new file
  }
}

const cell = (text) => text.replace(/\r?\n\s*/g, " ").replace(/\|/g, "\\|");
const rows = [];
let total = 0;
for (const path of files(join(root, "src")).sort()) {
  const file = relative(repo, path).replace(/\\/g, "/");
  const now = pairs(readFileSync(path, "utf8"), path);
  if (now.length === 0) continue;
  total += now.length;
  const before = allTo ? null : atLastCommit(file);
  const known = new Set(before ? pairs(before, path).map(([, , hindi]) => hindi) : []);
  for (const [key, english, hindi] of now) {
    if (allTo || !known.has(hindi)) rows.push(`| \`${file.replace(/^frontend\/src\//, "")}\` | \`${key}\` | ${cell(english)} | ${cell(hindi)} |`);
  }
}

// The browser tab titles are Hindi only (the English ones are each page's metadata), so they are no en/hi pair.
const titlesPath = join(root, "src/components/layout/pageTitles.ts");
for (const line of readFileSync(titlesPath, "utf8").split(/\r?\n/)) {
  const found = /^\s*(?:export const )?("[^"]+"|\[?\w+\]?)\s*[:=]\s*(.*[\u0900-\u097F].*?)[,;]$/.exec(line);
  if (!found) continue;
  total += 1;
  rows.push(`| \`components/layout/pageTitles.ts\` | \`${found[1].replace(/"/g, "")}\` | (browser tab title of this page) | \`${cell(found[2].replace(/`/g, ""))}\` |`);
}

const table = ["| File (under frontend/src) | Key | English | Hindi |", "| --- | --- | --- | --- |", ...rows].join("\n");
if (allTo) {
  writeFileSync(allTo, `${table}\n`);
  console.log(`hindi review: all ${rows.length} pairs written to ${allTo}`);
} else {
  const head = [
    "# Hindi strings for a native reader",
    "",
    "Written by `frontend/scripts/list-hindi-review.mjs`. Do not edit by hand: correct the string in its file and run",
    "the script again.",
    "",
    `Every Hindi string of the site that is new or changed since the last commit: ${rows.length} of ${total}. None of them`,
    "has been read by a native Hindi reader. Names of people, datasets, licences and models are not translated on",
    "purpose. `{word}` in braces is filled in by the page and must stay as it is.",
    "",
  ].join("\n");
  writeFileSync(out, `${head}\n${table}\n`);
  console.log(`hindi review: ${rows.length} new or changed of ${total} Hindi strings`);
}
