"use client";

import { useEffect } from "react";
import { Icon } from "@/components/ui/icons";

/** Route-level error boundary (public + staff segments under [lang]). */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Details stay client-side; servers log them via console.error in actions.
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col items-center px-4 py-20 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300">
        <Icon name="shield" className="h-8 w-8" />
      </span>
      <h1 className="mt-5 text-2xl font-extrabold text-stone-900 dark:text-white">
        حدث خطأ ما · Something went wrong
      </h1>
      <p className="mt-2 leading-relaxed text-stone-600 dark:text-stone-300">
        حدث خطأ غير متوقع. حاول مرة أخرى، وإذا استمرت المشكلة تواصل مع المدرسة.
        <br />
        An unexpected error occurred. Please try again, or contact the school if it persists.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-amber-500 px-7 py-3 font-extrabold text-stone-950 shadow-lg shadow-amber-500/30 transition-all hover:-translate-y-0.5 hover:bg-amber-400"
      >
        حاول مرة أخرى · Try again
      </button>
    </div>
  );
}
