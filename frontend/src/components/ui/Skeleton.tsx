import { cn } from "@/lib/cn";

export type SkeletonProps = {
  /** text: lines of text · block: a picture, card or control (set its size with className) · circle */
  shape?: "text" | "block" | "circle";
  /** Number of lines for shape="text". The last one is shorter. */
  lines?: number;
  className?: string;
};

const fill = "motion-shimmer bg-ink/8";

/**
 * Holds the place of content that is loading, in the size it will have. It is
 * silent: put `aria-busy="true"` on the region that is loading and say what is
 * loading in words once (for example `<Spinner label="…" />`).
 */
export function Skeleton({ shape = "text", lines = 1, className }: SkeletonProps) {
  if (shape === "text") {
    return (
      <span aria-hidden="true" className={cn("flex w-full flex-col gap-2.5", className)}>
        {Array.from({ length: Math.max(1, lines) }, (_, index) => (
          <span
            key={index}
            className={cn("block h-3.5 rounded-mark", fill, lines > 1 && index === lines - 1 ? "w-3/5" : "w-full")}
          />
        ))}
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn("block", fill, shape === "circle" ? "size-11 rounded-full" : "min-h-11 w-full rounded-card", className)}
    />
  );
}
