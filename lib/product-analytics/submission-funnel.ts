import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

const DAY_MS = 86_400_000;
export const SUBMISSION_STAGE_LABELS = ["اطلاعات پایه", "جزئیات", "رسانه", "بازبینی و انتشار"] as const;
export const SUBMISSION_EVENT_LABELS = {
  entry_clicked: "کلیک روی معرفی محصول",
  form_started: "شروع فرم",
  draft_saved: "ذخیرهٔ پیش‌نویس",
  draft_resumed: "ادامهٔ پیش‌نویس",
  submit_attempted: "تلاش برای ارسال",
  submitted: "ارسال موفق",
} as const;

const blockerLabels = {
  name: "نام محصول", kind: "نوع محصول", category: "دسته‌بندی", tags: "برچسب‌ها",
  tagline: "شعار محصول", shortDescription: "توضیح کوتاه", description: "معرفی محصول",
  stage: "مرحلهٔ محصول", coverImageUrl: "تصویر کاور", galleryUrls: "تصاویر گالری",
  email: "ایمیل", website: "وب‌سایت", demoUrl: "لینک دمو", purchaseUrl: "لینک خرید",
  socialUrl: "لینک شبکهٔ اجتماعی", badges: "نشان‌ها", acceptedTerms: "تأیید شرایط",
  scheduledAt: "زمان انتشار", slug: "شناسهٔ صفحه", phone: "شماره تماس",
  videoUrl: "لینک ویدیو", iconImageUrl: "آیکون", features: "ویژگی‌ها",
  suitableFor: "مخاطبان هدف", faq: "پرسش‌های متداول", documents: "مستندات",
  price: "قیمت", priceNote: "یادداشت قیمت", problem: "صورت مسئله", solution: "راه‌حل",
  competitiveAdvantage: "مزیت رقابتی", businessModel: "مدل کسب‌وکار", targetMarkets: "بازار هدف",
  relatedLinks: "لینک‌های مرتبط", notes: "یادداشت تکمیلی", socialNetwork: "شبکهٔ اجتماعی",
  platform: "پلتفرم", language: "زبان", accessModel: "نوع دسترسی", launchAt: "زمان عرضه",
  telegram: "تلگرام", relatedProducts: "محصولات مرتبط",
} as const;

type AggregateRow = { metric: string; key: string; quantity: bigint };

// Only parse timestamps the form can write. Check the calendar day before casting, so
// malformed historical JSON cannot break the admin page. The branch/DB port needs no migration.
function timestamp(value: Prisma.Sql) {
  return Prisma.sql`
    CASE WHEN ${value} ~ '^[1-9][0-9]{3}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9][.][0-9]{3}Z$'
      THEN CASE WHEN substring(${value},9,2)::int <= extract(day from (
          make_date(substring(${value},1,4)::int, substring(${value},6,2)::int, 1)
          + interval '1 month' - interval '1 day'
        )) THEN ${value}::timestamptz END
    END`;
}

export async function getProductSubmissionFunnel(asOf = new Date()) {
  const from = new Date(asOf.getTime() - 30 * DAY_MS);
  const matureCutoff = new Date(asOf.getTime() - 7 * DAY_MS);
  const rows = await prisma.$queryRaw<AggregateRow[]>`
    WITH events AS (
      SELECT "eventType", "sessionKey", metadata
      FROM analytics_events
      WHERE source = 'product_submission_form'
        AND "entityType" IS NULL AND "entityId" IS NULL
        AND "sessionKey" IS NOT NULL
        AND metadata->>'mode' IN ('create', 'draft')
        AND "createdAt" >= (${from}::timestamptz AT TIME ZONE 'UTC')
        AND "createdAt" < (${asOf}::timestamptz AT TIME ZONE 'UTC')
        AND "eventType" IN (
          'entry_clicked','form_started','step_viewed','draft_resumed','draft_saved',
          'submit_attempted','validation_blocked','submitted'
        )
    ), draft_candidates AS (
      SELECT metadata->>'firstSavedAsDraftAt' AS draft_at,
             metadata->>'submittedFromDraftAt' AS sent_at
      FROM products
      WHERE metadata->>'firstSavedAsDraftAt' >= ${from.toISOString()}
        AND metadata->>'firstSavedAsDraftAt' <= ${matureCutoff.toISOString()}
    ), cohort AS (
      SELECT ${timestamp(Prisma.sql`draft_at`)} AS draft_at,
             ${timestamp(Prisma.sql`sent_at`)} AS sent_at
      FROM draft_candidates
    )
    SELECT 'event'::text AS metric, "eventType" AS key, count(DISTINCT "sessionKey") AS quantity
    FROM events
    WHERE "eventType" NOT IN ('step_viewed','validation_blocked')
    GROUP BY "eventType"
    UNION ALL
    SELECT 'entry', 'reached', count(DISTINCT form."sessionKey")
    FROM events AS form
    JOIN events AS entry ON entry."sessionKey" = form."sessionKey"
    WHERE entry."eventType" = 'entry_clicked' AND form."eventType" = 'form_started'
    UNION ALL
    SELECT 'entry', 'submitted', count(DISTINCT form."sessionKey")
    FROM events AS form
    JOIN events AS entry ON entry."sessionKey" = form."sessionKey"
    WHERE entry."eventType" = 'entry_clicked' AND form."eventType" = 'submitted'
    UNION ALL
    SELECT 'step', metadata->>'step', count(DISTINCT "sessionKey")
    FROM events WHERE "eventType" = 'step_viewed' AND metadata->>'step' IN ('0','1','2','3')
    GROUP BY metadata->>'step'
    UNION ALL
    SELECT 'blocker', blocker.field, count(DISTINCT "sessionKey")
    FROM events
    CROSS JOIN LATERAL jsonb_array_elements_text(
      CASE WHEN jsonb_typeof(metadata->'fields') = 'array' THEN metadata->'fields' ELSE '[]'::jsonb END
    ) AS blocker(field)
    WHERE "eventType" = 'validation_blocked' AND blocker.field IN (${Prisma.join(Object.keys(blockerLabels))})
    GROUP BY blocker.field
    UNION ALL
    SELECT 'cohort', 'mature', count(*) FROM cohort WHERE draft_at IS NOT NULL
    UNION ALL
    SELECT 'cohort', 'submitted', count(*) FROM cohort
    WHERE sent_at >= draft_at AND sent_at <= draft_at + interval '168 hours'
  `;

  const count = (metric: string, key: string) =>
    Number(rows.find((row) => row.metric === metric && row.key === key)?.quantity ?? 0);
  const matureDrafts = count("cohort", "mature");
  const submittedInSevenDays = count("cohort", "submitted");
  const events = Object.entries(SUBMISSION_EVENT_LABELS).map(([key, label]) =>
    ({ key, label, count: count("event", key) }));
  const steps = SUBMISSION_STAGE_LABELS.map((label, index) =>
    ({ label, count: count("step", String(index)) }));
  const blockers = Object.entries(blockerLabels)
    .map(([key, label]) => ({ key, label, count: count("blocker", key) }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return {
    events, steps, blockers, matureDrafts, submittedInSevenDays,
    entry: { clicked: count("event", "entry_clicked"), reached: count("entry", "reached"), submitted: count("entry", "submitted") },
    conversion: matureDrafts > 0 ? submittedInSevenDays / matureDrafts : null,
    hasSessionData: events.some((row) => row.count > 0) || steps.some((row) => row.count > 0) || blockers.length > 0,
  };
}
