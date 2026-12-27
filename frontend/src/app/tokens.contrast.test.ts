// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Contrast of the design tokens, computed from the token files themselves
 * (globals.css and dark.css), so the numbers cannot drift from the code.
 *
 * Six computed scopes: the light and dark themes, and the ink and brand bands
 * inside each theme. Limits (WCAG 2.2, 1.4.3 and 1.4.11):
 *   4.5  text
 *   3    marks, icons and large text; control borders; the focus ring
 *
 * The pair lists below are the usage rules of the design system
 * (docs/frontend-transformation/DESIGN_SYSTEM.md). A pair that is not listed
 * is not an allowed combination. If a test fails, change the token value, not
 * the limit.
 */

const APP = resolve(process.cwd(), "src", "app");
const globalsCss = readFileSync(resolve(APP, "globals.css"), "utf8");
const darkCss = readFileSync(resolve(APP, "dark.css"), "utf8");

/* -------------------------------------------------------------------------
   Reading the token files
   ------------------------------------------------------------------------- */

type Declarations = Map<string, string>;
type Block = { prelude: string; body: string };

function topLevelBlocks(css: string): Block[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const blocks: Block[] = [];
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf("{", i);
    if (open === -1) break;
    const semicolon = text.indexOf(";", i);
    if (semicolon !== -1 && semicolon < open) {
      i = semicolon + 1; // a statement without a block, such as @import
      continue;
    }
    let depth = 1;
    let j = open + 1;
    while (j < text.length && depth > 0) {
      if (text[j] === "{") depth += 1;
      else if (text[j] === "}") depth -= 1;
      j += 1;
    }
    blocks.push({ prelude: text.slice(i, open).trim().replace(/\s+/g, " "), body: text.slice(open + 1, j - 1) });
    i = j;
  }
  return blocks;
}

/** Custom properties declared directly in a block (nested blocks are skipped). */
function customProperties(body: string): [name: string, value: string][] {
  let flat = "";
  let depth = 0;
  for (const ch of body) {
    if (ch === "{") depth += 1;
    else if (ch === "}") depth -= 1;
    else if (depth === 0) flat += ch;
  }
  const found: [string, string][] = [];
  for (const statement of flat.split(";")) {
    const match = /^\s*(--[\w*-]+)\s*:\s*([\s\S]+?)\s*$/.exec(statement);
    if (match) found.push([match[1], match[2].replace(/\s+/g, " ")]);
  }
  return found;
}

const duplicates: string[] = [];

function declarationsOf(blocks: Block[], prelude: string): Declarations {
  const matching = blocks.filter((block) => block.prelude === prelude);
  if (matching.length !== 1) throw new Error(`Expected one "${prelude}" block, found ${matching.length}`);
  const declarations: Declarations = new Map();
  for (const [name, value] of customProperties(matching[0].body)) {
    if (declarations.has(name)) duplicates.push(`${prelude} ${name}`);
    declarations.set(name, value);
  }
  return declarations;
}

const globalsBlocks = topLevelBlocks(globalsCss);
const rootRule = declarationsOf(globalsBlocks, ":root");
const inkRule = declarationsOf(globalsBlocks, '[data-tone="ink"]');
const brandRule = declarationsOf(globalsBlocks, '[data-tone="brand"]');
const bandAliasRule = declarationsOf(globalsBlocks, '[data-tone="ink"], [data-tone="brand"]');
const darkRule = declarationsOf(topLevelBlocks(darkCss), ':root[data-theme="dark"]');
const themeBlocks = globalsBlocks.filter((block) => block.prelude.startsWith("@theme"));

/**
 * Computed custom properties of one element, as the browser would: the
 * element's own declarations win, anything else is inherited, and var() is
 * resolved on the element. A reference to a variable that is set outside
 * these files (the font variables) is left as it is.
 */
function compute(inherited: Declarations, own: Declarations): Declarations {
  const computed: Declarations = new Map(inherited);
  const done = new Set<string>();
  const open = new Set<string>();
  const valueOf = (name: string): string | undefined => {
    if (!own.has(name)) return inherited.get(name);
    if (done.has(name)) return computed.get(name);
    if (open.has(name)) throw new Error(`${name} refers to itself`);
    open.add(name);
    const value = (own.get(name) as string).replace(/var\(\s*(--[\w-]+)\s*\)/g, (whole, ref: string) => valueOf(ref) ?? whole);
    open.delete(name);
    done.add(name);
    computed.set(name, value);
    return value;
  };
  for (const name of own.keys()) valueOf(name);
  return computed;
}

