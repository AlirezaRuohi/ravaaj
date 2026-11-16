/**
 * Visual tokens for editable fields in the product submission wizard.
 * Kept in one place so the related-product search and regular inputs match.
 * States for validation errors are intentionally separate from the violet focus state.
 */
export const PRODUCT_FIELD_BASE_STYLE =
  "w-full min-w-0 rounded-2xl border bg-white outline-none transition placeholder:text-slate-500 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-50";

export const PRODUCT_FIELD_DEFAULT_STYLE =
  "border-violet-200 hover:border-violet-300 focus:border-violet-500 focus:ring-4 focus:ring-violet-100";

export const PRODUCT_FIELD_ERROR_STYLE =
  "border-rose-400 hover:border-rose-500 focus:border-rose-500 focus:ring-4 focus:ring-rose-100";

export const PRODUCT_FIELD_INPUT_STYLE =
  "h-12 sm:h-14 text-sm font-bold text-slate-900";

export const PRODUCT_FIELD_SELECT_STYLE =
  "flex h-12 sm:h-14 items-center justify-between gap-3 px-4 text-right text-sm font-bold";

export const PRODUCT_FIELD_TEXTAREA_STYLE =
  "resize-none px-4 py-3 text-sm font-bold leading-7 text-slate-900";
