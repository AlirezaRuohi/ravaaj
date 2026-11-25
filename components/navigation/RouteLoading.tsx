import type { ReactNode } from "react";

type Kind = "dashboard" | "product" | "need" | "campaign" | "list" | "detail" | "services" | "calendar";

function Block({ className }: { className: string }) {
  return <div className={`rounded-xl bg-violet-100/80 motion-safe:animate-pulse ${className}`} />;
}

function Surface({ children }: { children: ReactNode }) {
  return <div className="space-y-4 rounded-3xl border border-violet-100 bg-white p-4 sm:p-6">{children}</div>;
}

export function RouteLoading({ kind, label, embedded = false }: { kind: Kind; label: string; embedded?: boolean }) {
  const isForm = kind === "product" || kind === "need" || kind === "campaign";
  return (
    <section dir="rtl" data-route-loading={kind} aria-busy="true" className={embedded ? "w-full" : "mx-auto w-full max-w-7xl p-4 sm:p-8"}>
      <span role="status" className="sr-only">{label}</span>
      <div className="space-y-5" aria-hidden="true">
        {kind === "calendar" ? (
          <Surface>
            <Block className="mx-auto h-6 w-32" />
            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: 28 }, (_, index) => <Block key={index} className="aspect-square" />)}
            </div>
          </Surface>
        ) : (
          <>
            <Surface>
              <Block className="h-8 w-48 max-w-full" />
              <Block className="h-4 w-80 max-w-full" />
            </Surface>
            {isForm ? (
              <div className={kind === "need" ? "mx-auto max-w-3xl" : "grid gap-4 lg:grid-cols-[2fr_1fr]"}>
                <Surface>
                  <Block className="h-12 w-full" />
                  <div className="grid grid-cols-3 gap-2">
                    {[0, 1, 2].map((step) => <Block key={step} className="h-2 w-full" />)}
                  </div>
                  <Block className="h-4 w-24" />
                  <Block className="h-12 w-full" />
                  <Block className={kind === "need" ? "h-36 w-full" : "h-24 w-full"} />
                  <Block className="h-11 w-28" />
                </Surface>
                {kind !== "need" ? <Surface><Block className="h-32 w-full" /><Block className="h-4 w-28" /></Surface> : null}
              </div>
            ) : kind === "detail" ? (
              <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
                <Surface><Block className="aspect-video w-full" /><Block className="h-4 w-full" /><Block className="h-4 w-3/4" /></Surface>
                <Surface><Block className="h-12 w-full" /><Block className="h-10 w-full" /></Surface>
              </div>
            ) : (
              <>
                <Block className={kind === "dashboard" ? "h-14 w-full" : "h-10 w-56 max-w-full"} />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {[0, 1, 2].map((card) => (
                    <Surface key={card}>
                      <Block className={kind === "dashboard" ? "h-10 w-24" : "aspect-[16/8] w-full"} />
                      <Block className="h-5 w-2/3" />
                      <Block className="h-4 w-full" />
                    </Surface>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
