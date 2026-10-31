const LEGACY_EMAIL_DOMAIN_PATTERN = /@(?:www\.)?rawag\.ir\b/gi;

export function normalizeRavaajEmailAddress(value: string): string {
  return value.trim().replace(LEGACY_EMAIL_DOMAIN_PATTERN, "@ravaaj.ir");
}

export function normalizeRavaajEmailSender(value: string): string {
  const sender = value.trim();
  const match = sender.match(/<([^<>]+)>/);
  if (!match || match.index === undefined) return normalizeRavaajEmailAddress(sender);
  const normalizedAddress = normalizeRavaajEmailAddress(match[1]);
  return `${sender.slice(0, match.index)}<${normalizedAddress}>${sender.slice(match.index + match[0].length)}`;
}

export function normalizeRavaajMailtoSubject(value: string): string {
  const subject = value.trim();
  if (!subject.toLowerCase().startsWith("mailto:")) return subject;
  return `mailto:${normalizeRavaajEmailAddress(subject.slice(7))}`;
}

export function getRavaajSupportEmailAddress(): string {
  return normalizeRavaajEmailAddress(process.env.SUPPORT_EMAIL_ADDRESS?.trim() || "support@ravaaj.ir");
}
