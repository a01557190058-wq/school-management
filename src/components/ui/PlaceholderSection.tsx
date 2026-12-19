interface PlaceholderSectionProps {
  title: string;
  description: string;
  emptyTitle: string;
  emptyBody: string;
  nextStepsTitle: string;
  nextSteps: string[];
}

/** Shared skeleton for feature pages whose data layer lands in the next step. */
export function PlaceholderSection({
  title,
  description,
  emptyTitle,
  emptyBody,
  nextStepsTitle,
  nextSteps,
}: PlaceholderSectionProps) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 max-w-2xl text-zinc-600 dark:text-zinc-300">{description}</p>

      <div className="mt-8 rounded-2xl border border-dashed border-zinc-300 p-6 dark:border-zinc-700">
        <h2 className="font-semibold">{emptyTitle}</h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">{emptyBody}</p>
      </div>

      <h2 className="mt-8 font-semibold">{nextStepsTitle}</h2>
      <ol className="mt-2 list-decimal space-y-1 ps-6 text-sm text-zinc-600 dark:text-zinc-300">
        {nextSteps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </div>
  );
}
