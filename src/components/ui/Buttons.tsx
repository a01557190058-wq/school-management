import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./icons";

const base =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-3 text-base font-bold transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2";

/** Prominent gold call-to-action — used for every "Apply Now" throughout the site. */
export function ApplyButton({
  href,
  children,
  className,
  withArrow = true,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  withArrow?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        base,
        "bg-amber-500 text-stone-950 shadow-lg shadow-amber-500/30 hover:-translate-y-0.5 hover:bg-amber-400 hover:shadow-xl hover:shadow-amber-400/40 focus-visible:outline-amber-500 active:translate-y-0",
        className,
      )}
    >
      {children}
      {withArrow ? <Icon name="arrow" className="h-5 w-5" /> : null}
    </Link>
  );
}

export function GhostButton({
  href,
  children,
  className,
  tone = "light",
}: {
  href: string;
  children: ReactNode;
  className?: string;
  tone?: "light" | "dark";
}) {
  return (
    <Link
      href={href}
      className={cn(
        base,
        tone === "dark"
          ? "border-2 border-stone-300 text-stone-800 hover:-translate-y-0.5 hover:border-teal-700 hover:text-teal-800 dark:border-stone-600 dark:text-stone-100 dark:hover:border-teal-300 dark:hover:text-teal-200"
          : "border-2 border-white/40 text-white backdrop-blur-sm hover:-translate-y-0.5 hover:border-white hover:bg-white/10 focus-visible:outline-white",
        className,
      )}
    >
      {children}
    </Link>
  );
}