const nothing: Declarations = new Map();
const lightTheme = compute(nothing, rootRule);
const darkTheme = compute(nothing, new Map([...rootRule, ...darkRule]));

type Scope = { name: string; tokens: Declarations; darkGround: boolean };

const scopes: Scope[] = [
  { name: "light theme", tokens: lightTheme, darkGround: false },
  { name: "dark theme", tokens: darkTheme, darkGround: true },
  { name: "ink band in the light theme", tokens: compute(lightTheme, inkRule), darkGround: true },
  { name: "ink band in the dark theme", tokens: compute(darkTheme, inkRule), darkGround: true },
  { name: "brand band in the light theme", tokens: compute(lightTheme, brandRule), darkGround: true },
  { name: "brand band in the dark theme", tokens: compute(darkTheme, brandRule), darkGround: true },
];

/* -------------------------------------------------------------------------
   Colour
   ------------------------------------------------------------------------- */

type Colour = { r: number; g: number; b: number; a: number };

function parseColour(value: string): Colour | null {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map((d) => d + d).join("") : hex[1];
    return {
      r: parseInt(digits.slice(0, 2), 16),
      g: parseInt(digits.slice(2, 4), 16),
      b: parseInt(digits.slice(4, 6), 16),
      a: 1,
    };
  }
  const rgb = /^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*(?:\/\s*([\d.]+)(%?)\s*)?\)$/.exec(value);
  if (rgb) {
    const alpha = rgb[4] === undefined ? 1 : Number(rgb[4]) / (rgb[5] ? 100 : 1);
    return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]), a: alpha };
  }
  return null;
}

function colour(scope: Scope, token: string): Colour {
  const value = scope.tokens.get(`--${token}`);
  const parsed = value === undefined ? null : parseColour(value);
  if (!parsed) throw new Error(`--${token} is "${value}" in the ${scope.name}: not a colour this test can read`);
  return parsed;
}

function over(top: Colour, below: Colour): Colour {
  const mix = (a: number, b: number) => Math.round(a * top.a + b * (1 - top.a));
  return { r: mix(top.r, below.r), g: mix(top.g, below.g), b: mix(top.b, below.b), a: 1 };
}

