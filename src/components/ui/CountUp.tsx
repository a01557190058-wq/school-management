"use client";

import { useEffect, useRef, useState } from "react";

/** Animates a number from 0 to `value` when scrolled into view. Locale-aware digits. */
export function CountUp({
  value,
  suffix = "",
  locale,
  duration = 1400,
}: {
  value: number;
  suffix?: string;
  locale: "ar" | "en";
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let frame = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        observer.disconnect();
        if (reduced) {
          setDisplay(value);
          return;
        }
        const start = performance.now();
        const tick = (now: number) => {
          const progress = Math.min((now - start) / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3);
          setDisplay(Math.round(value * eased));
          if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, duration]);

  const formatted = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US").format(display);

  return (
    <span ref={ref} dir="ltr" className="tabular-nums">
      {formatted}
      {suffix}
    </span>
  );
}
