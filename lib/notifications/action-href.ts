/** Only explicit, same-site links qualify as notification actions. */
export function safeNotificationActionHref(value: string | null | undefined) {
  const href = value?.trim();
  if (!href || !href.startsWith("/") || href.startsWith("//") || href.includes("\\")) return null;
  if ([...href].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) return null;
  return href;
}
