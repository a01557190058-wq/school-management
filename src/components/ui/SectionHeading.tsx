import { cn } from "@/lib/utils";
import { Reveal } from "./Reveal";

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "center",
  dark = false,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  align?: "center" | "start";
  dark?: boolean;
}) {
  return (
    <Reveal
      className={cn(
        "max-w-2xl",
        align === "center" ? "mx-auto text-center" : "text-start",
      )}
    >
      <p
        className={cn(
          "text-sm font-bold tracking-wide uppercase",
          dark ? "text-amber-300" : "text-teal-700 dark:text-teal-300",
        )}
      >
        {eyebrow}
      </p>
      <h2
        className={cn(
          "mt-2 text-3xl font-extrabold tracking-tight text-balance sm:text-4xl",
          dark ? "text-white" : "text-stone-900 dark:text-white",
        )}
      >
        {title}
      </h2>
      {subtitle ? (
        <p
          className={cn(
            "mt-3 text-base leading-relaxed text-pretty sm:text-lg",
            dark ? "text-teal-50/85" : "text-stone-600 dark:text-stone-300",
          )}
        >
          {subtitle}
        </p>
      ) : null}
    </Reveal>
  );
}
