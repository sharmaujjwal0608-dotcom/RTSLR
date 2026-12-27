import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ScrollRegion } from "./ScrollRegion";

export type TableColumn<Row> = {
  /** Unique within the table. */
  id: string;
  header: ReactNode;
  cell: (row: Row) => ReactNode;
  /** This column names the row (a sign, a dataset). Its cells become row headers. One per table. */
  rowHeader?: boolean;
  /** "end" for numbers that are compared down the column. */
  align?: "start" | "end";
  /** Fixed-width figures, ids and paths. */
  mono?: boolean;
  /** Layout only, e.g. "min-w-48". */
  className?: string;
};

export type TableProps<Row> = {
  /** What the table shows. Also names the scroll region. */
  caption: string;
  /** Keep the caption for screen readers only, when a heading right above says the same. */
  hideCaption?: boolean;
  columns: readonly TableColumn<Row>[];
  rows: readonly Row[];
  getRowKey: (row: Row, index: number) => string | number;
  /** Shown in place of the rows when there are none. */
  emptyText?: ReactNode;
  className?: string;
};

/**
 * A data table with a caption and real header cells. On a narrow screen it
 * scrolls inside its own region. For a table with merged cells write a plain
 * `<table>` inside `<ScrollRegion>`.
 */
export function Table<Row>({
  caption,
  hideCaption = false,
  columns,
  rows,
  getRowKey,
  emptyText,
  className,
}: TableProps<Row>) {
  const cellClass = (column: TableColumn<Row>) =>
    cn("px-4 py-3", column.align === "end" && "text-right", column.className);

  return (
    <ScrollRegion label={caption} className={className}>
      <table className="w-full border-collapse text-left text-small">
        <caption className={hideCaption ? "sr-only" : "border-b border-line px-4 py-3 text-left text-caption text-muted"}>
          {caption}
        </caption>
        <thead>
          <tr className="border-b border-line-strong">
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                className={cn(cellClass(column), "align-bottom text-caption font-semibold text-ink")}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.length === 0 && emptyText ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-6 text-muted">
                {emptyText}
              </td>
            </tr>
          ) : null}
          {rows.map((row, index) => (
            <tr key={getRowKey(row, index)}>
              {columns.map((column) =>
                column.rowHeader ? (
                  <th
                    key={column.id}
                    scope="row"
                    className={cn(cellClass(column), "text-left align-top font-semibold text-ink", column.mono && "font-mono")}
                  >
                    {column.cell(row)}
                  </th>
                ) : (
                  <td key={column.id} className={cn(cellClass(column), "align-top text-ink", column.mono && "font-mono")}>
                    {column.cell(row)}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  );
}
