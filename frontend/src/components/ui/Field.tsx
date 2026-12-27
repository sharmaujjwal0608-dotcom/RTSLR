import { ChevronDown, CircleAlert } from "lucide-react";
import { useId } from "react";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { controlHeight, disabledControl, fieldControl } from "./controlStyles";

/* ------------------------------------------------------------------ Field */

export type FieldProps = {
  /** Visible label. Every control has one. */
  label: ReactNode;
  /** id of the control this label is for. */
  htmlFor: string;
  /** Helper text under the control. Its id is `${htmlFor}-hint`. */
  hint?: ReactNode;
  /** Error text; replaces the hint. Its id is `${htmlFor}-error`. Say what is wrong and how to fix it. */
  error?: ReactNode;
  /** Shown beside the label, e.g. "Optional" or a live value. */
  labelAside?: ReactNode;
  className?: string;
  children: ReactNode;
};

/**
 * Label + control + hint/error. The controls in this folder already wrap
 * themselves in one; use this directly only for a custom control.
 */
export function Field({ label, htmlFor, hint, error, labelAside, className, children }: FieldProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={htmlFor} className="text-small font-semibold text-ink">
          {label}
        </label>
        {labelAside ? <span className="text-caption text-muted">{labelAside}</span> : null}
      </div>
      {children}
      <FieldMessage id={htmlFor} hint={hint} error={error} />
    </div>
  );
}

/** The line under a control: its hint, or its error in place of the hint. */
export function FieldMessage({
  id,
  hint,
  error,
  className,
}: {
  id: string;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
}) {
  if (error) {
    return (
      <p id={`${id}-error`} className={cn("motion-enter flex items-start gap-1.5 text-caption font-semibold text-danger-ink", className)}>
        <CircleAlert aria-hidden="true" className="mt-px size-4 shrink-0" />
        <span className="min-w-0">{error}</span>
      </p>
    );
  }
  if (hint) {
    return (
      <p id={`${id}-hint`} className={cn("text-caption text-muted", className)}>
        {hint}
      </p>
    );
  }
  return null;
}

/** ids for aria-describedby: what the caller gave, then the error or the hint. */
export function describedBy(id: string, hint: ReactNode, error: ReactNode, extra?: string) {
  const ids = [extra, error ? `${id}-error` : hint ? `${id}-hint` : undefined].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}

type FieldOwnProps = Pick<FieldProps, "label" | "hint" | "error" | "labelAside">;

/* ------------------------------------------------------------------ Input */

export type InputProps = Omit<ComponentPropsWithRef<"input">, "className"> &
  FieldOwnProps & { className?: string; inputClassName?: string };

export function Input({ label, hint, error, labelAside, id, className, inputClassName, ...rest }: InputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <Field label={label} htmlFor={fieldId} hint={hint} error={error} labelAside={labelAside} className={className}>
      <input
        {...rest}
        id={fieldId}
        aria-invalid={error ? true : rest["aria-invalid"]}
        aria-describedby={describedBy(fieldId, hint, error, rest["aria-describedby"])}
        className={cn(controlHeight, fieldControl, inputClassName)}
      />
    </Field>
  );
}

/* --------------------------------------------------------------- Textarea */

export type TextareaProps = Omit<ComponentPropsWithRef<"textarea">, "className"> &
  FieldOwnProps & { className?: string; inputClassName?: string };

/** Text of more than one line. Set the height with `rows`; people can drag it taller. */
export function Textarea({
  label,
  hint,
  error,
  labelAside,
  id,
  rows = 4,
  className,
  inputClassName,
  ...rest
}: TextareaProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <Field label={label} htmlFor={fieldId} hint={hint} error={error} labelAside={labelAside} className={className}>
      <textarea
        {...rest}
        id={fieldId}
        rows={rows}
        aria-invalid={error ? true : rest["aria-invalid"]}
        aria-describedby={describedBy(fieldId, hint, error, rest["aria-describedby"])}
        className={cn("block min-h-24 resize-y py-3", fieldControl, inputClassName)}
      />
    </Field>
  );
}

/* ----------------------------------------------------------------- Select */

export type SelectOption = { value: string; label: string; disabled?: boolean };

export type SelectProps = Omit<ComponentPropsWithRef<"select">, "className" | "children"> &
  FieldOwnProps & {
    /** Options to render. Alternatively pass `<option>` children. */
    options?: SelectOption[];
    children?: ReactNode;
    className?: string;
  };

/** Native `<select>`: the platform picker is the most accessible one on mobile. */
export function Select({ label, hint, error, labelAside, id, options, children, className, ...rest }: SelectProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <Field label={label} htmlFor={fieldId} hint={hint} error={error} labelAside={labelAside} className={className}>
      <div className="relative">
        <select
          {...rest}
          id={fieldId}
          aria-invalid={error ? true : rest["aria-invalid"]}
          aria-describedby={describedBy(fieldId, hint, error, rest["aria-describedby"])}
          className={cn(controlHeight, "appearance-none pr-11", fieldControl)}
        >
          {options
            ? options.map((option) => (
                <option key={option.value} value={option.value} disabled={option.disabled}>
                  {option.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-muted"
        />
      </div>
    </Field>
  );
}

/* ----------------------------------------------------------------- Switch */

export type SwitchProps = Omit<ComponentPropsWithRef<"input">, "type" | "role" | "className"> & {
  label: ReactNode;
  hint?: ReactNode;
  className?: string;
};

/**
 * On/off setting that applies immediately. A native checkbox with
 * role="switch", so it works in forms and without scripts. Controlled
 * (`checked` + `onChange`) or uncontrolled (`defaultChecked`).
 */
export function Switch({ label, hint, id, className, ...rest }: SwitchProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <div className={cn("flex items-start justify-between gap-6", className)}>
      {/* The label is the large target: it fills the row, 44 px high. */}
      <div className="flex min-w-0 flex-1 flex-col">
        <label htmlFor={fieldId} className="flex min-h-11 cursor-pointer items-center text-small font-semibold text-ink">
          <span>{label}</span>
        </label>
        <FieldMessage id={fieldId} hint={hint} className="-mt-1.5" />
      </div>
      <span className="relative my-2 inline-flex h-7 w-12 shrink-0">
        <input
          {...rest}
          id={fieldId}
          type="checkbox"
          role="switch"
          aria-describedby={describedBy(fieldId, hint, undefined, rest["aria-describedby"])}
          className={cn(
            "peer absolute inset-0 size-full cursor-pointer appearance-none rounded-control border border-line-strong bg-surface transition-colors hover:border-ink not-checked:active:bg-background-secondary checked:border-ink checked:bg-ink",
            disabledControl,
          )}
        />
        {/* Thumb: position (not colour) carries the state. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 left-1 size-5 rounded-full bg-ink transition-transform peer-checked:translate-x-5 peer-checked:bg-on-ink peer-disabled:bg-disabled-ink"
        />
      </span>
    </div>
  );
}
