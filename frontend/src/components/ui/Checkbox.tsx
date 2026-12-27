import { Check } from "lucide-react";
import { useId } from "react";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { disabledControl } from "./controlStyles";
import { FieldMessage, describedBy } from "./Field";

export type CheckboxProps = Omit<ComponentPropsWithRef<"input">, "type" | "className"> & {
  /** The sentence the person agrees to or the option they add. */
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
};

/**
 * A choice that is sent or used later (consent, a filter). For a setting that
 * applies at once use `<Switch>`. Native checkbox: `checked` + `onChange`, or
 * `defaultChecked`.
 */
export function Checkbox({ label, hint, error, id, className, ...rest }: CheckboxProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <div className={cn("flex flex-col", className)}>
      <label
        htmlFor={fieldId}
        className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5 text-small text-ink has-disabled:cursor-not-allowed has-disabled:text-muted"
      >
        <span className="relative inline-flex size-6 shrink-0">
          <input
            {...rest}
            id={fieldId}
            type="checkbox"
            aria-invalid={error ? true : rest["aria-invalid"]}
            aria-describedby={describedBy(fieldId, hint, error, rest["aria-describedby"])}
            className={cn(
              "peer absolute inset-0 size-full cursor-pointer appearance-none rounded-mark border border-line-strong bg-surface transition-colors hover:border-ink not-checked:active:bg-background-secondary checked:border-ink checked:bg-ink aria-invalid:border-danger-ink",
              disabledControl,
            )}
          />
          <Check
            aria-hidden="true"
            strokeWidth={3}
            className="pointer-events-none absolute inset-1 hidden size-4 text-on-ink peer-checked:block peer-disabled:text-disabled-ink"
          />
        </span>
        <span className="min-w-0 pt-px">{label}</span>
      </label>
      <FieldMessage id={fieldId} hint={hint} error={error} className="pl-9" />
    </div>
  );
}
