"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Box, Info, Layers, Link2, ListPlus, Loader2, Plus, Search, Trash2, X } from "lucide-react";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

const MAX_RELATED_PRODUCTS = 8;
const SEARCH_SUGGESTIONS = ["مدیریت پروژه", "ابزار تیمی", "اتوماسیون", "فروش"];

type RelatedSearchProduct = {
  slug: string;
  name: string;
  tagline: string;
  category: string;
  icon: string;
};

type RelatedProductsPayload = {
  products?: Partial<RelatedSearchProduct>[];
};

function normalizeTerm(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("fa-IR");
}

function hasImageUrl(value?: string) {
  return Boolean(value && (value.startsWith("/") || /^https?:\/\//i.test(value)));
}

export function RelatedProductsEditor({
  value,
  onChange,
  currentProductName = "",
}: {
  value: string[];
  onChange: (items: string[]) => void;
  currentProductName?: string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<RelatedSearchProduct[]>([]);
  const [details, setDetails] = useState<Record<string, RelatedSearchProduct>>({});
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const normalizedQuery = normalizeTerm(query);
  const atCapacity = value.length >= MAX_RELATED_PRODUCTS;
  const availableResults = results.filter((item) =>
    normalizeTerm(item.name) !== normalizeTerm(currentProductName)
    && !value.some((entry) => normalizeTerm(entry) === normalizeTerm(item.slug) || normalizeTerm(entry) === normalizeTerm(item.name)),
  );
  const exactMatch = availableResults.find(
    (item) => normalizeTerm(item.name) === normalizedQuery || normalizeTerm(item.slug) === normalizedQuery,
  );

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearching(true);
      setSearchFailed(false);
      fetch("/api/products?q=" + encodeURIComponent(term) + "&page=1&pageSize=8&includeTotal=false", {
        credentials: "include",
        signal: controller.signal,
        cache: "no-store",
      })
        .then(async (response) => {
          if (!response.ok) throw new Error("PRODUCT_SEARCH_FAILED");
          return response.json() as Promise<RelatedProductsPayload>;
        })
        .then((data) => {
          if (controller.signal.aborted) return;
          const found = (Array.isArray(data.products) ? data.products : [])
            .filter((item): item is RelatedSearchProduct =>
              Boolean(item && typeof item.slug === "string" && item.slug.trim() && typeof item.name === "string" && item.name.trim()),
            )
            .map((item) => ({
              slug: item.slug.trim(),
              name: item.name.trim(),
              tagline: typeof item.tagline === "string" ? item.tagline.trim() : "",
              category: typeof item.category === "string" ? item.category.trim() : "",
              icon: typeof item.icon === "string" ? item.icon : "",
            }));
          setResults(found);
          setDetails((previous) => {
            const next = { ...previous };
            found.forEach((item) => { next[item.slug] = item; });
            return next;
          });
          setSearched(true);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setSearchFailed(true);
          setSearched(true);
          setResults([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 400);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function updateQuery(next: string) {
    setQuery(next);
    setResults([]);
    setSearched(false);
    setSearchFailed(false);
    setSearching(false);
  }

  function selectProduct(item: RelatedSearchProduct) {
    if (atCapacity) return;
    if (normalizeTerm(item.name) === normalizeTerm(currentProductName)) return;
    if (value.some((entry) => normalizeTerm(entry) === normalizeTerm(item.slug) || normalizeTerm(entry) === normalizeTerm(item.name))) return;
    onChange([...value, item.slug]);
    setDetails((previous) => ({ ...previous, [item.slug]: item }));
    updateQuery("");
  }

  function addFromInput() {
    if (atCapacity) return;
    if (exactMatch) {
      selectProduct(exactMatch);
      return;
    }
    if (availableResults.length === 1) {
      selectProduct(availableResults[0]);
      return;
    }
    showDashboardToast({
      type: "warning",
      title: "محصول را از نتایج انتخاب کن",
      description: "برای جلوگیری از ثبت نام اشتباه، محصول مرتبط را از فهرست جست‌وجو انتخاب کن.",
    });
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    addFromInput();
  }

  return (
    <section className="min-w-0 overflow-hidden rounded-[30px] border border-violet-200 bg-white shadow-[0_14px_44px_rgba(76,29,149,0.045)]" dir="rtl" aria-label="محصولات مرتبط">
      <header className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-l from-violet-50/80 via-white to-violet-50/45 p-4 sm:px-6 sm:py-5">
        <div className="min-w-0">
          <h3 className="text-base font-black text-slate-950 sm:text-lg">محصولات مرتبط</h3>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
            محصولات مرتبط را به معرفی محصول اضافه کنید.
          </p>
        </div>
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-100/80 text-violet-700">
          <Link2 className="h-5 w-5" />
        </span>
      </header>

      <div className="space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-2 text-[11px] font-black text-violet-700">
            <Info className="h-4 w-4" aria-hidden="true" />
            حداکثر ۸ محصول
          </span>
          <span className="text-xs font-bold text-slate-500">
            محصول را با نام یا شناسه جست‌وجو کن.
          </span>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-violet-500" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              onKeyDown={handleSearchKeyDown}
              disabled={atCapacity}
              maxLength={100}
              aria-label="جست‌وجوی محصولات مرتبط"
              aria-controls="related-product-search-results"
              placeholder="نام یا slug محصول مرتبط را جست‌وجو کنید…"
              className="h-12 w-full min-w-0 rounded-2xl border border-violet-200 bg-white pr-12 pl-12 text-right text-sm font-bold text-slate-900 outline-none transition placeholder:text-slate-500 hover:border-violet-300 focus:border-violet-500 focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-50 sm:h-14"
            />
            {query ? (
              <button
                type="button"
                aria-label="پاک‌کردن جست‌وجو"
                title="پاک‌کردن جست‌وجو"
                onClick={() => {
                  updateQuery("");
                  searchInputRef.current?.focus();
                }}
                className="absolute left-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-xl bg-violet-50 text-violet-600 transition hover:bg-violet-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
          <button
            type="button"
            onClick={addFromInput}
            disabled={atCapacity || normalizedQuery.length < 2 || searching}
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-xs font-black text-white shadow-[0_8px_20px_rgba(124,58,237,0.16)] transition hover:bg-violet-800 focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50 sm:h-14"
          >
            <Plus className="h-4 w-4" />
            افزودن محصول
          </button>
        </div>

        {normalizedQuery.length >= 2 && (searching || searched) ? (
          <div id="related-product-search-results" className="rounded-2xl border border-violet-100 bg-violet-50/30 p-2" aria-live="polite">
            {searching ? (
              <p className="flex items-center justify-center gap-2 px-3 py-4 text-xs font-bold text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" /> در حال جست‌وجوی محصولات…
              </p>
            ) : searchFailed ? (
              <p className="px-3 py-3 text-xs font-bold text-rose-600">جست‌وجو انجام نشد. دوباره تلاش کن.</p>
            ) : availableResults.length ? (
              <div className="max-h-64 space-y-1 overflow-y-auto">
                {availableResults.map((item) => (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() => selectProduct(item)}
                    className="flex w-full items-center gap-3 rounded-xl bg-white px-3 py-2.5 text-right transition hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-violet-100 text-violet-700">
                      {hasImageUrl(item.icon) ? <RuntimeImage src={item.icon} alt="" className="h-full w-full object-contain" /> : <Box className="h-5 w-5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-xs font-black text-slate-900">{item.name}</strong>
                      <small className="mt-0.5 block truncate text-[11px] font-medium text-slate-500">{item.tagline || item.category || item.slug}</small>
                    </span>
                    <Plus className="h-4 w-4 shrink-0 text-violet-600" aria-hidden="true" />
                  </button>
                ))}
              </div>
            ) : (
              <p className="px-3 py-3 text-xs font-bold text-slate-500">محصولی با این عبارت پیدا نشد.</p>
            )}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <span className="ml-1 inline-flex items-center gap-1.5 text-xs font-black text-slate-800">
            <ListPlus className="h-4 w-4 text-violet-600" aria-hidden="true" />
            پیشنهادها
          </span>
          {SEARCH_SUGGESTIONS.map((term) => (
            <button
              key={term}
              type="button"
              disabled={atCapacity}
              onClick={() => {
                updateQuery(term);
                searchInputRef.current?.focus();
              }}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-black text-violet-800 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {term}
            </button>
          ))}
        </div>

        {value.length > 0 ? (
          <div className="border-t border-violet-100 pt-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h4 className="inline-flex items-center gap-2 text-sm font-black text-slate-950 sm:text-base">
                <Layers className="h-5 w-5 text-violet-600" aria-hidden="true" />
                محصولات انتخاب‌شده
              </h4>
              <span className="rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-black text-violet-700">
                {value.length.toLocaleString("fa-IR")} محصول
              </span>
            </div>
            <div className="space-y-3">
              {value.map((entry) => {
                const item = details[entry];
                return (
                  <article key={entry} className="flex min-w-0 items-center gap-3 rounded-2xl border border-violet-200 bg-white p-3 transition hover:border-violet-300 sm:p-4">
                    <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-violet-100 text-violet-700">
                      {item && hasImageUrl(item.icon) ? <RuntimeImage src={item.icon} alt="" className="h-full w-full object-contain" /> : <Box className="h-5 w-5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-sm font-black text-slate-900">{item?.name || entry}</strong>
                      {item?.tagline ? <span className="mt-1 block line-clamp-2 text-[11px] font-semibold leading-5 text-slate-500">{item.tagline}</span> : null}
                      {item?.category ? <span className="mt-2 inline-flex rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-bold text-violet-700">{item.category}</span> : null}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChange(value.filter((selected) => selected !== entry))}
                      aria-label={"حذف محصول مرتبط " + (item?.name || entry)}
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-rose-500 transition hover:bg-rose-50 focus-visible:ring-2 focus-visible:ring-rose-200"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
