import { useSyncExternalStore } from "react";

/**
 * The dialogs that are open now, the one on top last. Not exported from
 * index.ts: `<Dialog>` adds itself, `<Toaster>` reads it. While there is at
 * least one, the page behind does not scroll.
 */
let stack: readonly HTMLDialogElement[] = [];
const listeners = new Set<() => void>();
let unlockPage: (() => void) | null = null;

/**
 * Stops the page scrolling and keeps the scrollbar's width free, so nothing
 * moves sideways. Padding, not scrollbar-gutter: that one changes what 1vw is,
 * and with it every fluid size on the page.
 */
function lockPage(): () => void {
  const root = document.documentElement;
  const scrollbar = window.innerWidth - root.clientWidth;
  const names = ["overflow", "padding-right"];
  const before = names.map((name) => root.style.getPropertyValue(name));

  root.style.setProperty("overflow", "hidden");
  if (scrollbar > 0) root.style.setProperty("padding-right", `${scrollbar}px`);
  return () => names.forEach((name, i) => root.style.setProperty(name, before[i]));
}

function update(next: readonly HTMLDialogElement[]) {
  stack = next;
  if (stack.length > 0) unlockPage ??= lockPage();
  else {
    unlockPage?.();
    unlockPage = null;
  }
  listeners.forEach((listener) => listener());
}

/** Call when a dialog has opened; call the result when it has closed, in any order. */
export function addOpenDialog(dialog: HTMLDialogElement): () => void {
  update([...stack, dialog]);
  return () => update(stack.filter((one) => one !== dialog));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The open dialog on top, or null. */
export function useTopDialog(): HTMLDialogElement | null {
  return useSyncExternalStore(
    subscribe,
    () => stack.at(-1) ?? null,
    () => null,
  );
}
