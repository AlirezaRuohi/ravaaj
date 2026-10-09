export const PRODUCTS_PATH = "/products";
export const PRODUCTS_OG_IMAGE = "/images/og/products.png";

export const PRODUCTS_PAGE_TITLE =
  "محصولات دیجیتال ایرانی | کشف محصولات دیجیتال ایران — رواج";

export const PRODUCTS_PAGE_DESCRIPTION =
  "محصولات دیجیتال ایرانی، ابزارها و اپلیکیشن‌های تازه را در رواج کشف کنید؛ با سیگنال‌های واقعی جامعه و مسیر معرفی، لانچ، بازخورد و رشد محصول.";

export const PRODUCTS_KEYWORDS = [
  "رواج",
  "محصولات دیجیتال ایرانی",
  "محصولات دیجیتال ایران",
  "کشف محصولات دیجیتال",
  "محصولات تازه",
  "معرفی محصول",
  "لانچ محصول",
] as const;

export const PRODUCTS_FAQS = [
  {
    question: "رواج چه نوع محصولاتی را برای کشف نمایش می‌دهد؟",
    answer:
      "در رواج می‌توان محصولات دیجیتال ایرانی مانند وب‌سایت‌ها، اپلیکیشن‌ها و ابزارهای دیجیتال را در کنار محصولات فیزیکی و خدمات تازه کشف کرد. فهرست با سیگنال‌هایی مثل حمایت، رأی، گفت‌وگو و وضعیت رشد محصول همراه است.",
  },
  {
    question: "چطور می‌توانم محصولم را در رواج معرفی و لانچ کنم؟",
    answer:
      "سازنده‌ها می‌توانند محصول را در رواج معرفی کنند و برای مسیر لانچ از اعتبارسنجی ایده و پیش‌لانچ تا جذب کاربران اولیه، بازخورد و رشد از امکانات مرتبط رواج استفاده کنند.",
  },
  {
    question: "کشف محصول در رواج چه تفاوتی با یک فهرست ساده دارد؟",
    answer:
      "رواج فقط مجموعه‌ای از لینک‌ها نیست؛ نیازهای واقعی، محصولات، بازخورد جامعه و همراهی با سازنده‌ها را کنار هم قرار می‌دهد تا کشف محصول به سیگنال قابل‌استفاده برای تصمیم‌گیری و رشد تبدیل شود.",
  },
  {
    question: "محصولات تازه و ترند را از کجا دنبال کنم؟",
    answer:
      "صفحه کشف هفتگی رواج برای مرور محصولات تازه و روندهای قابل‌توجه ساخته شده و مکمل فهرست اصلی محصولات است.",
  },
] as const;

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");

export const productsCollectionStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": ["WebPage", "CollectionPage"],
      "@id": `${SITE_URL}${PRODUCTS_PATH}#webpage`,
      url: `${SITE_URL}${PRODUCTS_PATH}`,
      name: PRODUCTS_PAGE_TITLE,
      description: PRODUCTS_PAGE_DESCRIPTION,
      inLanguage: "fa-IR",
      isPartOf: {
        "@type": "WebSite",
        "@id": `${SITE_URL}#website`,
        name: "رواج",
        url: SITE_URL,
      },
      about: [
        { "@type": "Thing", name: "محصولات دیجیتال ایرانی" },
        { "@type": "Thing", name: "کشف محصولات دیجیتال" },
        { "@type": "Thing", name: "معرفی و لانچ محصول" },
        { "@type": "Thing", name: "رشد محصول و بازخورد کاربران" },
      ],
      keywords: PRODUCTS_KEYWORDS.join(", "),
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}${PRODUCTS_PATH}#faq`,
      inLanguage: "fa-IR",
      mainEntity: PRODUCTS_FAQS.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${SITE_URL}${PRODUCTS_PATH}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "رواج", item: SITE_URL },
        {
          "@type": "ListItem",
          position: 2,
          name: "محصولات",
          item: `${SITE_URL}${PRODUCTS_PATH}`,
        },
      ],
    },
  ],
};

export function withProductsItemList(products: ReadonlyArray<{ name: string; slug: string }>) {
  if (products.length === 0) return productsCollectionStructuredData;

  return {
    ...productsCollectionStructuredData,
    "@graph": productsCollectionStructuredData["@graph"].map((node) =>
      node["@id"] === `${SITE_URL}${PRODUCTS_PATH}#webpage`
        ? {
            ...node,
            breadcrumb: { "@id": `${SITE_URL}${PRODUCTS_PATH}#breadcrumb` },
            mainEntity: {
              "@type": "ItemList",
              "@id": `${SITE_URL}${PRODUCTS_PATH}#products`,
              numberOfItems: products.length,
              itemListElement: products.map((product, index) => {
                const url = `${SITE_URL}${PRODUCTS_PATH}/${encodeURIComponent(product.slug)}`;
                return {
                  "@type": "ListItem",
                  position: index + 1,
                  item: {
                    "@type": "Product",
                    "@id": `${url}#product`,
                    name: product.name,
                    url,
                  },
                };
              }),
            },
          }
        : node,
    ),
  };
}
