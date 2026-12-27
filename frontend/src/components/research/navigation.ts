"use client";

import { useEffect, useState } from "react";
import { observeInView } from "@/lib/motion";
import { SECTION_IDS, type SectionId } from "./sections";

/**
 * Moving around the R&D page. Sections are closed `<details>`, so a link to
 * `#id` has to open what is closed before the place can be shown. The links
 * themselves stay plain `<a href="#id">`: the address, the back button and
 * `:target` are the browser's.
 */

/**
 * Sent on `window`, with the id as `detail`, before a place is shown. A list
 * that filters its entries listens to it and puts a filtered-out entry back.
 */
export const REVEAL_EVENT = "rtslr:research-reveal";

/** Marks the `<section>` of a document section. Its `<details>` is its direct child. */
export const SECTION_ATTRIBUTE = "data-doc-section";

function currentHashId(): string {
  const raw = window.location.hash.slice(1);
  if (!raw) return "";
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function ownDetails(section: Element): HTMLDetailsElement | null {
  for (const child of Array.from(section.children)) {
    if (child instanceof HTMLDetailsElement) return child;
  }
  return null;
}

function show(id: string, focus: boolean): boolean {
  const target = document.getElementById(id);
  // Only places inside a section are ours: `#main` and the like stay with the browser.
  if (!target || !target.closest(`[${SECTION_ATTRIBUTE}]`)) return false;

  if (target.hasAttribute(SECTION_ATTRIBUTE)) {
    const own = ownDetails(target);
    if (own) own.open = true;
  }
  for (let details = target.closest("details"); details; details = details.parentElement?.closest("details") ?? null) {
    details.open = true;
  }

  // The page's scroll padding and the target's scroll margin keep it below the header.
  target.scrollIntoView?.({ block: "start" });
  if (focus && target.hasAttribute("tabindex")) target.focus({ preventScroll: true });
  return true;
}

/**
 * Opens every closed part around the element with this id and scrolls to it.
 * Returns false when there is no such place in a section (yet).
 */
export function revealTarget(id: string, { focus = false }: { focus?: boolean } = {}): boolean {
  if (!id) return false;
  window.dispatchEvent(new CustomEvent<string>(REVEAL_EVENT, { detail: id }));
  if (show(id, focus)) return true;
  // A filtered list draws the entry again first: look once more after that.
  window.setTimeout(() => show(id, focus), 60);
  return false;
}

/** Goes to a place on the page the way a link to `#id` would. */
export function goTo(id: string) {
  if (currentHashId() === id) revealTarget(id, { focus: true });
  else window.location.hash = id; // "hashchange" then reveals it
}

/** Keeps the address in step when a person opens or closes a section by hand, so a reload shows the same. */
function syncAddress(id: string, opening: boolean) {
  const url = new URL(window.location.href);
  if (opening) url.hash = id;
  else if (currentHashId() === id) url.hash = "";
  else return;
  window.history.replaceState(null, "", url);
}

/**
 * Wires the page: the address on load, later changes of it, links to a place
 * that is already in the address, and printing (everything open on paper).
 * Call it once, from a component that is always on the page.
 */
export function useHashNavigation() {
  useEffect(() => {
    const onHashChange = () => {
      revealTarget(currentHashId(), { focus: true });
    };

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const element = event.target instanceof Element ? event.target : null;
      if (!element) return;

      const summary = element.closest("summary");
      const details = summary?.parentElement;
      const section = details?.parentElement;
      if (details instanceof HTMLDetailsElement && section?.hasAttribute(SECTION_ATTRIBUTE)) {
        // The click has not toggled it yet.
        syncAddress(section.id, !details.open);
        return;
      }

      // The same address again fires no "hashchange", and the place may have been closed since.
      const href = element.closest("a")?.getAttribute("href");
      if (href?.startsWith("#") && href.slice(1) === currentHashId()) revealTarget(href.slice(1), { focus: true });
    };

    let closedBeforePrint: HTMLDetailsElement[] = [];
    const onBeforePrint = () => {
      closedBeforePrint = Array.from(
        document.querySelectorAll<HTMLDetailsElement>(`[${SECTION_ATTRIBUTE}] details:not([open])`),
      );
      for (const details of closedBeforePrint) details.open = true;
    };
    const onAfterPrint = () => {
      for (const details of closedBeforePrint) details.open = false;
      closedBeforePrint = [];
    };

    // On load the browser has already tried the address; a closed section may have stopped it.
    revealTarget(currentHashId());

    window.addEventListener("hashchange", onHashChange);
    document.addEventListener("click", onClick);
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", onAfterPrint);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      document.removeEventListener("click", onClick);
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", onAfterPrint);
    };
  }, []);
}

/* A band in the upper part of the window, below the header and the phone's
   section bar. The first section that crosses it is the current one. */
const READING_BAND = "-15% 0px -65% 0px";

/** The section being read, and a setter for the moment a person picks one. */
export function useActiveSection(): [SectionId, (id: SectionId) => void] {
  const [active, setActive] = useState<SectionId>(SECTION_IDS[0]);

  useEffect(() => {
    const inBand = new Set<SectionId>();
    const stops: (() => void)[] = [];
    for (const id of SECTION_IDS) {
      const element = document.getElementById(id);
      if (!element) continue;
      const stop = observeInView(
        element,
        (entry) => {
          if (entry.isIntersecting) inBand.add(id);
          else inBand.delete(id);
          const first = SECTION_IDS.find((candidate) => inBand.has(candidate));
          if (first) setActive(first);
        },
        READING_BAND,
      );
      if (stop) stops.push(stop);
    }
    return () => {
      for (const stop of stops) stop();
    };
  }, []);

  return [active, setActive];
}
