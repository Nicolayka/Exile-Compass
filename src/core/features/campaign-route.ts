import { campaignGuide } from './area-guide';
import { campaignActForArea, campaignRewards } from './campaign-rewards';

const routes = [
  'g1_1 g1_town g1_2 g1_4 g1_5 g1_6 g1_7 g1_11 g1_13_1 g1_13_2 g1_14 g1_15 g2_1',
  'g2_1 g2_town g2_10_1 g2_10_2 g2_2 g2_3 g2_3a',
  'g2_5_1 g2_5_2', 'g2_4_1 g2_4_2 g2_4_3', 'g2_6 g2_7 g2_town', 'g2_8 g2_9_1 g2_9_2 g2_town', 'g2_12 g3_1',
  'g3_1 g3_town g3_3 g3_2_1 g3_6_1 g3_6_2 g3_2_2 g3_8 g3_9 g3_11 g3_12 g3_14 g3_16 g3_17 g4_town',
  'g4_1_1 g4_1_2', 'g4_2_1 g4_2_2', 'g4_5_1 g4_5_2 g4_town', 'g4_8a g4_8b g4_10', 'g4_11_1a g4_11_1b g4_11_2 g4_town',
  'g5_1 g5_town g5_2 g5_3_1 g5_5 g5_7 g5_8_1 g5_9 g5_10 g5_11 g5_12 g5_13 g5_14 g5_15 g5_16 g6_town',
  'g6_town g6_1', 'g6_5 g6_6_1 g6_6_2 g_endgame_town',
] as const;
const nextByArea = new Map<string, string>();
for (const route of routes) {
  const areas = route.split(' ');
  for (const [index, area] of areas.entries()) {
    const next = areas[index + 1];
    if (next && campaignGuide[area] && campaignGuide[next]) nextByArea.set(area, next);
  }
}

export function campaignRoute(area: string, received?: (id: string) => boolean, visited: readonly string[] = []) {
  const act = campaignActForArea(area);
  const recent = new Map(visited.map((id, index) => [id, index]));
  const pending = received && act !== null ? campaignRewards.filter(entry =>
    entry.act <= act && (entry.area === area || recent.has(entry.area) || area === 'g_endgame_town') && !received(entry.id))
    .sort((a, b) => Number(b.area === area) - Number(a.area === area) ||
      (recent.get(a.area) ?? Infinity) - (recent.get(b.area) ?? Infinity) || b.act - a.act)
    .slice(0, 3) : [];
  return { next: nextByArea.get(area), pending };
}
