import type { ReactNode } from "react";

export function DashboardShell({
  children,
  navigation = [],
}: {
  children: ReactNode;
  navigation?: string[];
}) {
  return (
    <section className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside className="rounded-2xl border p-4">
        <nav className="grid gap-2">
          {navigation.map((item) => (
            <span key={item} className="text-sm text-muted-foreground">
              {item}
            </span>
          ))}
        </nav>
      </aside>
      <main>{children}</main>
    </section>
  );
}
