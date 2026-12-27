import { useId } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { disabledControl } from "./controlStyles";
import { FieldMessage, describedBy } from "./Field";

export type ChoiceOption<Value extends string = string> = {
  value: Value;
  label: ReactNode;
  /** Second line under the label. SegmentedControl does not show it. */
  hint?: ReactNode;
  /** Icon before the label (SegmentedControl only). */
  icon?: ReactNode;
  disabled?: boolean;
};

export type RadioGroupProps<Value extends string = string> = {
  /** The question, shown above the options. */
  label: ReactNode;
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
  required?: boolean;
  disabled?: boolean;
  className?: string;
};

/**
 * One choice from a list where each option needs a line of its own. Native
 * radio buttons, so the arrow keys, forms and pages without scripts all work.
 * For two to four short options use `<SegmentedControl>`.
 */
export function RadioGroup<Value extends string = string>({
  label,
  options,
  value,
  defaultValue,
  onValueChange,
  hint,
  error,
  name,
  required,
  disabled,
  className,
}: RadioGroupProps<Value>) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-labelledby={`${id}-label`}
      aria-describedby={describedBy(id, hint, error)}
      aria-invalid={error ? true : undefined}
      aria-required={required}
      className={cn("flex flex-col gap-1", className)}
    >
      <span id={`${id}-label`} className="text-small font-semibold text-ink">
        {label}
      </span>
      <div className="flex flex-col">
        {options.map((option, index) => {
          const optionId = `${id}-${index}`;
          return (
            <label
              key={option.value}
              htmlFor={optionId}
              className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5 text-small text-ink has-disabled:cursor-not-allowed has-disabled:text-muted"
            >
              {/* The chosen state is the width of the border, so it survives high-contrast mode. */}
              <input
                id={optionId}
                type="radio"
                name={name ?? id}
                value={option.value}
                checked={value === undefined ? undefined : value === option.value}
                defaultChecked={value === undefined && defaultValue !== undefined ? defaultValue === option.value : undefined}
                onChange={onValueChange ? () => onValueChange(option.value) : undefined}
                readOnly={value !== undefined && !onValueChange ? true : undefined}
                required={required}
                disabled={disabled || option.disabled}
                aria-describedby={option.hint ? `${optionId}-hint` : undefined}
                className={cn(
                  "size-6 shrink-0 cursor-pointer appearance-none rounded-full border bg-surface transition-colors hover:border-ink active:bg-background-secondary checked:border-7 checked:border-ink disabled:checked:border-disabled-ink",
                  error ? "border-danger-ink" : "border-line-strong",
                  disabledControl,
                )}
              />
              <span className="flex min-w-0 flex-col gap-0.5 pt-px">
                <span>{option.label}</span>
                {option.hint ? (
                  <span id={`${optionId}-hint`} className="text-caption text-muted">
                    {option.hint}
                  </span>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
      <FieldMessage id={id} hint={hint} error={error} />
    </div>
  );
}
