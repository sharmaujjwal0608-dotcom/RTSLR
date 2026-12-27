import { ViewTransition } from "react";
import type { ReactNode } from "react";

/**
 * View transitions, built on React's `<ViewTransition>` (React 19.3; Next
 * 16.4 needs no config flag for it). The animations are in src/app/motion.css
 * under the class names below. Where the browser has no View Transitions API,
 * and under `prefers-reduced-motion`, pages simply change as before.
 * How to wire it up: docs/frontend-transformation/MOTION.md.
 */

/** `view-transition-class` names styled in motion.css. */
const PAGE_CLASS = "motion-page";
const MORPH_CLASS = "motion-morph";

/**
 * Fades a page in when it arrives. Wrap the content of each `page.tsx` in it,
 * not the layout: a layout stays mounted, so it never enters.
 *
 * There is no leaving animation on purpose. The Studio and Call pages are not
 * wrapped, so going to them starts no view transition at all and nothing can
 * stand between the person and the camera.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={PAGE_CLASS} default="none">
      {children}
    </ViewTransition>
  );
}

export type SharedElementProps = {
  /** The same name on both pages. Build it with `transitionName`. Only one element with a name may be on a page. */
  name: string;
  /** One element: the picture or tile that should travel. */
  children: ReactNode;
};

/**
 * Makes one element travel between two pages: the tile of a sign in a list
 * becomes the picture on the sign's own page. Wrap the element on both pages
 * with the same `name`.
 */
export function SharedElement({ name, children }: SharedElementProps) {
  return (
    <ViewTransition name={name} share={MORPH_CLASS} default="none">
      {children}
    </ViewTransition>
  );
}

/**
 * A safe view-transition name from a kind and an id, for example
 * `transitionName("sign", sign.id)` gives "sign-namaste". Characters that a
 * CSS name cannot hold become "-".
 */
export function transitionName(kind: string, id: string): string {
  return `${kind}-${id}`.replace(/[^A-Za-z0-9_-]/g, "-");
}
