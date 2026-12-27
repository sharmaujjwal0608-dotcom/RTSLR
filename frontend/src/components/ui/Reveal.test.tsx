import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Reveal, RevealGroup } from "./Reveal";

/**
 * What a reveal must guarantee: the content is visible without scripts, on the
 * first screen and under reduced motion; only content further down is hidden,
 * and it is shown once.
 */

/* jsdom has no AnimationEvent. Without one React listens for the old prefixed
   event name, so the "animationend" a browser sends would never arrive here.
   This runs before React is loaded. */
vi.hoisted(() => {
  class AnimationEventStub extends Event {
    readonly animationName: string;

    constructor(type: string, init: AnimationEventInit = {}) {
      super(type, init);
      this.animationName = init.animationName ?? "";
    }
  }
  Object.defineProperty(window, "AnimationEvent", { configurable: true, writable: true, value: AnimationEventStub });
});

/** Stands in for the browser's observer: the test decides what is in view. */
class FakeObserver {
  static instances: FakeObserver[] = [];
  readonly targets = new Set<Element>();

  constructor(readonly callback: IntersectionObserverCallback) {
    FakeObserver.instances.push(this);
  }

  observe(element: Element) {
    this.targets.add(element);
  }

  unobserve(element: Element) {
    this.targets.delete(element);
  }

  disconnect() {
    this.targets.clear();
  }

  takeRecords() {
    return [];
  }
}

/** Reports where `target` is: `top` is its distance from the top of the screen, in px. */
function report(target: Element, isIntersecting: boolean, top: number) {
  const observer = FakeObserver.instances.find((each) => each.targets.has(target));
  if (!observer) throw new Error("The element is not being watched");
  const entry = { target, isIntersecting, boundingClientRect: { top } } as IntersectionObserverEntry;
  act(() => observer.callback([entry], observer as unknown as IntersectionObserver));
}

const isWatched = (target: Element) => FakeObserver.instances.some((each) => each.targets.has(target));

function stubReducedMotion(matches: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      media: query,
      matches: matches && query.includes("reduce"),
      addEventListener() {},
      removeEventListener() {},
    }),
  });
}

/** Further down than the screen is tall (jsdom's screen is 768px). */
const BELOW = window.innerHeight + 400;

beforeEach(() => {
  FakeObserver.instances = [];
  vi.stubGlobal("IntersectionObserver", FakeObserver);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window, "matchMedia");
});

