import { cache } from "react";
import { dbGetHamrahiBySlug } from "@/lib/data/campaigns";

export const getCampaignForRender = cache((slug: string) => dbGetHamrahiBySlug(slug));
