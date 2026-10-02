"use client";

import Link from "next/link";
import type { ReactNode, SyntheticEvent } from "react";
import { ArrowLeft, BadgeCheck, Heart, Star } from "lucide-react";
import { numberFa } from "./config";
import { getCardMetrics, getContentMeta, getItemHref, highlightMatch } from "./utils";
import { VisualIcon } from "./visuals";
import type { RavajSearchItem } from "./types";
import { ResilientImage } from "@/components/media/ResilientImage";
import { MakerIdentity } from "@/components/identity/MakerIdentity";
import { useProductCardAnalytics } from "@/lib/hooks/useProductCardAnalytics";


function productSlugForItem(item: RavajSearchItem) {
  const match = /^\/products\/([^/?#]+)/.exec(getItemHref(item));
  return match ? decodeURIComponent(match[1]) : undefined;
}

function trackProductAnchor(
  event: SyntheticEvent<HTMLElement>,
  trackClick: () => void,
) {
  const target = event.target;
  if (target instanceof Element && target.closest("a[href]")) trackClick();
}

export function Metric({
  icon,
  value,
  label,
}: {
  icon: ReactNode;
  value: string | number;
  label: string;
}) {
  return (
    <div className="flex min-w-0 items-center justify-center gap-1.5 px-2 text-center sm:gap-2 sm:px-4">
      <span className="text-violet-700">{icon}</span>
      <div className="leading-tight">
        <div className="text-xs font-black text-[#160b2d] sm:text-sm">
          {typeof value === "number" ? numberFa.format(value) : value}
        </div>
        <div className="mt-1 text-[11px] font-bold text-slate-400">{label}</div>
      </div>
    </div>
  );
}

export function MiniProductArt({
  item,
  large = false,
}: {
  item: RavajSearchItem;
  large?: boolean;
}) {
  const generatedArt = (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(255,255,255,0.45),transparent_25%),radial-gradient(circle_at_82%_76%,rgba(255,255,255,0.20),transparent_34%)]" />
      <div className="absolute left-6 top-7 h-16 w-28 rounded-2xl bg-white/20 backdrop-blur-sm" />
      <span className="absolute left-10 top-12 h-2.5 w-20 rounded-full bg-white/30" />
      <span className="absolute left-10 top-[4.6rem] h-2.5 w-14 rounded-full bg-white/20" />
      <div className="absolute right-6 top-7 flex h-20 w-20 items-center justify-center rounded-[1.65rem] bg-white/90 shadow-[0_22px_45px_rgba(15,23,42,0.16)]">
        <VisualIcon type={item.visual.icon} />
      </div>
      <span className="absolute bottom-4 right-9 h-3.5 w-3.5 rounded-full bg-amber-300" />
      <span className="absolute bottom-[2.65rem] right-16 h-2.5 w-2.5 rounded-full bg-white/50" />
    </>
  );

  return (
    <div
      className={`relative overflow-hidden rounded-[1.55rem] bg-gradient-to-br ${item.visual.from} ${item.visual.to} ${large ? "h-40 min-h-full md:h-full md:min-h-[190px] lg:min-h-full" : "h-28 sm:h-32"} shadow-inner`}
    >
      {item.imageUrl ? (
        <ResilientImage
          src={item.imageUrl}
          alt={item.imageAlt ?? item.title}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          sizes={large ? "(min-width: 768px) 280px, 100vw" : "(min-width: 1024px) 320px, 100vw"}
          fallback={generatedArt}
        />
      ) : generatedArt}
      {item.imageUrl ? (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/30 via-transparent to-white/10" />
      ) : null}
    </div>
  );
}

