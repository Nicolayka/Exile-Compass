export type ItemTextSegment = { text: string; tone: 'normal' | 'unmet' | 'augmented' };
/** Clipboard flags describe the preceding value; render them as color, never literal annotations. */
export function itemTextSegments(text: string): ItemTextSegment[] {
  const segments: ItemTextSegment[] = []; let start = 0;
  const flags = /([+-]?\d+(?:[.,]\d+)?)\s*\(\s*(unmet|augmented)\s*\)/gi;
  for (const match of text.matchAll(flags)) {
    if (match.index! > start) segments.push({ text: text.slice(start, match.index), tone: 'normal' });
    segments.push({ text: match[1]!, tone: match[2]!.toLowerCase() as 'unmet' | 'augmented' });
    start = match.index! + match[0].length;
  }
  if (start < text.length) segments.push({ text: text.slice(start), tone: 'normal' });
  return segments;
}
