import type { LucideIcon } from "lucide-react";

export type CategoryKey =
  | "all"
  | "tools"
  | "apps"
  | "websites"
  | "physical"
  | "ai";

export type SearchSortKey = "relevant" | "newest" | "views" | "growth" | "popular";

export type SearchViewMode = "grid" | "list";

export type SearchableItem = {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: Exclude<CategoryKey, "all">;
  tags: string[];
  keywords: string[];
  priceLabel: string;
  views: number;
  comments: number;
  growth: number;
  popularity: number;
  createdAt: string;
  isVerified?: boolean;
  isFeatured?: boolean;
  isIranian?: boolean;
  isFree?: boolean;
  hasTrial?: boolean;
  visual: {
    from: string;
    to: string;
    icon: "check" | "cards" | "box" | "chat" | "grid" | "rhino" | "code";
  };
};

export type SearchCategory = {
  key: CategoryKey;
  label: string;
  icon?: LucideIcon;
};

export type SearchParamsShape = {
  q?: string;
  category?: CategoryKey;
  sort?: SearchSortKey;
  view?: SearchViewMode;
  iranian?: string;
  free?: string;
  trial?: string;
};
