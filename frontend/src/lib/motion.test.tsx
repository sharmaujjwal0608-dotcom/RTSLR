import { act, cleanup, render, renderHook } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { useRef } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  REVEAL_MAX_STEPS,
  observeInView,
  prefersReducedMotion,
  useInView,
  usePageVisible,
  useReducedMotion,
} from "./motion";

/** A media query list for "reduce motion" that the test can switch. */
function stubReducedMotion(initial: boolean) {
  let matches = initial;
  const listeners = new Set<() => void>();
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      media: query,
      get matches() {
        return matches && query.includes("reduce");
      },
      addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
    }),
  });
  return {
    set(next: boolean) {
      matches = next;
      for (const listener of [...listeners]) listener();
    },
    listenerCount: () => listeners.size,
  };
}

/** Stands in for the browser's observer: the test decides what is in view. */
class FakeObserver {
  static instances: FakeObserver[] = [];
  readonly targets = new Set<Element>();
  disconnected = false;

  constructor(
    readonly callback: IntersectionObserverCallback,
    readonly options?: IntersectionObserverInit,
  ) {
    FakeObserver.instances.push(this);
  }

  observe(element: Element) {
    this.targets.add(element);
  }

  unobserve(element: Element) {
    this.targets.delete(element);
  }

  disconnect() {
    this.disconnected = true;
    this.targets.clear();
  }

  takeRecords() {
    return [];
  }

  report(target: Element, isIntersecting: boolean) {
    const entry = { target, isIntersecting } as IntersectionObserverEntry;
    this.callback([entry], this as unknown as IntersectionObserver);
  }
}

function stubObserver() {
  FakeObserver.instances = [];
  vi.stubGlobal("IntersectionObserver", FakeObserver);
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window, "matchMedia");
});

describe("useReducedMotion", () => {
  it("is false where media queries do not exist", () => {
    expect(prefersReducedMotion()).toBe(false);
    expect(renderHook(() => useReducedMotion()).result.current).toBe(false);
  });

  it("follows the device setting and stops listening on unmount", () => {
    const media = stubReducedMotion(true);
    const { result, unmount } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(true);
    expect(prefersReducedMotion()).toBe(true);

    act(() => media.set(false));
    expect(result.current).toBe(false);

    unmount();
    expect(media.listenerCount()).toBe(0);
  });

  it("renders as 'no preference' on the server, whatever the device says", () => {
    stubReducedMotion(true);
    function Probe() {
      return <p>{useReducedMotion() ? "reduced" : "full"}</p>;
    }
    expect(renderToString(<Probe />)).toContain("full");
  });
});

