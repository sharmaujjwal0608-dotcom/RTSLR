import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PUBLIC_ROUTES, siteUrl } from "@/components/layout/siteUrl";
import { SIGNS } from "@/features/learning/content";
import manifest from "./manifest";
import robots from "./robots";
import sitemap from "./sitemap";

/**
 * sitemap.xml and robots.txt (package P-20). The address of the site comes
 * from NEXT_PUBLIC_SITE_URL; without it nothing names a domain.
 */

const appDir = path.dirname(fileURLToPath(import.meta.url));
const setAddress = (value: string) => vi.stubEnv("NEXT_PUBLIC_SITE_URL", value);

afterEach(() => vi.unstubAllEnvs());

describe("the site address", () => {
  it("is unknown when the setting is empty or is not a web address", () => {
    for (const value of ["", "   ", "example.org", "javascript:alert(1)", "ftp://example.org"]) {
      setAddress(value);
      expect(siteUrl(), JSON.stringify(value)).toBeNull();
    }
  });

  it("is read from the setting", () => {
    setAddress(" https://signs.example/ ");
    expect(siteUrl()?.href).toBe("https://signs.example/");
  });
});

describe("sitemap", () => {
  it("is empty without an address, so no domain is invented", () => {
    setAddress("");
    expect(sitemap()).toEqual([]);
  });

  it("lists every public page file under src/app except the design system", () => {
    const onDisk = (readdirSync(appDir, { recursive: true }) as string[])
      .map((file) => file.split(path.sep).join("/"))
      .filter((file) => /(^|\/)page\.tsx$/.test(file))
      .map((file) => `/${file.replace(/\/?page\.tsx$/, "")}`)
      .filter((route) => route !== "/design-system" && !route.includes("["));
    expect([...PUBLIC_ROUTES].sort()).toEqual(onDisk.sort());
    expect(existsSync(path.join(appDir, "learn/sign/[id]/page.tsx"))).toBe(true);
  });

  it("gives every page and every sign page its full address, once", () => {
    setAddress("https://signs.example");
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toContain("https://signs.example");
    expect(urls).toContain("https://signs.example/studio");
    expect(urls).toContain(`https://signs.example/learn/sign/${SIGNS[0].id}`);
    expect(urls).toHaveLength(PUBLIC_ROUTES.length + SIGNS.length);
    expect(new Set(urls).size).toBe(urls.length);
    for (const url of urls) expect(url.startsWith("https://signs.example")).toBe(true);
    expect(urls.some((url) => url.includes("design-system"))).toBe(false);
  });

  it("keeps a path in the address", () => {
    setAddress("https://example.org/rtslr/");
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toContain("https://example.org/rtslr");
    expect(urls).toContain("https://example.org/rtslr/learn");
  });
});

describe("manifest", () => {
  it("names the site and only icons that are files of ours", () => {
    const file = manifest();
    expect(file.name).toBe("RTSLR");
    expect(file.start_url).toBe("/");
    expect(file.icons?.length).toBeGreaterThan(0);
    for (const icon of file.icons ?? []) {
      expect(icon.src.startsWith("/")).toBe(true);
      expect(existsSync(path.join(appDir, icon.src)), icon.src).toBe(true);
    }
  });
});

describe("robots", () => {
  it("lets every page be read and names no sitemap without an address", () => {
    setAddress("");
    const file = robots();
    expect(file.rules).toEqual({ userAgent: "*", allow: "/", disallow: ["/api/", "/design-system"] });
    expect("sitemap" in file).toBe(false);
    expect("host" in file).toBe(false);
  });

  it("names the sitemap when the address is known", () => {
    setAddress("https://signs.example");
    expect(robots().sitemap).toBe("https://signs.example/sitemap.xml");
  });
});
