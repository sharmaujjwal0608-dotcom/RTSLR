/**
 * Class strings shared by the controls in this folder. Not exported from
 * index.ts: pages use the components, never these strings.
 */

/**
 * The one look for a control that cannot be used right now: a flat fill from
 * the `disabled` tokens. Never opacity, which would make the text unreadable.
 */
export const disabledControl =
  "disabled:cursor-not-allowed disabled:border-disabled-line disabled:bg-disabled disabled:text-disabled-ink disabled:shadow-none";

/** The same look for things that only have aria-disabled, such as links. */
const ariaDisabledControl =
  "aria-disabled:border-disabled-line aria-disabled:bg-disabled aria-disabled:text-disabled-ink aria-disabled:shadow-none";

/**
 * One height, 44 px, for text fields and for Button and IconButton in size md,
 * so that they line up in a row. A minimum: a button with a long label grows.
 */
export const controlHeight = "min-h-11";

/** Box, border, hover and error look of text fields (Input, Select, Textarea). */
export const fieldControl =
  "w-full rounded-field border border-line-strong bg-surface px-4 text-body text-ink " +
  "transition-[border-color,background-color] placeholder:text-muted " +
  "hover:border-ink focus-visible:border-ink " +
  `aria-invalid:border-danger-ink ${disabledControl}`;

/* Segmented look, shared by Tabs (pill) and SegmentedControl. The frame hugs
   its items; when they do not fit, they wrap and share the width of each row,
   so no choice is ever cut off. */
export const segmentFrame =
  "flex w-fit max-w-full flex-wrap items-stretch gap-0.5 rounded-control border border-line bg-background-secondary p-1 @md:gap-1";

/* Teal, not ink: a chosen segment must not look like a primary button. The
   ring carries the state where the tint alone would be too faint. */
export const segmentSelected = "bg-brand-soft text-brand-ink ring-1 ring-brand-ink ring-inset";

/* Underlined look, shared by Tabs (underline) and SubNav. Each item draws its
   own part of the hairline, so the line is complete in every row when they wrap. */
export const underlineFrame = "flex w-fit max-w-full flex-wrap gap-y-1";

const underlineItem =
  "relative inline-flex min-h-11 flex-auto items-center justify-center gap-2 border-b border-line px-3 text-center text-small font-semibold transition-colors focus-visible:z-raised";

export function underlineItemClass(current: boolean) {
  return `${underlineItem} ${current ? "text-ink" : "text-muted hover:border-line-strong hover:text-ink active:bg-ink/8"}`;
}

/* A border, not a fill: it stays visible in high-contrast mode. */
export const underlineMark =
  "motion-tab-indicator pointer-events-none absolute inset-x-0 -bottom-px border-b-2 border-brand-ink";

/* ---------------------------------------------------------------- Buttons */

export type ButtonVariant = "primary" | "accent" | "secondary" | "ghost" | "danger";

export const buttonBase =
  "relative inline-flex max-w-full shrink-0 items-center justify-center rounded-control border font-semibold select-none " +
  "transition-[background-color,border-color,color,box-shadow,translate] active:translate-y-px";

/* Left out while a button is loading: it stays readable and focusable then. */
export const buttonDisabled =
  `disabled:pointer-events-none aria-disabled:pointer-events-none ${disabledControl} ${ariaDisabledControl}`;

export const buttonVariants: Record<ButtonVariant, string> = {
  primary: "border-ink bg-ink text-on-ink shadow-soft hover:shadow-lift active:shadow-none",
  accent: "border-accent-ink bg-accent text-on-accent shadow-soft hover:bg-accent/90 hover:shadow-lift active:shadow-none",
  secondary: "border-ink bg-transparent text-ink hover:bg-ink hover:text-on-ink",
  ghost: "border-transparent bg-transparent text-ink hover:bg-ink/8 active:bg-ink/12",
  danger: "border-danger-ink bg-danger-ink text-on-ink hover:bg-danger-ink/90",
};
