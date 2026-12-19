export function StatCard({ label, valueNote }: { label: string; valueNote: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
      <p className="text-sm text-zinc-500">{label}</p>
      <p className="mt-2 text-3xl font-bold" dir="ltr">
        —
      </p>
      <p className="mt-1 text-xs text-zinc-500">{valueNote}</p>
    </div>
  );
}
