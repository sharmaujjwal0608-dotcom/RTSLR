import Link from "next/link";
import type { ComponentPropsWithRef, MouseEvent, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { buttonBase, buttonDisabled, buttonVariants, controlHeight, type ButtonVariant } from "./controlStyles";
import { Spinner } from "./Spinner";
import { Tooltip, type TooltipSide } from "./Tooltip";

export type IconButtonSize = "sm" | "md";

type CommonProps = {
  /** What the button does, e.g. "Close". It is the accessible name, so it is required. */
  label: string;
  /** The icon, e.g. `<X />`. Sized and hidden from assistive tech here. */
  children: ReactNode;
  /** Same names as Button. Defaults to ghost. */
  variant?: ButtonVariant;
  /** sm: 36 px, 44 px on touch. md: 44 px. */
  size?: IconButtonSize;
  /** Show the label on hover and keyboard focus. Pass a side to place it. */
  tooltip?: boolean | TooltipSide;
  className?: string;
};

type IconButtonAsButton = CommonProps &
  Omit<ComponentPropsWithRef<"button">, keyof CommonProps | "aria-label" | "href"> & {
    href?: undefined;
    /** For an on/off button: sets aria-pressed and fills the button while on. */
    pressed?: boolean;
    /** The action is running: spinner, keeps focus, ignores presses. */
    loading?: boolean;
  };

type IconButtonAsLink = CommonProps & { pressed?: undefined; loading?: undefined } & Omit<
    ComponentPropsWithRef<typeof Link>,
    keyof CommonProps | "aria-label" | "href"
  > & { href: string };

export type IconButtonProps = IconButtonAsButton | IconButtonAsLink;

const sizes: Record<IconButtonSize, string> = {
  sm: "size-9 pointer-coarse:size-11 [&_svg]:size-4",
  md: `${controlHeight} size-11 [&_svg]:size-5`,
};

function ignorePress(event: MouseEvent) {
  event.preventDefault();
}

/** A square button with an icon only. If there is room for words, use `<Button>`. */
export function IconButton(props: IconButtonProps) {
  const {
    label,
    children,
    variant = "ghost",
    size = "md",
    tooltip = false,
    className,
    pressed,
    loading = false,
    ...rest
  } = props;

  const classes = cn(
    buttonBase,
    !loading && buttonDisabled,
    buttonVariants[pressed ? "primary" : variant],
    sizes[size],
    className,
  );
  const icon = (
    <span aria-hidden="true" className="inline-flex">
      {loading ? <Spinner size="sm" /> : children}
    </span>
  );

  let control;
  if (rest.href !== undefined) {
    control = (
      <Link {...(rest as Omit<IconButtonAsLink, keyof CommonProps | "pressed" | "loading">)} aria-label={label} className={classes}>
        {icon}
      </Link>
    );
  } else {
    const { type = "button", disabled, onClick, ...buttonRest } = rest as Omit<
      IconButtonAsButton,
      keyof CommonProps | "pressed" | "loading"
    >;
    control = (
      <button
        type={type}
        {...buttonRest}
        onClick={loading ? ignorePress : onClick}
        disabled={loading ? undefined : disabled}
        aria-label={label}
        aria-pressed={pressed}
        aria-disabled={loading ? true : buttonRest["aria-disabled"]}
        aria-busy={loading ? true : buttonRest["aria-busy"]}
        className={classes}
      >
        {icon}
      </button>
    );
  }

  if (!tooltip) return control;
  return (
    <Tooltip content={label} side={tooltip === true ? "top" : tooltip} describes={false}>
      {control}
    </Tooltip>
  );
}
