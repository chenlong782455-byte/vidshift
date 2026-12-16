import type { ReactNode } from "react";

type Cell = string | { text: string; href?: string };
type Row = { cells: Cell[] };
type Table = {
  caption?: string;
  columns: string[];
  rows: Row[];
  lastCheckedAt?: string;
};

function cellText(cell: Cell): string {
  return typeof cell === "string" ? cell : cell.text;
}

export function SectionTable({ table }: { table?: Table | null }): ReactNode {
  if (!table || table.columns.length === 0) return null;
  return (
    <div className="ss-scroll">
      <table className="compare-table">
        {table.caption ? <caption>{table.caption}</caption> : null}
        <thead>
          <tr>
            {table.columns.map((col) => (
              <th key={col} scope="col">{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={i}>
              {row.cells.map((cell, j) => (
                <td key={j} data-label={table.columns[j] ?? ""}>{cellText(cell)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {table.lastCheckedAt ? (
        <p className="table-checked">
          Checked <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>
        </p>
      ) : null}
    </div>
  );
}
