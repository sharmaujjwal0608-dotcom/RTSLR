import type { ReactNode } from "react";
import "./marketing.css";

export type InfoColumn<Key extends string> = { id: Key; header: string };

export type InfoTableProps<Key extends string> = {
  /** What the table shows, for screen readers. A heading above it says the same to everyone else. */
  caption: string;
  /** The first column names the row. */
  columns: readonly InfoColumn<Key>[];
  rows: readonly Record<Key, ReactNode>[];
};

/**
 * A table of facts in sentences. From 768 px it is a table; below that every row becomes a short list, with the
 * column name above each value, so nothing scrolls sideways.
 */
export function InfoTable<Key extends string>({ caption, columns, rows }: InfoTableProps<Key>) {
  const [first, ...rest] = columns;
  return (
    <table className="info-table">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          {columns.map((column) => <th key={column.id} scope="col">{column.header}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index}>
            <th scope="row">{row[first.id]}</th>
            {rest.map((column) => <td key={column.id} data-label={column.header}>{row[column.id]}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
