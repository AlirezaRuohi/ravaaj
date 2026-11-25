export function scheduleAdminServiceRefresh(refresh: (signal: AbortSignal) => Promise<void>) {
  const controller = new AbortController();
  const timer = setTimeout(() => void refresh(controller.signal), 0);

  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}
