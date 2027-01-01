import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Pages without a camera must not download the recognition, tracking or call
 * code. At CP-00 one import in the footer put the letter model (640 KB) on
 * every page. This test follows the imports the bundler follows: static
 * imports of code. `import type` and `import("...")` are not followed, because
 * the first adds nothing to a page and the second loads only when it runs.
 */
const SRC = resolve(__dirname, "..");
const ENDINGS = ["", ".ts", ".tsx", ".json", "/index.ts", "/index.tsx"];

function fileFor(from: string, spec: string): string | null {
  const start = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(from), spec) : null;
  if (!start || spec.endsWith(".css")) return null;
  for (const ending of ENDINGS) {
    const path = start + ending;
    if (existsSync(path) && statSync(path).isFile()) return path;
  }
  throw new Error(`${relative(SRC, from)} imports ${spec}, which was not found`);
}

type Imports = { files: string[]; packages: string[] };
const seen = new Map<string, Imports>();

function importsOf(file: string): Imports {
  const known = seen.get(file);
  if (known) return known;
  const found: Imports = { files: [], packages: [] };
  seen.set(file, found);
  if (!/\.tsx?$/.test(file)) return found;
  const code = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const statement = /(?:^|\n)\s*(?:import|export)\s+(type\s+)?([^;'"]*?\sfrom\s+)?["']([^"']+)["']/g;
  for (const [, typeOnly, clause = "", spec] of code.matchAll(statement)) {
    if (typeOnly) continue;
    const names = clause.match(/^\s*\{([^}]*)\}\s*from/);
    if (names && names[1].split(",").map((name) => name.trim()).filter(Boolean).every((name) => name.startsWith("type "))) continue;
    const target = fileFor(file, spec);
    if (target) found.files.push(target);
    else if (!spec.startsWith(".") && !spec.startsWith("@/")) found.packages.push(spec);
  }
  return found;
}

/** Every file a page reaches, with the file that led to it. */
function reached(entry: string): Map<string, string | null> {
  const from = new Map<string, string | null>([[entry, null]]);
  const queue = [entry];
  for (let file = queue.shift(); file; file = queue.shift()) {
    for (const next of importsOf(file).files) {
      if (!from.has(next)) {
        from.set(next, file);
        queue.push(next);
      }
    }
  }
  return from;
}

const name = (file: string) => relative(SRC, file).replace(/\\/g, "/");

function pathTo(from: Map<string, string | null>, file: string): string {
  const steps: string[] = [];
  for (let at: string | null | undefined = file; at; at = from.get(at)) steps.unshift(name(at));
  return steps.join(" > ");
}

/** Pages that have no camera. /studio and /call are the two that do. */
const PAGES_WITHOUT_CAMERA = [
  "app/layout.tsx",
  "app/page.tsx",
  "app/error.tsx",
  "app/global-error.tsx",
  "app/not-found.tsx",
  "app/product/page.tsx",
  "app/use-cases/page.tsx",
  "app/about/page.tsx",
  "app/credits/page.tsx",
  "app/research/page.tsx",
  "app/design-system/page.tsx",
  "app/learn/page.tsx",
  "app/learn/alphabet/page.tsx",
  "app/learn/everyday/page.tsx",
  "app/learn/practice/page.tsx",
  "app/learn/progress/page.tsx",
  "app/learn/sign/[id]/page.tsx",
];

const CAMERA_CODE = /^(features\/(recognition|tracking|pipeline|call)|components\/(studio|call))\//;
/** Data, not code: the word lists of the models (3.6 KB and 16.9 KB). */
const ALLOWED = /^features\/recognition\/models\/unified\/words(_trial)?\.json$/;

describe("pages without a camera", () => {
  it.each(PAGES_WITHOUT_CAMERA)("%s reaches no recognition, tracking or call code", (page) => {
    const from = reached(join(SRC, page));
    const leaks = [...from.keys()].filter((file) => CAMERA_CODE.test(name(file)) && !ALLOWED.test(name(file)));
    expect(leaks.map((file) => pathTo(from, file))).toEqual([]);
  });

  it("the test follows imports: the Studio does reach the recognition code", () => {
    const from = reached(join(SRC, "app/studio/page.tsx"));
    expect([...from.keys()].map(name)).toContain("features/recognition/registry.ts");
  });
});

describe("libraries the site does not use", () => {
  function sourceFiles(dir: string, found: string[] = []): string[] {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) sourceFiles(path, found);
      else if (/\.tsx?$/.test(entry.name)) found.push(path);
    }
    return found;
  }

  // Each was in package.json at CP-00 and cost 155 KB on every page (motion) or was planned for the home page (three).
  it("no source file imports motion or three.js", () => {
    const unwanted = /^(motion|framer-motion|three|@react-three\/(fiber|drei))(\/|$)/;
    const users = sourceFiles(SRC).filter((file) => importsOf(file).packages.some((spec) => unwanted.test(spec)));
    expect(users.map(name)).toEqual([]);
  });
});
