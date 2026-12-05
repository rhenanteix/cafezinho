import { EventModel } from "../models/EventModel";
import { SupportModel } from "../models/SupportModel";
import type { CreatorStats } from "../views/CreatorView";

/** Estatísticas do painel, agregadas sobre Event + Support (nunca contadores soltos). */
export async function getCreatorStats(userId: string): Promise<CreatorStats> {
  const [counts, linkClicks, supports] = await Promise.all([
    EventModel.counts(userId),
    EventModel.clicksByLink(userId),
    SupportModel.totals(userId),
  ]);
  return { ...counts, linkClicks, supports };
}
