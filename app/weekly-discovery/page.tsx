import WeeklyDiscoveryClient, { type WeeklyItem } from "./WeeklyDiscoveryClient";
import { dbGetWeeklyDiscoverySnapshot } from "@/lib/data/weekly";
import { getWeeklyDiscoverySettings } from "@/lib/data/weekly-discovery-settings";
import { getCurrentWeeklyPeriod } from "@/lib/data/weekly-period";
import { serializeJsonLd } from "@/lib/seo/json-ld";

export const revalidate = 300;

const weeklyDiscoveryUrl = "https://rawag.ir/weekly-discovery";
const weeklyDiscoveryTitle = "جعبه کشف هفتگی رواج";
const weeklyDiscoveryDescription =
  "کشف‌های این هفته رواج؛ رتبه‌بندی واقعی محصول‌ها، نیازها و همراهی‌ها بر اساس بازدید و تعامل ثبت‌شده در همین هفته.";

function typeLabel(type: WeeklyItem["type"]) {
  if (type === "product") return "محصول";
  if (type === "idea") return "نیاز";
  return "همراهی";
}

function absoluteUrl(value: string | undefined) {
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  return `https://rawag.ir${value.startsWith("/") ? value : `/${value}`}`;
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
        isPartOf: {
          "@type": "WebSite",
          "@id": "https://rawag.ir/#website",
          name: "رواج",
          url: "https://rawag.ir/",
        },
        mainEntity: { "@id": `${weeklyDiscoveryUrl}#weekly-ranking` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${weeklyDiscoveryUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "رواج", item: "https://rawag.ir/" },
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

  try {
    const [snapshot, settings] = await Promise.all([
      dbGetWeeklyDiscoverySnapshot(),
      getWeeklyDiscoverySettings(),
    ]);

    const initialItems = snapshot.primarySourcesAvailable > 0
      ? snapshot.items
      : [];
    const visibleInitialItems = initialItems.slice(0, settings.displayLimit);
    const initialError = snapshot.primarySourcesAvailable > 0
      ? ""
      : "داده‌های جعبه کشف فعلاً در دسترس نیستند.";

    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(weeklyDiscoveryJsonLd(visibleInitialItems)) }}
        />
        <WeeklyDiscoveryClient
          initialItems={initialItems}
          initialDisplayLimit={settings.displayLimit}
          initialPeriod={period}
          initialError={initialError}
          initialDegraded={snapshot.failedSources.length > 0}
        />
      </>
    );
  } catch (error) {
    console.error("Weekly discovery server render failed", { error });
    return (
      <WeeklyDiscoveryClient
        initialItems={[]}
        initialDisplayLimit={10}
        initialPeriod={period}
        initialError="بارگذاری جعبه کشف انجام نشد. دوباره تلاش کن."
        initialDegraded={false}
      />
    );
  }
}
