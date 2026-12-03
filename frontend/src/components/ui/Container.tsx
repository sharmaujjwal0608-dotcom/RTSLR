import type { ComponentPropsWithoutRef, ElementType } from "react";
import { cn } from "@/lib/cn";

export type ContainerSize = "reading" | "narrow" | "page" | "wide";

const sizes: Record<ContainerSize, string> = {
  reading: "max-w-reading",
  narrow: "max-w-narrow",
  page: "max-w-page",
  wide: "max-w-page",
};

export type ContainerProps = Omit<ComponentPropsWithoutRef<"div">, "className"> & {
  /** Reading and narrow constrain prose. Page and wide share the site grid. */
  size?: ContainerSize;
  as?: ElementType;
  className?: string;
};

/** Centred column with the shared page gutter. Every page section sits in one. */
export function Container({ size = "page", as: Tag = "div", className, ...rest }: ContainerProps) {
  return <Tag className={cn("page-container mx-auto w-full px-gutter", sizes[size], className)} {...rest} />;
}
