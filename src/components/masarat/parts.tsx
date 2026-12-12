import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function Section({
  icon,
  title,
  children,
  className,
  action,
}: {
  icon: string;
  title: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <section className={cn("min-w-0 rounded-2xl border bg-card p-4 shadow-soft sm:p-5", className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex min-w-0 items-center gap-2 text-lg font-bold">
          <span aria-hidden="true">{icon}</span>
          <span className="min-w-0">{title}</span>
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
