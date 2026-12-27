import { useId } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { segmentFrame } from "./controlStyles";
import { FieldMessage, describedBy } from "./Field";
import type { ChoiceOption } from "./RadioGroup";

export type SegmentedControlProps<Value extends string = string> = {
  /** What is being chosen, e.g. "Output language". */
  label: ReactNode;
  /** Keep the label for screen readers only (toolbars). */
  hideLabel?: boolean;
  /** Two to four options with short labels. */
  options: readonly ChoiceOption<Value>[];
  /** Controlled value. */
  value?: Value;
  /** First value when uncontrolled. */
  defaultValue?: Value;
  onValueChange?: (value: Value) => void;
  hint?: ReactNode;
  error?: ReactNode;
  /** Field name in a form. */
  name?: string;
  disabled?: boolean;
  className?: string;
};

/**
 * One choice from a few short options, all in view. A native radio group: Tab
 * enters it once, the arrow keys move and choose. To switch between panels of
 * content use `<Tabs>`; for on/off use `<Switch>`.
 */
export function SegmentedControl<Value extends string = string>({
  label,
  hideLabel = false,
  options,
  value,
  defaultValue,
  onValueChange,
  hint,
  error,
  name,
  disabled,
  className,
}: SegmentedControlProps<Value>) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-labelledby={`${id}-label`}
      aria-describedby={describedBy(id, hint, error)}
      aria-invalid={error ? true : undefined}
      className={cn("flex flex-col items-start gap-2", className)}
    >
      <span id={`${id}-label`} className={hideLabel ? "sr-only" : "text-small font-semibold text-ink"}>
        {label}
      </span>
      <div className={segmentFrame}>
        {options.map((option) => (
          <label
            key={option.value}
            className="relative inline-flex min-h-9 flex-auto cursor-pointer items-center justify-center text-small font-semibold has-focus-visible:z-raised has-disabled:cursor-not-allowed pointer-coarse:min-h-11"
          >
            {/* The input fills the segment, so the page's focus ring is drawn around it. */}
            <input
              type="radio"
              name={name ?? id}
              value={option.value}
              checked={value === undefined ? undefined : value === option.value}
              defaultChecked={value === undefined && defaultValue !== undefined ? defaultValue === option.value : undefined}
              onChange={onValueChange ? () => onValueChange(option.value) : undefined}
              readOnly={value !== undefined && !onValueChange ? true : undefined}
              disabled={disabled || option.disabled}
              className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-mark ring-brand-ink transition-colors ring-inset enabled:not-checked:hover:bg-ink/8 enabled:not-checked:active:bg-ink/12 checked:bg-brand-soft checked:ring-1 disabled:cursor-not-allowed disabled:bg-disabled disabled:ring-disabled-line forced-colors:checked:border-2"
            />
            <span className="pointer-events-none relative inline-flex items-center gap-2 px-3 text-center text-muted transition-colors peer-checked:text-brand-ink peer-hover:not-peer-checked:text-ink peer-disabled:text-disabled-ink">
              {option.icon ? (
                <span aria-hidden="true" className="inline-flex shrink-0 [&>svg]:size-4">
                  {option.icon}
                </span>
              ) : null}
              {option.label}
            </span>
          </label>
        ))}
      </div>
      <FieldMessage id={id} hint={hint} error={error} />
    </div>
  );
}
