import { useId } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ProgressTone = "neutral" | "success" | "danger";

export type ProgressProps = {
  /** What is progressing, e.g. "Hold the sign". */
  label: ReactNode;
  /** Keep the label for screen readers only. */
  hideLabel?: boolean;
  /** Current amount, from 0 to `max`. Leave it out while the length is unknown. */
  value?: number;
  max?: number;
  /** The value in words, e.g. "12 of 24 samples". Defaults to a percentage. */
  valueText?: string;
  /** Show the value in words beside the label. */
  showValue?: boolean;
  tone?: ProgressTone;
  /** sm: 4 px bar (inside panels). md: 8 px. */
  size?: "sm" | "md";
  className?: string;
};

const tones: Record<ProgressTone, string> = {
  neutral: "bg-ink",
  success: "bg-success",
  danger: "bg-danger",
};

/**
 * A progress bar. The fill is scaled, not resized, so it can follow a value
 * that changes on every camera frame.
 */
export function Progress({
  label,
  hideLabel = false,
  value,
  max = 100,
  valueText,
  showValue = false,
  tone = "neutral",
  size = "md",
  className,
}: ProgressProps) {
  const labelId = useId();
  const known = value !== undefined && Number.isFinite(value) && max > 0;
  const current = known ? Math.min(Math.max(value, 0), max) : 0;
  const ratio = known ? current / max : 0;
  const text = known ? (valueText ?? `${Math.round(ratio * 100)}%`) : valueText;
  const valueShown = showValue && text;

  return (
    <div className={cn("flex w-full flex-col", hideLabel && !valueShown ? null : "gap-2", className)}>
      <div className={cn("flex items-baseline justify-between gap-4", hideLabel && !valueShown && "sr-only")}>
        <span id={labelId} className={hideLabel ? "sr-only" : "text-small font-semibold text-ink"}>
          {label}
        </span>
        {valueShown ? (
          <span aria-hidden="true" className="ml-auto font-mono text-caption text-ink">
            {text}
          </span>
        ) : null}
      </div>
      <div
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={known ? current : undefined}
        aria-valuetext={text}
        className={cn("w-full overflow-hidden rounded-mark bg-ink/12", size === "sm" ? "h-1" : "h-2")}
      >
        {known ? (
          <div
            className={cn("h-full w-full origin-left transition-transform", tones[tone])}
            style={{ transform: `scaleX(${ratio})` }}
          />
        ) : (
          <div className={cn("motion-indeterminate h-full w-full origin-left", tones[tone])} />
        )}
      </div>
    </div>
  );
}