describe("usePageVisible", () => {
  it("turns false while the tab is hidden", () => {
    let visibility: DocumentVisibilityState = "visible";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
    const { result } = renderHook(() => usePageVisible());
    expect(result.current).toBe(true);

    act(() => {
      visibility = "hidden";
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current).toBe(false);

    act(() => {
      visibility = "visible";
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current).toBe(true);
  });
});

describe("observeInView", () => {
  it("returns null where IntersectionObserver does not exist", () => {
    expect(observeInView(document.createElement("div"), () => {})).toBeNull();
  });

  it("shares one observer between elements with the same margin", () => {
    stubObserver();
    const first = document.createElement("div");
    const second = document.createElement("div");
    const seen: string[] = [];

    const stopFirst = observeInView(first, () => seen.push("first"));
    const stopSecond = observeInView(second, () => seen.push("second"));
    expect(FakeObserver.instances).toHaveLength(1);

    const [observer] = FakeObserver.instances;
    observer.report(second, true);
    expect(seen).toEqual(["second"]);

    stopFirst?.();
    expect(observer.targets.has(first)).toBe(false);
    expect(observer.disconnected).toBe(false);

    stopSecond?.();
    expect(observer.disconnected).toBe(true);

    // A new watcher after the last one left gets a fresh observer.
    const stopThird = observeInView(first, () => {});
    expect(FakeObserver.instances).toHaveLength(2);
    stopThird?.();
  });

  it("uses a separate observer for a different margin", () => {
    stubObserver();
    const element = document.createElement("div");
    const stopPlain = observeInView(element, () => {});
    const stopWide = observeInView(element, () => {}, "200px");
    expect(FakeObserver.instances.map((observer) => observer.options?.rootMargin)).toEqual(["0px", "200px"]);
    stopPlain?.();
    stopWide?.();
  });

  it("tells every watcher of the same element, and keeps watching until the last one stops", () => {
    stubObserver();
    const element = document.createElement("div");
    const one = vi.fn();
    const two = vi.fn();
    const stopOne = observeInView(element, one);
    const stopTwo = observeInView(element, two);
    const [observer] = FakeObserver.instances;

    observer.report(element, true);
    expect(one).toHaveBeenCalledTimes(1);
    expect(two).toHaveBeenCalledTimes(1);

    stopOne?.();
    stopOne?.();
    expect(observer.targets.has(element)).toBe(true);
    observer.report(element, false);
    expect(one).toHaveBeenCalledTimes(1);
    expect(two).toHaveBeenCalledTimes(2);

    stopTwo?.();
    expect(observer.targets.has(element)).toBe(false);
  });
});

describe("useInView", () => {
  function Probe({ once = false }: { once?: boolean }) {
    const ref = useRef<HTMLDivElement>(null);
    const { inView, hasEntered } = useInView(ref, { once });
    return <div ref={ref} data-testid="box" data-in-view={inView} data-entered={hasEntered} />;
  }

  it("reports entering and leaving, and remembers that it entered", () => {
    stubObserver();
    const { getByTestId } = render(<Probe />);
    const box = getByTestId("box");
    const [observer] = FakeObserver.instances;
    expect(box.dataset.inView).toBe("false");

    act(() => observer.report(box, true));
    expect(box.dataset.inView).toBe("true");

    act(() => observer.report(box, false));
    expect(box.dataset.inView).toBe("false");
    expect(box.dataset.entered).toBe("true");
  });

  it("stops watching after the first time when `once` is set", () => {
    stubObserver();
    const { getByTestId } = render(<Probe once />);
    const box = getByTestId("box");
    const [observer] = FakeObserver.instances;

    act(() => observer.report(box, true));
    expect(box.dataset.inView).toBe("true");
    expect(observer.targets.has(box)).toBe(false);
  });

  it("stops watching on unmount", () => {
    stubObserver();
    const { getByTestId, unmount } = render(<Probe />);
    const box = getByTestId("box");
    const [observer] = FakeObserver.instances;
    expect(observer.targets.has(box)).toBe(true);
    unmount();
    expect(observer.disconnected).toBe(true);
  });

  it("reports 'in view' where IntersectionObserver does not exist", () => {
    vi.useFakeTimers();
    try {
      const { getByTestId } = render(<Probe />);
      act(() => {
        vi.runAllTimers();
      });
      expect(getByTestId("box").dataset.inView).toBe("true");
      expect(getByTestId("box").dataset.entered).toBe("true");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("motion.css", () => {
  const css = readFileSync(resolve(process.cwd(), "src/app/motion.css"), "utf8");

  it("publishes the class names the components rely on", () => {
    const names = [
      "motion-sheet",
      "motion-dialog",
      "motion-disclosure",
      "motion-commit",
      "motion-indeterminate",
      "motion-spin",
      "motion-shimmer",
      "motion-tab-indicator",
    ];
    for (const name of names) expect(css, name).toMatch(new RegExp(`\\.${name}[\\s,:.\\[{]`));
  });

  it("takes every duration and easing from a token", () => {
    const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
    // "0s" (no delay, no movement) is the only literal time allowed.
    const literalTimes = withoutComments.match(/\b\d*\.?\d+m?s\b/g)?.filter((time) => time !== "0s") ?? [];
    expect(literalTimes).toEqual([]);
    expect(withoutComments).not.toMatch(/cubic-bezier/);
  });

  it("caps the stagger of a reveal group at the documented number of steps", () => {
    expect(css).toContain(`:nth-child(n + ${REVEAL_MAX_STEPS + 1}) { --reveal-index: ${REVEAL_MAX_STEPS}; }`);
  });

  it("covers view transitions under reduced motion", () => {
    const reduced = css.slice(css.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toContain("::view-transition-group(*)");
    expect(reduced).toContain("::view-transition-old(*)");
    expect(reduced).toContain("::view-transition-new(*)");
  });
});
