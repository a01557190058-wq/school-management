import { Icon } from "@/components/ui/icons";

/** Shown when a signed-in staff user lacks the permission for a section. */
export function ForbiddenPanel({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-3xl border border-red-200 bg-red-50 p-8 text-center dark:border-red-900 dark:bg-red-950/30" role="alert">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300">
        <Icon name="shield" className="h-7 w-7" />
      </span>
      <h2 className="mt-4 text-xl font-extrabold text-red-900 dark:text-red-100">{title}</h2>
      <p className="mx-auto mt-2 max-w-md leading-relaxed text-red-800 dark:text-red-200">{body}</p>
    </div>
  );
}