export function FeaturedResultCard({
  item,
  saved,
  onSave,
  query,
}: {
  item: RavajSearchItem;
  saved: boolean;
  onSave: () => void;
  query?: string;
}) {
  const meta = getContentMeta(item);
  const metrics = getCardMetrics(item);
  const { setAnalyticsNode, trackClick } = useProductCardAnalytics({
    productSlug: productSlugForItem(item),
    placement: "search",
    placementId: "search-featured",
  });

  return (
    <article
      ref={setAnalyticsNode}
      onClickCapture={(event) => trackProductAnchor(event, trackClick)}
      onAuxClickCapture={(event) => trackProductAnchor(event, trackClick)}
      data-product-placement="search"
      data-product-placement-id="search-featured"
      className="group/featured relative overflow-hidden rounded-[1.55rem] border border-amber-300/90 bg-white p-2 sm:rounded-[2.15rem] sm:p-3 shadow-[0_28px_85px_rgba(109,40,217,0.10)] transition-all duration-500 ease-out hover:shadow-[0_34px_100px_rgba(109,40,217,0.18)]"
    >
      <div className="pointer-events-none absolute inset-0 rounded-[1.55rem] bg-[linear-gradient(135deg,rgba(250,204,21,0.13),transparent_35%,rgba(124,58,237,0.08))]" />
      <div
        className={`relative overflow-hidden rounded-[1.35rem] bg-gradient-to-l ${item.visual.from} ${item.visual.to} p-4 text-white sm:rounded-[1.8rem] sm:p-6`}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_20%,rgba(255,255,255,0.23),transparent_22%),radial-gradient(circle_at_72%_70%,rgba(255,255,255,0.15),transparent_31%)]" />
        <div className="relative grid gap-4 sm:gap-6 lg:grid-cols-[1.05fr_1fr_auto] lg:items-center">
          <Link
            href={getItemHref(item)}
            aria-label={`مشاهده ${item.title}`}
            className="relative min-h-32 overflow-hidden rounded-[1.25rem] bg-white/10 backdrop-blur-md sm:min-h-40 sm:rounded-[1.55rem]"
          >
            {item.imageUrl ? (
              <ResilientImage
                src={item.imageUrl}
                alt={item.imageAlt ?? item.title}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover/featured:scale-[1.035]"
                fallback={<div className="absolute inset-0 grid place-items-center"><VisualIcon type={item.visual.icon} /></div>}
              />
            ) : (
              <div className="absolute inset-0 grid place-items-center bg-white/10">
                <VisualIcon type={item.visual.icon} />
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-white/15" />
          </Link>

          <div>
            <div className="mb-3 inline-flex max-w-full items-center gap-2 rounded-full bg-white/20 px-3 py-1.5 text-xs font-black backdrop-blur-sm">
              <Star className="h-4 w-4 shrink-0" />
              <span className="truncate">{highlightMatch(item.subtitle, query)}</span>
            </div>
            <Link href={getItemHref(item)} className="flex w-fit max-w-full items-center gap-2 rounded-lg outline-none transition hover:text-amber-200 focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-violet-700">
              <h2 className="truncate text-2xl font-black tracking-tight sm:text-3xl md:text-4xl">
                {highlightMatch(item.title, query)}
              </h2>
              {item.isVerified ? (
                <BadgeCheck className="h-6 w-6 shrink-0 fill-white/20" />
              ) : null}
            </Link>
            <p className="mt-3 line-clamp-3 max-w-md text-[13px] font-bold leading-7 text-white/90 sm:mt-4 sm:text-sm">
              {highlightMatch(item.description, query)}
            </p>
            <MakerIdentity identity={item.publisher} compact className="mt-3 [&_strong]:text-white [&_.text-slate-400]:text-white/70" />
          </div>

          <div className="flex h-24 w-24 items-center justify-center rounded-[1.6rem] sm:h-28 sm:w-28 sm:rounded-[2rem] bg-white text-violet-700 shadow-2xl">
            <VisualIcon type={item.visual.icon} />
          </div>
        </div>
      </div>

      <div className="relative grid items-center gap-3 px-1 py-3 sm:gap-4 sm:px-2 sm:py-4 lg:grid-cols-[1fr_auto_auto]">
        <div className="grid grid-cols-3 divide-x divide-x-reverse divide-slate-100 rounded-2xl bg-slate-50/70 py-2">
          {metrics.map((metric) => (
            <Metric
              key={metric.key}
              icon={metric.icon}
              value={metric.value}
              label={metric.label}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={onSave}
          className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-black lg:w-auto lg:px-5 lg:py-4 transition active:scale-[0.98] ${
            saved
              ? "border-violet-200 bg-violet-50 text-violet-700 shadow-[0_14px_30px_rgba(109,40,217,0.12)]"
              : "border-slate-200 bg-white text-slate-500 hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_16px_35px_rgba(109,40,217,0.14)]"
          }`}
        >
          <Heart className={`h-5 w-5 ${saved ? "fill-violet-700" : ""}`} />
          {saved ? "ذخیره شد" : "ذخیره"}
        </button>

        <Link
          href={getItemHref(item)}
          className="group/featured-cta inline-flex transform-gpu h-12 w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[1.4rem] bg-gradient-to-l from-violet-700 via-purple-600 to-violet-500 px-6 text-sm font-black text-white shadow-[0_18px_48px_rgba(109,40,217,0.42),0_8px_20px_rgba(147,51,234,0.26)] ring-1 ring-white/20 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_26px_68px_rgba(109,40,217,0.60),0_12px_28px_rgba(147,51,234,0.34)] active:scale-[0.98] sm:h-14 lg:w-auto lg:min-w-[260px] lg:rounded-[1.6rem] lg:px-10"
        >
          <span className="relative">{meta.actionLabel}</span>
          <ArrowLeft className="relative h-5 w-5 transform-gpu transition-transform duration-300 ease-out group-hover/featured-cta:-translate-x-1.5 group-hover/featured-cta:scale-125 group-hover/featured-cta:drop-shadow-[0_7px_12px_rgba(255,255,255,0.45)]" />
        </Link>
      </div>
    </article>
  );
}

export function ProductCard({
  item,
  listView,
  saved,
  onSave,
  query,
}: {
  item: RavajSearchItem;
  listView: boolean;
  saved: boolean;
  onSave: () => void;
  query?: string;
}) {
  const meta = getContentMeta(item);
  const metrics = getCardMetrics(item);
  const { setAnalyticsNode, trackClick } = useProductCardAnalytics({
    productSlug: productSlugForItem(item),
    placement: "search",
    placementId: "search-results",
  });

  return (
    <article
      ref={setAnalyticsNode}
      onClickCapture={(event) => trackProductAnchor(event, trackClick)}
      onAuxClickCapture={(event) => trackProductAnchor(event, trackClick)}
      data-product-placement="search"
      data-product-placement-id="search-results"
      className={`group relative overflow-visible rounded-[1.9rem] border border-white/80 bg-white/95 p-2 shadow-none transition-[border-color,background-color] duration-500 ease-out xl:hover:border-violet-200 ${
        listView
          ? "grid gap-x-4 gap-y-0 md:grid-cols-[280px_1fr] md:items-stretch"
          : "flex h-full flex-col"
      }`}
    >
      <Link
        href={getItemHref(item)}
        aria-label={`مشاهده ${item.title}`}
        className={listView ? "relative block h-full rounded-[1.55rem] outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2" : "relative block rounded-[1.55rem] outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2"}
      >
        <MiniProductArt item={item} large={listView} />
      </Link>

      <div className="relative flex h-full flex-col p-2 sm:p-2.5">
        <div className="mb-2 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              href={getItemHref(item)}
              className="block w-fit max-w-full rounded-md text-[#160b2d] outline-none transition hover:text-violet-700 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2"
            >
              <h3 className="truncate text-lg font-black tracking-tight sm:text-xl">
                {highlightMatch(item.title, query)}
              </h3>
            </Link>
            <p className="mt-1 truncate text-[12px] font-bold text-slate-400 sm:text-[13px]">
              {highlightMatch(item.subtitle, query)}
            </p>
            <MakerIdentity identity={item.publisher} compact className="mt-2" />
            {item.tags.length ? (
              <div className="mt-1.5 flex min-h-6 flex-wrap gap-2 overflow-hidden">
                {item.tags.slice(0, 2).map((tag) => (
                  <span
                    key={tag}
                    className="max-w-[10rem] truncate rounded-full bg-violet-50 px-3 py-1 text-[11px] font-black text-violet-700"
                  >
                    {highlightMatch(tag, query)}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onSave}
            className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-2xl shadow-sm transition active:scale-95 ${
              saved
                ? "bg-violet-700 text-white"
                : "bg-slate-100 text-slate-400 hover:bg-violet-50 hover:text-violet-700"
            }`}
            aria-label={saved ? "حذف از ذخیره‌ها" : meta.saveLabel}
          >
            <Heart className={`h-5 w-5 ${saved ? "fill-white" : ""}`} />
          </button>
        </div>

        <p className={`${listView ? "line-clamp-3" : "line-clamp-2"} mt-1 min-h-0 text-[12.5px] font-medium leading-6 text-slate-500 sm:min-h-10 sm:text-[13px] sm:leading-7`}>
          {highlightMatch(item.description, query)}
        </p>

        <div className={`relative mt-3 ${listView ? "lg:mt-auto lg:mb-1" : ""}`}>
          {listView ? (
            <>
              <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-black sm:gap-2 sm:text-xs xl:hidden">
                {metrics.map((metric) => (
                  <div key={metric.key} className={metric.tone}>
                    {metric.icon}
                    {metric.value}
                    <span className="block text-[10px] text-slate-400">
                      {metric.label}
                    </span>
                  </div>
                ))}
              </div>

              <div className="relative hidden min-h-[78px] xl:block xl:min-h-[84px]">
                <div className="absolute inset-y-0 right-0 z-10 flex w-full items-stretch gap-2 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:w-[312px] group-hover:gap-2 xl:group-hover:w-[350px]">
                  {metrics.map((metric) => (
                    <div
                      key={metric.key}
                      className={`${metric.tone} flex min-w-0 flex-1 origin-right flex-col items-center justify-center overflow-hidden text-center font-black transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:rounded-[1.25rem] group-hover:px-2 group-hover:py-1 group-hover:text-[10.5px] group-hover:shadow-[inset_4px_4px_10px_rgba(109,40,217,0.05),inset_-4px_-4px_10px_rgba(255,255,255,0.9)] xl:group-hover:text-[11px]`}
                    >
                      <span className="block transform-gpu transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[0.88] [&>svg]:mb-0.5">
                        {metric.icon}
                      </span>
                      <span className="block truncate leading-tight">
                        {metric.value}
                      </span>
                      <span className="mt-1 block truncate text-[10px] leading-none text-slate-400 group-hover:text-[9.5px]">
                        {metric.label}
                      </span>
                    </div>
                  ))}
                </div>

                <Link
                  href={getItemHref(item)}
                  className="group/cta pointer-events-none absolute transform-gpu left-0 top-1/2 z-20 flex h-14 w-[calc(100%-328px)] origin-left -translate-y-1/2 translate-x-4 scale-x-[0.78] cursor-pointer items-center justify-center gap-2.5 overflow-hidden whitespace-nowrap rounded-[1.35rem] bg-gradient-to-l from-violet-700 via-purple-600 to-violet-500 px-5 text-sm font-black text-white opacity-0 shadow-[0_18px_46px_rgba(109,40,217,0.46),0_8px_18px_rgba(147,51,234,0.28)] ring-1 ring-white/15 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:shadow-[0_24px_64px_rgba(109,40,217,0.58),0_10px_24px_rgba(147,51,234,0.34)] active:scale-[0.98] group-hover:pointer-events-auto group-hover:-translate-y-1/2 group-hover:translate-x-0 group-hover:scale-x-100 group-hover:opacity-100 xl:h-[58px] xl:w-[calc(100%-366px)] xl:rounded-[1.45rem] xl:text-base"
                >
                  <span className="relative">{meta.actionLabel}</span>
                  <ArrowLeft className="relative h-4.5 w-4.5 transform-gpu transition-transform duration-300 ease-out will-change-transform group-hover/cta:-translate-x-1.5 group-hover/cta:scale-125 group-hover/cta:drop-shadow-[0_7px_12px_rgba(255,255,255,0.45)]" />
                </Link>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-black sm:gap-2 sm:text-xs">
              {metrics.map((metric) => (
                <div key={metric.key} className={metric.tone}>
                  {metric.icon}
                  {metric.value}
                  <span className="block text-[10px] text-slate-400">
                    {metric.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <Link
          href={getItemHref(item)}
          className="group/cta mt-3 flex transform-gpu h-12 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[1.45rem] bg-gradient-to-l from-violet-700 via-purple-600 to-violet-500 text-xs font-black text-white shadow-[0_18px_48px_rgba(109,40,217,0.48),0_8px_20px_rgba(147,51,234,0.30)] ring-1 ring-white/15 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_26px_68px_rgba(109,40,217,0.62),0_12px_28px_rgba(147,51,234,0.36)] active:scale-[0.98] sm:h-14 sm:text-sm lg:hidden"
        >
          <span className="relative">{meta.actionLabel}</span>
          <ArrowLeft className="relative h-4 w-4 transform-gpu transition-transform duration-300 ease-out group-hover/cta:-translate-x-1.5 group-hover/cta:scale-125 group-hover/cta:drop-shadow-[0_7px_12px_rgba(255,255,255,0.45)]" />
        </Link>

      </div>

      {listView ? (
        <div className="col-span-full hidden grid-rows-[0fr] overflow-hidden opacity-0 transition-[grid-template-rows,opacity,margin-top] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[grid-template-rows,opacity] group-hover:mt-3 group-hover:grid-rows-[1fr] group-hover:opacity-100 lg:grid xl:hidden">
          <div className="min-h-0 overflow-hidden">
            <Link
              href={getItemHref(item)}
              className="group/cta flex h-12 translate-y-2 cursor-pointer items-center justify-center gap-2.5 overflow-hidden rounded-[1.35rem] bg-gradient-to-l from-violet-700 via-purple-600 to-violet-500 px-6 text-sm font-black text-white shadow-[0_18px_46px_rgba(109,40,217,0.46),0_8px_18px_rgba(147,51,234,0.28)] ring-1 ring-white/15 transition-[opacity,transform,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:shadow-[0_24px_64px_rgba(109,40,217,0.58),0_10px_24px_rgba(147,51,234,0.34)] active:scale-[0.98] group-hover:translate-y-0"
            >
              <span className="relative">{meta.actionLabel}</span>
              <ArrowLeft className="relative h-5 w-5 transform-gpu transition-transform duration-300 ease-out will-change-transform group-hover/cta:-translate-x-1.5 group-hover/cta:scale-125 group-hover/cta:drop-shadow-[0_7px_12px_rgba(255,255,255,0.45)]" />
            </Link>
          </div>
        </div>
      ) : null}

      {!listView ? (
        <Link
          href={getItemHref(item)}
          className="group/cta pointer-events-none absolute transform-gpu bottom-7 left-1/2 z-30 hidden h-14 w-[84%] -translate-x-1/2 cursor-pointer items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-[1.55rem] bg-gradient-to-l from-violet-700 via-purple-600 to-violet-500 px-5 text-sm font-black text-white opacity-0 shadow-[0_18px_48px_rgba(109,40,217,0.48),0_8px_20px_rgba(147,51,234,0.30)] ring-1 ring-white/15 transition-[clip-path,opacity,box-shadow,transform] duration-300 ease-out will-change-[clip-path,opacity] hover:-translate-y-0.5 hover:shadow-[0_26px_68px_rgba(109,40,217,0.62),0_12px_28px_rgba(147,51,234,0.36)] active:scale-[0.98] group-hover:pointer-events-auto group-hover:opacity-100 group-hover:[clip-path:inset(0_0%_0_0%_round_1.35rem)] lg:flex [clip-path:inset(0_50%_0_50%_round_1.35rem)]"
        >
          <span className="relative">{meta.actionLabel}</span>
          <ArrowLeft className="relative h-4 w-4 transform-gpu transition-transform duration-300 ease-out will-change-transform group-hover/cta:-translate-x-1.5 group-hover/cta:scale-125 group-hover/cta:drop-shadow-[0_7px_12px_rgba(255,255,255,0.45)]" />
        </Link>
      ) : null}
    </article>
  );
}