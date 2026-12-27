"use client";

import { useId, useState } from "react";
import type { ChangeEvent, ComponentPropsWithoutRef, ReactNode } from "react";
import { Field, describedBy } from "./Field";

export type SliderProps = Omit<
  ComponentPropsWithoutRef<"input">,
  "type" | "value" | "defaultValue" | "onChange" | "className" | "min" | "max" | "step"
> & {
  label: ReactNode;
  hint?: ReactNode;
  /** Replaces the hint, as in the other fields. */
  error?: ReactNode;
  min?: number;
  max?: number;
  step?: number;
  /** Controlled value. */
  value?: number;
  /** Initial value when uncontrolled. Defaults to `min`. */
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  /** Shown after the value, also after `formatValue`: "%", "s", "ms". A unit in letters gets a space before it. */
  unit?: string;
  /** Formats the number, e.g. `(v) => v.toFixed(1)`. Used on screen and for screen readers. */
  formatValue?: (value: number) => string;
  className?: string;
};

/** "1.2" + "s" is written "1.2 s"; "60" + "%" stays "60%". */
function withUnit(text: string, unit: string) {
  return /^\p{L}/u.test(unit) ? `${text} ${unit}` : `${text}${unit}`;
}

/** Native range input with a label and its current value beside it. */
export function Slider({
  label,
  hint,
  error,
  min = 0,
  max = 100,
  step = 1,
  value,
  defaultValue,
  onValueChange,
  unit = "",
  formatValue,
  id,
  className,
  ...rest
}: SliderProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const [internal, setInternal] = useState(defaultValue ?? min);
  const current = value ?? internal;
  const text = withUnit(formatValue ? formatValue(current) : String(current), unit);

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = Number(event.target.value);
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
  };

  return (
    <Field
      label={label}
      htmlFor={fieldId}
      hint={hint}
      error={error}
      className={className}
      labelAside={
        /* Not live: the slider itself already says its new value. */
        <output htmlFor={fieldId} aria-live="off" className="font-mono text-caption font-medium text-ink">
          {text}
        </output>
      }
    >
      <input
        {...rest}
        id={fieldId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={current}
        onChange={onChange}
        aria-valuetext={text}
        aria-invalid={error ? true : rest["aria-invalid"]}
        aria-describedby={describedBy(fieldId, hint, error, rest["aria-describedby"])}
        className={"h-11 w-full cursor-pointer rounded-control accent-ink disabled:cursor-not-allowed disabled:accent-disabled-ink"}
      />
    </Field>
  );
}
