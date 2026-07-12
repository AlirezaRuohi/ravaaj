import { reportOperationalError } from "@/lib/observability/operations";

export async function register() {
  // Next.js این فایل را یک‌بار هنگام آغاز هر Runtime بارگذاری می‌کند.
}

export async function onRequestError(
  error: unknown,
  request: { path?: string; method?: string },
  context: { routePath?: string; routerKind?: string; routeType?: string; renderSource?: string },
) {
  await reportOperationalError("next:request", error, {
    path: request.path ?? context.routePath ?? "unknown",
    method: request.method ?? "unknown",
    routerKind: context.routerKind ?? "unknown",
    routeType: context.routeType ?? "unknown",
    renderSource: context.renderSource ?? "unknown",
  });
}
