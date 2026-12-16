import type { ReactNode } from "react";

type Cell = string | { text: string; href?: string };
type Row = { cells: Cell[]; sourceUrl?: string };
type Table = {
  caption?: string;
  columns: string[];
  rows: Row[];
  lastCheckedAt?: string;
};

function cellText(cell: Cell): string {
  return typeof cell === "string" ? cell : cell.text;
}

function rowSource(row: Row): string {
  const source = row as Row & { sourceUrl?: string };
  return typeof source.sourceUrl === "string" ? source.sourceUrl : "";
}

/** A checked date belongs only on a table of outside data that links its source. */
function checkedSource(table: Table): string {
  if (!table.lastCheckedAt) return "";
  const label = `${table.caption ?? ""} ${table.columns.join(" ")}`;
  const own = /plan|price|example|allowance|vidshift/i.test(label);
  if (own) return "";
  const sources = [...new Set(table.rows.map(rowSource).filter(Boolean))];
  return sources.length === 1 ? sources[0] : "";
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
      {checkedSource(table) ? (
        <p className="table-checked">
          Checked <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>
          {" "}
          <a href={checkedSource(table)}>source</a>
        </p>
      ) : null}
    </div>
  );
}
