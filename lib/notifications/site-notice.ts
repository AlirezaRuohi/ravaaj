export type SiteNoticeTone = "info" | "warning" | "maintenance";
export type SiteNoticeAudience = "all" | "signed_in" | "guests";

export type SiteNoticeInput = {
  enabled: boolean;
  title: string;
  body: string;
  tone: SiteNoticeTone;
  audience: SiteNoticeAudience;
  startsAt: string | null;
  endsAt: string | null;
  dismissible: boolean;
};

export type SiteNotice = SiteNoticeInput & { updatedAt: string };

export const EMPTY_SITE_NOTICE: SiteNoticeInput = {
  enabled: false,
  title: "",
  body: "",
  tone: "maintenance",
  audience: "all",
  startsAt: null,
  endsAt: null,
  dismissible: false,
};

function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function parseTime(value: unknown): string | null | undefined {
  if (value === null || value === "") return null;
  if (typeof value !== "string" || !/T\d{2}:\d{2}/.test(value) || !/(Z|[+-]\d{2}:\d{2})$/.test(value)) return undefined;
  const time = new Date(value);
  return Number.isFinite(time.getTime()) ? time.toISOString() : undefined;
}

export function validateSiteNotice(value: unknown):
  | { ok: true; data: SiteNoticeInput }
  | { ok: false; error: string } {
  const row = object(value);
  if (!row) return { ok: false, error: "اطلاعات اطلاعیه معتبر نیست." };
  if (typeof row.enabled !== "boolean" || typeof row.dismissible !== "boolean") {
    return { ok: false, error: "وضعیت نمایش اطلاعیه معتبر نیست." };
  }
  if (typeof row.title !== "string" || typeof row.body !== "string") {
    return { ok: false, error: "عنوان و متن اطلاعیه باید متنی باشند." };
  }
  const title = row.title.trim();
  const body = row.body.trim();
  if (title.length > 120 || body.length > 1500 || (row.enabled && (title.length < 3 || body.length < 3))) {
    return { ok: false, error: "عنوان (۳ تا ۱۲۰ کاراکتر) و متن (۳ تا ۱۵۰۰ کاراکتر) را کامل کن." };
  }
  if (row.tone !== "info" && row.tone !== "warning" && row.tone !== "maintenance") {
    return { ok: false, error: "نوع اطلاعیه معتبر نیست." };
  }
  if (row.audience !== "all" && row.audience !== "signed_in" && row.audience !== "guests") {
    return { ok: false, error: "مخاطبان اطلاعیه معتبر نیستند." };
  }
  const startsAt = parseTime(row.startsAt);
  const endsAt = parseTime(row.endsAt);
  if (startsAt === undefined || endsAt === undefined) {
    return { ok: false, error: "زمان‌ها باید معتبر و دارای منطقه زمانی باشند." };
  }
  if (row.enabled && row.tone === "maintenance" && !endsAt) {
    return { ok: false, error: "برای اطلاعیه تعمیرات، زمان پایان را مشخص کن." };
  }
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    return { ok: false, error: "زمان پایان باید بعد از زمان شروع باشد." };
  }
  return {
    ok: true,
    data: {
      enabled: row.enabled,
      title,
      body,
      tone: row.tone,
      audience: row.audience,
      startsAt,
      endsAt,
      dismissible: row.dismissible,
    },
  };
}

export function readStoredSiteNotice(value: unknown, updatedAt: Date): SiteNotice | null {
  const parsed = validateSiteNotice(value);
  return parsed.ok ? { ...parsed.data, updatedAt: updatedAt.toISOString() } : null;
}

export function isSiteNoticeVisible(notice: SiteNoticeInput, signedIn: boolean, now = Date.now()): boolean {
  if (!notice.enabled) return false;
  if (notice.startsAt && Date.parse(notice.startsAt) > now) return false;
  if (notice.endsAt && Date.parse(notice.endsAt) <= now) return false;
  if (notice.audience === "signed_in" && !signedIn) return false;
  if (notice.audience === "guests" && signedIn) return false;
  return true;
}
