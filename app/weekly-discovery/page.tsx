import WeeklyDiscoveryClient, { type WeeklyItem } from "./WeeklyDiscoveryClient";
import { dbGetWeeklyDiscoverySnapshot } from "@/lib/data/weekly";
import { getWeeklyDiscoverySettings } from "@/lib/data/weekly-discovery-settings";
import { getCurrentWeeklyPeriod } from "@/lib/data/weekly-period";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { getPublicSiteUrl } from "@/lib/site-url";

export const revalidate = 300;

const SITE_URL = getPublicSiteUrl();
const weeklyDiscoveryUrl = `${SITE_URL}/weekly-discovery`;
const weeklyDiscoveryTitle = "کشف هفتگی رواج؛ محصولات تازه، لانچ‌ها و ترندهای رشد";
const weeklyDiscoveryDescription =
  "محصولات تازه، نیازها و همراهی‌های در حال رشد رواج را بر اساس بازدید و تعامل واقعی این هفته کشف کنید و لانچ‌های تازه را زودتر ببینید.";

function typeLabel(type: WeeklyItem["type"]) {
  if (type === "product") return "محصول";
  if (type === "idea") return "نیاز";
  return "همراهی";
}

function absoluteUrl(value: string | undefined) {
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  return `${SITE_URL}${value.startsWith("/") ? value : `/${value}`}`;
}

function weeklyDiscoveryJsonLd(items: WeeklyItem[]) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${weeklyDiscoveryUrl}#webpage`,
        url: weeklyDiscoveryUrl,
        name: weeklyDiscoveryTitle,
        description: weeklyDiscoveryDescription,
        inLanguage: "fa-IR",
        isPartOf: { "@id": `${SITE_URL}#website` },
        about: { "@id": `${SITE_URL}#organization` },
        mainEntity: { "@id": `${weeklyDiscoveryUrl}#weekly-ranking` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${weeklyDiscoveryUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "رواج", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: weeklyDiscoveryTitle, item: weeklyDiscoveryUrl },
        ],
      },
      {
        "@type": "CollectionPage",
        "@id": `${weeklyDiscoveryUrl}#weekly-ranking`,
        name: "کشف‌های این هفته رواج",
        description: weeklyDiscoveryDescription,
        inLanguage: "fa-IR",
        hasPart: {
          "@type": "ItemList",
          name: "رتبه‌بندی هفتگی رواج",
          numberOfItems: items.length,
          itemListOrder: "https://schema.org/ItemListOrderDescending",
          itemListElement: items.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: absoluteUrl(item.href),
            item: {
              "@type": "CreativeWork",
              name: item.title,
              description: item.description,
              ...(absoluteUrl(item.image) ? { image: absoluteUrl(item.image) } : {}),
              genre: typeLabel(item.type),
              creator: {
                "@type": item.type === "idea" ? "Person" : "Organization",
                name: item.creator,
              },
              interactionStatistic: [
                {
                  "@type": "InteractionCounter",
                  interactionType: { "@type": "ViewAction" },
                  userInteractionCount: item.views,
                },
                {
                  "@type": "InteractionCounter",
                  interactionType: { "@type": "CommentAction" },
                  userInteractionCount: item.comments,
                },
              ],
              additionalProperty: [
                { "@type": "PropertyValue", name: "تعامل هفتگی", value: item.likes },
                { "@type": "PropertyValue", name: "قصد اقدام هفتگی", value: item.buyIntent },
                { "@type": "PropertyValue", name: "امتیاز کشف هفتگی", value: item.score },
              ],
            },
          })),
        },
      },
    ],
  };
}

export default async function WeeklyDiscoveryPage() {
  const period = getCurrentWeeklyPeriod();

  let initialItems: WeeklyItem[] = [];
  let settings = { displayLimit: 10 };
  let initialDisplayLimit = settings.displayLimit;
  let initialError = "";
  let initialDegraded = false;

  try {
    const [snapshot, loadedSettings] = await Promise.all([
      dbGetWeeklyDiscoverySnapshot(),
      getWeeklyDiscoverySettings(),
    ]);

    settings = loadedSettings;
    initialItems = snapshot.primarySourcesAvailable > 0
      ? snapshot.items
      : [];
    initialDisplayLimit = settings.displayLimit;
    initialError = snapshot.primarySourcesAvailable > 0
      ? ""
      : "داده‌های جعبه کشف فعلاً در دسترس نیستند.";
    initialDegraded = snapshot.failedSources.length > 0;
  } catch (error) {
    console.error("Weekly discovery server render failed", { error });
    initialError = "بارگذاری جعبه کشف انجام نشد. دوباره تلاش کن.";
  }

  const visibleInitialItems = initialItems.slice(0, settings.displayLimit);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(weeklyDiscoveryJsonLd(visibleInitialItems)) }}
      />
      <WeeklyDiscoveryClient
        initialItems={initialItems}
        initialDisplayLimit={initialDisplayLimit}
        initialPeriod={period}
        initialError={initialError}
        initialDegraded={initialDegraded}
      />
    </>
  );
}
