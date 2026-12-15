import type { ReactNode } from "react";

export interface MeterRow {
  id: string | number;
  label: ReactNode;
  sublabel?: ReactNode;
  value: number;
  display: ReactNode;
}

/**
 * Part-to-whole as a meter list: name, single-hue bar and figure per row, bars aligned.
 * Each bar is the row's share of the total; the share is printed so nothing relies on bar length alone.
 */
export function MeterList({ rows, emptyText = "No data yet." }: { rows: MeterRow[]; emptyText?: string }) {
  const total = rows.reduce((sum, row) => sum + Math.max(0, row.value), 0);
  if (rows.length === 0 || total === 0) return <p className="py-8 text-center text-sm text-muted">{emptyText}</p>;

  return (
    <ul className="space-y-3.5">
      {rows.map((row) => {
        const share = (Math.max(0, row.value) / total) * 100;
        return (
          <li key={row.id} className="group">
            <div className="mb-1.5 flex items-end justify-between gap-3 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-medium text-ink">{row.label}</span>
                {row.sublabel && <span className="block text-xs text-muted">{row.sublabel}</span>}
              </span>
              <span className="shrink-0 tabular">
                <span className="font-semibold text-ink">{row.display}</span>
                <span className="ml-2 inline-block w-11 text-right text-xs text-muted">{share.toFixed(1)}%</span>
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: "var(--meter-track)" }}>
              <div
                className="h-full rounded-full transition-[width] duration-500 group-hover:brightness-110"
                style={{ width: `${Math.max(share, 1.5)}%`, background: "var(--series-1)" }}
                title={`${share.toFixed(1)}% of total`}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