function luminance({ r, g, b }: Colour): number {
  const [lr, lg, lb] = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function contrast(a: Colour, b: Colour): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/* -------------------------------------------------------------------------
   The usage rules, as pairs
   ------------------------------------------------------------------------- */

const TEXT = 4.5;
const NON_TEXT = 3;

const PAGE_GROUNDS = ["background", "background-secondary", "surface"];
const BRAND_GROUNDS = ["brand-ground", "brand-raised", "brand-sunken"];
const TEXT_TOKENS = ["ink", "muted", "accent-ink", "success-ink", "warning-ink", "danger-ink", "info-ink", "brand-ink"];
const SOFT_FAMILIES = ["accent", "success", "warning", "danger", "info", "brand"];
const TINTS = ["tint-teal", "tint-iris"];
const MARKS = ["accent", "success", "warning", "danger", "info"];
const SOFT_GROUNDS = SOFT_FAMILIES.map((family) => `${family}-soft`);
const EVERY_GROUND = [...PAGE_GROUNDS, ...SOFT_GROUNDS, ...TINTS];

type Pair = { text: string; ground: string };

const pairs = (texts: string[], grounds: string[]): Pair[] =>
  texts.flatMap((text) => grounds.map((ground) => ({ text, ground })));

/** Text and its ground: 4.5. */
function textPairs(scope: Scope): Pair[] {
  return [
    ...pairs(TEXT_TOKENS, PAGE_GROUNDS),
    // On a soft ground: its own ink, ink or muted.
    ...SOFT_FAMILIES.flatMap((family) => pairs([`${family}-ink`, "ink", "muted"], [`${family}-soft`])),
    // On a categorical tint: its own ink, ink or muted.
    ...TINTS.flatMap((tint) => pairs([`${tint}-ink`, "ink", "muted"], [tint])),
    // Labels on fills.
    { text: "on-ink", ground: "ink" },
    { text: "on-ink", ground: "danger-ink" }, // the danger button
    { text: "on-accent", ground: "accent" },
    // The teal stage, with or without the brand scope around it.
    ...pairs(["brand-text", "brand-muted", "live"], BRAND_GROUNDS),
    // Mint is a text colour on dark grounds only.
    ...(scope.darkGround ? pairs(["live"], PAGE_GROUNDS) : []),
  ];
}

/** Marks, icons and large text: 3. Disabled labels are held to 3 as well, which WCAG does not ask for. */
function markPairs(): Pair[] {
  return [...pairs(MARKS, PAGE_GROUNDS), { text: "disabled-ink", ground: "disabled" }];
}

/** Borders that show where a control is: 3. `line` and `brand-line` are decorative hairlines and are not listed. */
function borderPairs(): Pair[] {
  return [...pairs(["line-strong"], EVERY_GROUND), ...pairs(["brand-line-strong"], BRAND_GROUNDS)];
}

/** The focus ring is drawn 3px outside the control, so on the ground around it: 3. */
function focusPairs(): Pair[] {
  return pairs(["focus"], EVERY_GROUND);
}

function failures(scope: Scope, list: Pair[], limit: number): string[] {
  return list.flatMap(({ text, ground }) => {
    const ratio = contrast(colour(scope, text), colour(scope, ground));
    return ratio >= limit ? [] : [`${text} on ${ground}: ${ratio.toFixed(2)} (needs ${limit})`];
  });
}

describe.each(scopes)("token contrast: $name", (scope) => {
  it("text is at least 4.5:1 on every ground it may sit on", () => {
    expect(failures(scope, textPairs(scope), TEXT)).toEqual([]);
  });

  it("marks, icons, large text and disabled labels are at least 3:1", () => {
    expect(failures(scope, markPairs(), NON_TEXT)).toEqual([]);
  });

  it("control borders are at least 3:1", () => {
    expect(failures(scope, borderPairs(), NON_TEXT)).toEqual([]);
  });

  it("the focus ring is at least 3:1", () => {
    expect(failures(scope, focusPairs(), NON_TEXT)).toEqual([]);
  });

  it("text on the strong scrim is at least 4.5:1 over the brightest possible video", () => {
    const white: Colour = { r: 255, g: 255, b: 255, a: 1 };
    const plate = over(colour(scope, "scrim-strong"), white);
    const low = ["brand-text", "brand-muted", "live"].flatMap((text) => {
      const ratio = contrast(colour(scope, text), plate);
      return ratio >= TEXT ? [] : [`${text} on scrim-strong over white: ${ratio.toFixed(2)}`];
    });
    expect(low).toEqual([]);
  });
});

describe("token files", () => {
  it("declare each token once in each scope", () => {
    expect(duplicates).toEqual([]);
  });

  it("do not declare a token both on :root and in @theme", () => {
    const themeNames = new Set(themeBlocks.flatMap((block) => customProperties(block.body).map(([name]) => name)));
    expect([...rootRule.keys()].filter((name) => themeNames.has(name))).toEqual([]);
  });

  it("only re-map tokens that exist on :root", () => {
    const unknown = [inkRule, brandRule, darkRule].flatMap((rule) => [...rule.keys()].filter((name) => !rootRule.has(name)));
    expect(unknown).toEqual([]);
  });

  it("re-point every Tailwind colour and shadow alias inside the bands", () => {
    // var(--color-ink) is worked out on :root unless the band declares it again.
    const aliases = themeBlocks
      .filter((block) => block.prelude === "@theme inline")
      .flatMap((block) => customProperties(block.body))
      .filter(([name, value]) => /^--(color|shadow)-/.test(name) && /^var\(--[\w-]+\)$/.test(value));
    expect(aliases.length).toBeGreaterThanOrEqual(40);
    expect([...bandAliasRule]).toEqual(aliases);
  });

  it("give every colour token a readable colour in every scope", () => {
    const colourTokens = [...lightTheme].filter(([, value]) => parseColour(value)).map(([name]) => name.slice(2));
    expect(colourTokens.length).toBeGreaterThanOrEqual(50); // guards against a parser that finds nothing
    for (const scope of scopes) {
      for (const token of colourTokens) expect(() => colour(scope, token)).not.toThrow();
    }
  });

  it("keep the teal stage and the scrims the same in every scope", () => {
    const fixed = [...BRAND_GROUNDS, "brand-line", "brand-line-strong", "brand-text", "brand-muted", "live", "scrim", "scrim-strong"];
    for (const scope of scopes) {
      for (const token of fixed) expect(scope.tokens.get(`--${token}`)).toBe(lightTheme.get(`--${token}`));
    }
  });

  it("use only the font weights that are loaded for headings", () => {
    const weights = themeBlocks
      .flatMap((block) => customProperties(block.body))
      .filter(([name]) => name.endsWith("--font-weight"))
      .map(([, value]) => value);
    expect(weights.length).toBeGreaterThan(0);
    for (const weight of weights) expect(["400", "500", "600", "700"]).toContain(weight);
  });
});
