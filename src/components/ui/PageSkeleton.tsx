/** Generic route loading skeleton (aria-busy, decorative). */
export function PageSkeleton() {
  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-6xl animate-pulse px-4 py-12 sm:px-6">
      <div className="h-9 w-56 rounded-xl bg-stone-200 dark:bg-stone-800" />
      <div className="mt-3 h-5 w-96 max-w-full rounded-lg bg-stone-200/70 dark:bg-stone-800/70" />
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 rounded-3xl bg-stone-200/70 dark:bg-stone-800/70" />
        ))}
      </div>
      <div className="mt-6 h-72 rounded-3xl bg-stone-200/50 dark:bg-stone-800/50" />
    </div>
  );
}
