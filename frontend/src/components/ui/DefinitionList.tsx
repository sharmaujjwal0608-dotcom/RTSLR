import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type DefinitionListProps = {
  /** rows: `<DataRow>` items between hairlines (default). tiles: `<StatTile>` items in a grid. */
  layout?: "rows" | "tiles";
  /** Names the list when no heading stands above it. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
  children: ReactNode;
};

/** Pairs of a name and a value. Holds only `<DataRow>` or only `<StatTile>` items. */
export function DefinitionList({ layout = "rows", className, children, ...rest }: DefinitionListProps) {
  return (
    <dl
      {...rest}
      className={cn(
        layout === "rows"
          ? "divide-y divide-line border-y border-line"
          : "grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4",
        className,
      )}
    >
      {children}
    </dl>
  );
}

export type DataRowProps = {
  label: ReactNode;
  value: ReactNode;
  /** Smaller line under the value. */
  detail?: ReactNode;
  /** Ids, paths and versions. */
  mono?: boolean;
  className?: string;
};

/** One name and its value on a line; under each other on a phone. */
export function DataRow({ label, value, detail, mono = false, className }: DataRowProps) {
  return (
    <div className={cn("flex flex-col gap-1 py-3 text-small sm:flex-row sm:items-baseline sm:justify-between sm:gap-6", className)}>
      <dt className="text-muted">{label}</dt>
      <dd className="flex min-w-0 flex-col sm:items-end sm:text-right">
        <span className={cn("max-w-full font-semibold wrap-anywhere text-ink", mono && "font-mono")}>{value}</span>
        {detail ? <span className="text-caption text-muted">{detail}</span> : null}
      </dd>
    </div>
  );
}
