'use client';

interface DataTableProps {
  headers: string[];
  rows: Record<string, string>[];
  /** Renders a cell; defaults to the raw value. */
  renderCell?: (header: string, value: string) => React.ReactNode;
  maxHeightClass?: string;
}

/**
 * Reusable table: sticky header, horizontal + vertical scrolling,
 * responsive down to small screens.
 */
export function DataTable({ headers, rows, renderCell, maxHeightClass = 'max-h-[26rem]' }: DataTableProps) {
  return (
    <div className={`overflow-auto rounded-xl border border-zinc-200 ${maxHeightClass}`}>
      <table className="min-w-full border-separate border-spacing-0 text-left text-sm">
        <thead>
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                className="sticky top-0 z-10 whitespace-nowrap border-b border-zinc-200 bg-zinc-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-zinc-500"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="group">
              {headers.map((header) => {
                const value = row[header] ?? '';
                return (
                  <td
                    key={header}
                    title={value}
                    className="max-w-64 truncate whitespace-nowrap border-b border-zinc-100 bg-white px-4 py-2.5 text-zinc-700 group-hover:bg-orange-50/40"
                  >
                    {renderCell ? renderCell(header, value) : value || <span className="text-zinc-300">—</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
