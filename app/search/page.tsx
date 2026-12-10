import type { Metadata } from "next";
import { publicListingIndexMetadata } from "@/lib/seo/indexing-policy";
import RavajSearchPage from "@/components/ravaj-search-page";
import { dbListPublicSearchPage } from "@/lib/data/public-search";
import { cleanPublicSearchParams } from "@/lib/search/query-params";

export const metadata: Metadata = {
  title: "جست‌وجوی استارتاپ‌ها، محصولات دیجیتال و نیازها | رواج",
  description: "در رواج میان استارتاپ‌ها، محصولات دیجیتال ایرانی، نیازهای بازار و فرصت‌های همراهی جست‌وجو کن.",
  ...publicListingIndexMetadata("/search"),
};

type SearchPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const cleanedParams = cleanPublicSearchParams(params);

  const firstPage = await dbListPublicSearchPage({ ...cleanedParams, page: 1, pageSize: 60 });
  return (
    <RavajSearchPage
      items={firstPage.items}
      searchPageInfo={{
        page: firstPage.page,
        pageSize: firstPage.pageSize,
        hasMore: firstPage.hasMore,
        totals: firstPage.totals,
      }}
      searchParams={cleanedParams}
      bannerImageSrc="/images/search-banner.webp"
    />
  );
}
