"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Decides chrome per area: public pages get the marketing header/footer,
 * while /admin and /login render their own shells (sidebar / standalone).
 */
export function SiteChrome({
  header,
  footer,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const segments = pathname.split("/").filter(Boolean);
  const section = segments[1]; // after the locale segment
  const isStandalone = section === "admin" || section === "login";

  if (isStandalone) return <>{children}</>;

  return (
    <>
      {header}
      <main id="main-content" className="flex-1">
        {children}
      </main>
      {footer}
    </>
  );
}
