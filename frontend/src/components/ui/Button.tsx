import Link from "next/link";
import type { ComponentPropsWithRef, MouseEvent, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { buttonBase, buttonDisabled, buttonVariants, controlHeight, type ButtonVariant } from "./controlStyles";
import { Spinner } from "./Spinner";

export type { ButtonVariant } from "./controlStyles";
export type ButtonSize = "sm" | "md" | "lg";

type CommonProps = {
  /** primary (ink) · accent (clay, the one main action of a page) · secondary · ghost · danger (deletes something) */
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Icon after the label, e.g. `<ArrowUpRight />`. Sized and hidden from assistive tech here. */
  icon?: ReactNode;
  /** Icon before the label. */
  leadingIcon?: ReactNode;
  /** Stretch to the container width (mobile CTAs). */
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
};

type LoadingProps = {
  /**
   * The action is running. A spinner covers the label, the width stays the
   * same, the button keeps focus and ignores presses (also Enter in its form).
   */
  loading?: boolean;
  /** Name for screen readers while loading, e.g. "Sending". Defaults to the label. */
  loadingLabel?: string;
};

type ButtonAsButton = CommonProps &
  LoadingProps &
  Omit<ComponentPropsWithRef<"button">, keyof CommonProps | "href"> & { href?: undefined };

type ButtonAsLink = CommonProps & { loading?: undefined; loadingLabel?: undefined } & Omit<
    ComponentPropsWithRef<typeof Link>,
    keyof CommonProps | "href"
  > & { href: string };

export type ButtonProps = ButtonAsButton | ButtonAsLink;

/* Allow longer translated labels to wrap without clipping the touch target. */
const sizes: Record<ButtonSize, string> = {
  sm: "min-h-9 gap-1.5 px-4 py-1 text-small pointer-coarse:min-h-11",
  md: `${controlHeight} gap-2 px-5 py-2 text-small sm:px-6`,
  lg: "min-h-14 gap-2.5 px-6 py-3 text-body sm:px-8",
};

const iconSizes: Record<ButtonSize, string> = {
  sm: "[&>svg]:size-3.5",
  md: "[&>svg]:size-4",
  lg: "[&>svg]:size-[1.125rem]",
};

function Icon({
  size,
  trailing,
  covered,
  children,
}: {
  size: ButtonSize;
  trailing?: boolean;
  covered: boolean;
  children: ReactNode;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 transition-transform",
        iconSizes[size],
        covered && "opacity-0",
        trailing && !covered && "group-hover/button:translate-x-0.5 group-hover/button:-translate-y-0.5",
      )}
    >
      {children}
    </span>
  );
}

/** Stops a press while loading. Also cancels the form submit it would cause. */
function ignorePress(event: MouseEvent) {
  event.preventDefault();
}

/**
 * The one button. Renders a Next `<Link>` when `href` is given, otherwise a
 * `<button type="button">`. For links to other sites use `<ExternalLink>`,
 * for a button that is only an icon use `<IconButton>`.
 */
export function Button(props: ButtonProps) {
  const {
    variant = "primary",
    size = "md",
    icon,
    leadingIcon,
    fullWidth,
    className,
    children,
    loading = false,
    loadingLabel,
    ...rest
  } = props;

  const classes = cn(
    "group/button text-center text-balance",
    buttonBase,
    !loading && buttonDisabled,
    buttonVariants[variant],
    sizes[size],
    fullWidth && "w-full",
    className,
  );
  const content = (
    <>
      {leadingIcon ? (
        <Icon size={size} covered={loading}>
          {leadingIcon}
        </Icon>
      ) : null}
      {/* The label stays in place, unseen, so the width does not change. */}
      <span className={loading ? "opacity-0" : undefined} aria-hidden={loading && loadingLabel ? true : undefined}>
        {children}
      </span>
      {icon ? (
        <Icon size={size} covered={loading} trailing>
          {icon}
        </Icon>
      ) : null}
      {loading ? (
        <span className="absolute inset-0 inline-flex items-center justify-center">
          <Spinner size="sm" />
          {loadingLabel ? <span className="sr-only">{loadingLabel}</span> : null}
        </span>
      ) : null}
    </>
  );

  if (rest.href !== undefined) {
    return (
      <Link {...(rest as Omit<ButtonAsLink, keyof CommonProps | keyof LoadingProps>)} className={classes}>
        {content}
      </Link>
    );
  }

  const { type = "button", disabled, onClick, ...buttonRest } = rest as Omit<
    ButtonAsButton,
    keyof CommonProps | keyof LoadingProps
  >;
  return (
    <button
      type={type}
      {...buttonRest}
      onClick={loading ? ignorePress : onClick}
      /* `disabled` would drop the focus, so `loading` wins over it. */
      disabled={loading ? undefined : disabled}
      aria-disabled={loading ? true : buttonRest["aria-disabled"]}
      aria-busy={loading ? true : buttonRest["aria-busy"]}
      className={classes}
    >
      {content}
    </button>
  );
}
