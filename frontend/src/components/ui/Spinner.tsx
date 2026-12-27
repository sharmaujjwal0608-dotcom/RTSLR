import { cn } from "@/lib/cn";

export type SpinnerSize = "sm" | "md" | "lg";

const sizes: Record<SpinnerSize, string> = {
  sm: "size-4",
  md: "size-6",
  lg: "size-10",
};

export type SpinnerProps = {
  size?: SpinnerSize;
  /**
   * What is being waited for, e.g. "Loading the model". Read to screen
   * readers. Leave it out when the text beside the spinner already says it.
   */
  label?: string;
  className?: string;
};

/**
 * A wait of unknown length. It takes the text colour around it. For a wait
 * that can be measured use `<Progress>`; inside a button use `loading`.
 */
export function Spinner({ size = "md", label, className }: SpinnerProps) {
  return (
    <span role={label ? "status" : undefined} aria-hidden={label ? undefined : true} className={cn("inline-flex shrink-0", className)}>
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("motion-spin", sizes[size])}>
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.5" className="opacity-25" />
        <path d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}