describe("Reveal", () => {
  it("is sent by the server in the visible state, with no hiding style", () => {
    const html = renderToString(<Reveal>Hello</Reveal>);
    expect(html).toContain('data-reveal="static"');
    expect(html).not.toContain("opacity");
    expect(html).not.toContain("transform");
  });

  it("leaves content on the first screen alone, for good", () => {
    render(<Reveal>Top</Reveal>);
    const block = screen.getByText("Top");
    expect(block).toHaveAttribute("data-reveal", "static");

    report(block, true, 120);
    expect(block).toHaveAttribute("data-reveal", "static");
    expect(isWatched(block)).toBe(false);
  });

  it("also leaves alone a block in the bottom margin of the screen and one already scrolled past", () => {
    render(
      <>
        <Reveal>Edge</Reveal>
        <Reveal>Passed</Reveal>
      </>,
    );
    report(screen.getByText("Edge"), false, window.innerHeight - 20);
    report(screen.getByText("Passed"), false, -900);
    expect(screen.getByText("Edge")).toHaveAttribute("data-reveal", "static");
    expect(screen.getByText("Passed")).toHaveAttribute("data-reveal", "static");
    expect(isWatched(screen.getByText("Edge"))).toBe(false);
    expect(isWatched(screen.getByText("Passed"))).toBe(false);
  });

  it("hides content further down, shows it once when it scrolls into view, then tidies up", () => {
    render(<Reveal>Lower</Reveal>);
    const block = screen.getByText("Lower");

    report(block, false, BELOW);
    expect(block).toHaveAttribute("data-reveal", "pending");
    expect(isWatched(block)).toBe(true);

    report(block, true, 500);
    expect(block).toHaveAttribute("data-reveal", "shown");
    // Animates once: it is no longer watched, so scrolling away cannot hide it again.
    expect(isWatched(block)).toBe(false);

    fireEvent.animationEnd(block, { animationName: "motion-reveal" });
    expect(block).toHaveAttribute("data-reveal", "done");
  });

  it("ignores the end of an animation that belongs to a child", () => {
    render(
      <Reveal>
        <span>Inner</span>
      </Reveal>,
    );
    const block = screen.getByText("Inner").parentElement!;
    report(block, false, BELOW);
    report(block, true, 500);
    fireEvent.animationEnd(screen.getByText("Inner"), { animationName: "motion-spin" });
    expect(block).toHaveAttribute("data-reveal", "shown");
  });

  it("never hides anything under reduced motion", () => {
    stubReducedMotion(true);
    render(<Reveal>Calm</Reveal>);
    const block = screen.getByText("Calm");
    expect(block).toHaveAttribute("data-reveal", "static");
    expect(isWatched(block)).toBe(false);
  });

  it("stays visible where IntersectionObserver does not exist", () => {
    vi.unstubAllGlobals();
    render(<Reveal>Old browser</Reveal>);
    expect(screen.getByText("Old browser")).toHaveAttribute("data-reveal", "static");
  });

  it("stops watching when it is removed", () => {
    const { unmount } = render(<Reveal>Gone</Reveal>);
    const block = screen.getByText("Gone");
    report(block, false, BELOW);
    unmount();
    expect(isWatched(block)).toBe(false);
  });

  it("keeps its props: element, class, delay in seconds and rise in px", () => {
    render(
      <ul>
        <Reveal as="li" className="card" delay={0.12} y={8}>
          Item
        </Reveal>
        <Reveal as="li">Plain</Reveal>
      </ul>,
    );
    const item = screen.getByText("Item");
    expect(item.tagName).toBe("LI");
    expect(item).toHaveClass("card");
    expect(item.style.getPropertyValue("--reveal-delay")).toBe("0.12s");
    expect(item.style.getPropertyValue("--reveal-y")).toBe("8px");
    // Defaults come from motion.css, so nothing is written inline.
    expect(screen.getByText("Plain")).not.toHaveAttribute("style");
  });
});

describe("RevealGroup", () => {
  function Group() {
    return (
      <RevealGroup as="ul" className="grid">
        <li>One</li>
        <li>Two</li>
        <li>Three</li>
      </RevealGroup>
    );
  }

  it("is sent by the server in the visible state and carries the 60 ms step", () => {
    const html = renderToString(<Group />);
    expect(html).toContain('data-reveal-group="static"');
    expect(html).toContain("--reveal-step:60ms");
    expect(html).not.toContain("opacity");
  });

  it("reveals its children together when the group scrolls into view, once", () => {
    render(<Group />);
    const group = screen.getByRole("list");
    expect(group).toHaveClass("grid");

    report(group, false, BELOW);
    expect(group).toHaveAttribute("data-reveal-group", "pending");

    report(group, true, 400);
    expect(group).toHaveAttribute("data-reveal-group", "shown");
    expect(isWatched(group)).toBe(false);

    // Earlier children end first; only the last one closes the group.
    fireEvent.animationEnd(screen.getByText("One"), { animationName: "motion-reveal" });
    expect(group).toHaveAttribute("data-reveal-group", "shown");
    fireEvent.animationEnd(screen.getByText("Three"), { animationName: "motion-reveal" });
    expect(group).toHaveAttribute("data-reveal-group", "done");
  });

  it("leaves a group on the first screen alone", () => {
    render(<Group />);
    const group = screen.getByRole("list");
    report(group, true, 60);
    expect(group).toHaveAttribute("data-reveal-group", "static");
  });
});
