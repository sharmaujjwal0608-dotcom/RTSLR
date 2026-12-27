"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Which sides have more content: a string, so an unchanged value causes no redraw. */
type Hidden = "none" | "start" | "end" | "both";

export type ScrollRegionProps = {
  /** Name of the region for screen readers, e.g. the table's caption. */
  label: string;
  className?: string;
  children: ReactNode;
};

const edge =
  "pointer-events-none absolute inset-y-0 z-raised flex w-6 items-center justify-center border-line-strong bg-surface text-ink";

/**
 * Wide content (a table, a diagram) that scrolls sideways inside its own box
 * instead of widening the page. An arrow strip marks each side where more is
 * hidden. The region can be focused and scrolled with the arrow keys while
 * there is something to scroll.
 */
export function ScrollRegion({ label, className, children }: ScrollRegionProps) {
  const ref = useRef<HTMLDivElement>(null);
  // null: not measured yet (server, old browser). It stays focusable then.
  const [hidden, setHidden] = useState<Hidden | null>(null);

  useEffect(() => {
    const region = ref.current;
    if (!region || typeof ResizeObserver === "undefined") return;

    const measure = () => {
      const room = region.scrollWidth - region.clientWidth;
      // One pixel of slack: zoom levels give fractional positions.
      const start = region.scrollLeft > 1;
      const end = room - region.scrollLeft > 1;
      setHidden(start && end ? "both" : start ? "start" : end ? "end" : "none");
    };

    // Reports once at the start, then whenever the box or its content changes size.
    const observer = new ResizeObserver(measure);
    observer.observe(region);
    if (region.firstElementChild) observer.observe(region.firstElementChild);
    region.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      region.removeEventListener("scroll", measure);
    };
  }, []);

  return (
    <div className={cn("relative min-w-0 rounded-card border border-line bg-surface", className)}>
      <div
        ref={ref}
        role="region"
        aria-label={label}
        tabIndex={hidden === "none" ? undefined : 0}
        className="w-full overflow-x-auto overscroll-x-contain rounded-card contain-inline-size"
      >
        {children}
      </div>
      {hidden === "start" || hidden === "both" ? (
        <span aria-hidden="true" data-edge="start" className={cn(edge, "left-0 rounded-l-card border-r")}>
          <ChevronLeft className="size-4" />
        </span>
      ) : null}
      {hidden === "end" || hidden === "both" ? (
        <span aria-hidden="true" data-edge="end" className={cn(edge, "right-0 rounded-r-card border-l")}>
          <ChevronRight className="size-4" />
        </span>
      ) : null}
    </div>
  );
}
