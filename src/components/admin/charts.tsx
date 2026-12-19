/** Server-rendered charts (no client JS): accessible bars with native titles. */

export function ApplicationsBarChart({
  data,
}: {
  data: Array<{ label: string; value: number }>;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div>
      <div className="flex h-48 items-end gap-1.5 sm:gap-2.5" role="img" aria-label={data.map((d) => `${d.label}: ${d.value}`).join(", ")}>
        {data.map((point) => (
          <div key={point.label} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5 self-stretch">
            <span className="text-xs font-extrabold text-teal-800 dark:text-teal-200">{point.value || ""}</span>
            <div
              title={`${point.label}: ${point.value}`}
              className="w-full max-w-10 rounded-t-lg bg-gradient-to-t from-teal-700 to-teal-500 transition-all duration-500 hover:from-amber-600 hover:to-amber-400 dark:from-teal-500 dark:to-teal-300"
              style={{ height: `${Math.max((point.value / max) * 100, point.value > 0 ? 4 : 1.5)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5 sm:gap-2.5" aria-hidden="true">
        {data.map((point, i) => (
          <span key={point.label} className="min-w-0 flex-1 truncate text-center text-[10px] font-semibold text-stone-500 sm:text-xs dark:text-stone-400">
            {i % 2 === 0 || data.length <= 8 ? point.label : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

export function HorizontalBars({
  rows,
}: {
  rows: Array<{ label: string; value: number }>;
}) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.label} className="flex items-center gap-3">
          <span className="w-28 shrink-0 truncate text-sm font-bold text-stone-700 dark:text-stone-200">
            {row.label}
          </span>
          <span className="h-4 flex-1 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800" role="img" aria-label={`${row.label}: ${row.value}`}>
            <span
              className="block h-full rounded-full bg-gradient-to-l from-amber-400 to-teal-600 transition-all duration-700"
              style={{ width: `${Math.max((row.value / max) * 100, row.value > 0 ? 2 : 0)}%` }}
            />
          </span>
          <span className="w-10 shrink-0 text-end text-sm font-extrabold text-teal-800 tabular-nums dark:text-teal-200">
            {row.value}
          </span>
        </li>
      ))}
    </ul>
  );
}
