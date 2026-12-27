import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type StatTileProps = {
  /** What was counted or measured. */
  label: ReactNode;
  value: ReactNode;
  /** Smaller, after the value, e.g. "ms" or "of 24". */
  unit?: ReactNode;
  /** Where the number comes from or what it covers. */
  detail?: ReactNode;
  className?: string;
};

/**
 * One figure worth seeing at a glance. Goes inside
 * `<DefinitionList layout="tiles">`. It cannot be clicked, so it has no hover
 * look. Every number needs a source: say it in `detail` or beside the group.
 */
export function StatTile({ label, value, unit, detail, className }: StatTileProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1 border-t border-line-strong pt-3", className)}>
      <dt className="text-caption text-muted">{label}</dt>
      <dd className="flex min-w-0 flex-col gap-1">
        <span className="flex flex-wrap items-baseline gap-x-1.5 text-ink">
          <span className="text-h3 wrap-anywhere">{value}</span>
          {unit ? <span className="text-small text-muted">{unit}</span> : null}
        </span>
        {detail ? <span className="text-caption text-muted">{detail}</span> : null}
      </dd>
    </div>
  );
}
