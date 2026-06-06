import RavajSearchPage from "@/components/ravaj-search-page";
import { ravajSearchItems } from "@/data/ravaj-search-data";
import type { SearchParamsShape } from "@/lib/search-types";

type SearchPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function cleanSearchParams(params?: Record<string, string | string[] | undefined>): SearchParamsShape {
  const pick = (key: string) => {
    const value = params?.[key];
    return Array.isArray(value) ? value[0] : value;
  };

  return {
    q: pick("q"),
    category: pick("category") as SearchParamsShape["category"],
    sort: pick("sort") as SearchParamsShape["sort"],
    view: pick("view") as SearchParamsShape["view"],
    iranian: pick("iranian"),
    free: pick("free"),
    trial: pick("trial"),
  };
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;

  // مسیر عکس بنر: فایل SVG خودت را اینجا قرار بده:
  // public/images/search-banner.svg
  // آدرس قابل استفاده در Next.js:
  // /images/search-banner.svg
  const bannerImageSrc: string | undefined = "/images/search-banner.svg";

  // دیتای دمو. بعداً می‌توانی این خط را با دیتای API/DB یا دیتای دریافتی از صفحه دیگر جایگزین کنی.
  const searchableItems = ravajSearchItems;

  return (
    <RavajSearchPage
      items={searchableItems}
      searchParams={cleanSearchParams(params)}
      bannerImageSrc={bannerImageSrc}
    />
  );
}
