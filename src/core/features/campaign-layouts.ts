import type { Point } from '../../shared/types';

/** A layout must be authored from observed game maps before it can enter this catalogue. */
export type CampaignSketch = {
  id: string; area: string; verified: boolean; clue: string;
  outline: string; paths: string[];
  markers: { at: Point; label: string; kind: 'entry' | 'exit' | 'boss' | 'reward' | 'clue' }[];
};
/** Empty until real examples have been collected. Never fill gaps with invented geometry. */
export const campaignSketches: CampaignSketch[] = [];

export function sketchTransform(rotation: number, mirrored: boolean, scale: number): string {
  const angle = ((rotation % 360) + 360) % 360;
  return `translate(250 210) rotate(${angle}) scale(${mirrored ? -scale : scale} ${scale}) translate(-250 -210)`;
}
