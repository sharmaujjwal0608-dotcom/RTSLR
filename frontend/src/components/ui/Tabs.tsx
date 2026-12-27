"use client";

import { useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { disabledControl, segmentFrame, segmentSelected, underlineFrame, underlineItemClass, underlineMark } from "./controlStyles";

export type TabItem = {
  /** Stable id, unique within this Tabs instance. */
  id: string;
  label: ReactNode;
  /** Optional icon before the label. */
  icon?: ReactNode;
  content: ReactNode;
  disabled?: boolean;
};

export type TabsProps = {
  items: TabItem[];
  /** Accessible name of the tab list, e.g. "Recognition mode". */
  label: string;
  /** Controlled selected id. */
  value?: string;
  /** Initial id when uncontrolled. Defaults to the first enabled tab. */
  defaultValue?: string;
  onValueChange?: (id: string) => void;
  /** pill: inside a panel or card (default). underline: for a whole page. For links between pages use `<SubNav>`. */
  variant?: "pill" | "underline";
  className?: string;
  panelClassName?: string;
};

/**
 * WAI-ARIA tabs with a roving tabindex: Tab enters the list on the selected
 * tab, Left/Right/Home/End move and select, Tab leaves to the panel.
 * Panels stay mounted (hidden) so their state survives switching. The list
 * never scrolls: five short labels fit one row from 340 px, and labels that do
 * not fit move to a second row, so every tab can always be seen.
 */
export function Tabs({
  items,
  label,
  value,
  defaultValue,
  onValueChange,
  variant = "pill",
  className,
  panelClassName,
}: TabsProps) {
  const baseId = useId();
  const firstEnabled = items.find((item) => !item.disabled)?.id;
  const [internal, setInternal] = useState(defaultValue ?? firstEnabled);
  const requested = value ?? internal;
  const selected = items.some((item) => item.id === requested) ? requested : firstEnabled;
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());

  const select = (id: string) => {
    if (value === undefined) setInternal(id);
    onValueChange?.(id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const enabled = items.filter((item) => !item.disabled);
    const index = enabled.findIndex((item) => item.id === selected);
    if (enabled.length === 0) return;

    let next: number;
    switch (event.key) {
      case "ArrowRight":
        next = (index + 1) % enabled.length;
        break;
      case "ArrowLeft":
        next = (index - 1 + enabled.length) % enabled.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = enabled.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const target = enabled[next];
    select(target.id);
    tabRefs.current.get(target.id)?.focus();
  };

  return (
    <div className={className}>
      {/* The container query gives the labels less padding in a narrow column. */}
      <div className="@container">
        <div
          role="tablist"
          aria-label={label}
          aria-orientation="horizontal"
          onKeyDown={onKeyDown}
          className={variant === "pill" ? segmentFrame : underlineFrame}
        >
          {items.map((item) => {
            const isSelected = item.id === selected;
            return (
              <button
                key={item.id}
                ref={(node) => {
                  if (node) tabRefs.current.set(item.id, node);
                  else tabRefs.current.delete(item.id);
                }}
                type="button"
                role="tab"
                id={`${baseId}-tab-${item.id}`}
                aria-selected={isSelected}
                aria-controls={`${baseId}-panel-${item.id}`}
                tabIndex={isSelected ? 0 : -1}
                disabled={item.disabled}
                onClick={() => select(item.id)}
                className={cn(
                  disabledControl,
                  variant === "pill"
                    ? cn(
                        "inline-flex min-h-10 flex-auto items-center justify-center gap-2 rounded-mark px-2 text-center text-small font-semibold transition-colors pointer-coarse:min-h-11 @md:px-4",
                        isSelected
                          ? cn(segmentSelected, "forced-colors:underline")
                          : "text-muted enabled:hover:bg-ink/8 enabled:hover:text-ink enabled:active:bg-ink/12",
                      )
                    : underlineItemClass(isSelected),
                )}
              >
                {item.icon ? (
                  <span aria-hidden="true" className="inline-flex shrink-0 [&>svg]:size-4">
                    {item.icon}
                  </span>
                ) : null}
                {item.label}
                {variant === "underline" && isSelected ? <span aria-hidden="true" className={underlineMark} /> : null}
              </button>
            );
          })}
        </div>
      </div>

      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`${baseId}-panel-${item.id}`}
          aria-labelledby={`${baseId}-tab-${item.id}`}
          hidden={item.id !== selected}
          tabIndex={0}
          className={cn("mt-6 rounded-card", panelClassName)}
        >
          {item.content}
        </div>
      ))}
    </div>
  );
}
