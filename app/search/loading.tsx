import { RouteLoading } from "@/components/navigation/RouteLoading";

export default function SearchLoading() {
  return <RouteLoading kind="search" label="در حال بارگذاری نتایج جست‌وجو…" routeBoundary />;
}
