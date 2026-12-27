import { cn } from "@/lib/cn";

/**
 * The RTSLR mark: an open hand as the hand tracker sees it (wrist, knuckles, fingertips). Our own drawing, not an ISL
 * sign. Source and drafts: docs/frontend-transformation/brand/. The tab icon is app/icon.svg.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("shrink-0 text-brand-ink", className)}
    >
      <path d="M16.25 29 L8.55 22.2 L4.35 15 M16.25 29 L11.35 17.2 L15.75 16 L20.05 16.6 L23.95 18.6 L16.25 29 M11.35 17.2 L9.55 5.2 M15.75 16 L15.75 3 M20.05 16.6 L21.85 4.8 M23.95 18.6 L27.65 8.8" />
      <g fill="currentColor" stroke="none">
        <circle cx="16.25" cy="29" r="2.2" />
        <circle cx="4.35" cy="15" r="2.2" />
        <circle cx="9.55" cy="5.2" r="2.2" />
        <circle cx="15.75" cy="3" r="2.2" />
        <circle cx="21.85" cy="4.8" r="2.2" />
        <circle cx="27.65" cy="8.8" r="2.2" />
      </g>
    </svg>
  );
}
