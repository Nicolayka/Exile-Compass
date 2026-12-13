export type ItemTextSegment = { text: string; tone: 'normal' | 'unmet' | 'augmented' };
/** Socket letters in copied item text denote individual sockets. */
export function socketCountText(text: string): string {
  return text.replace(/^((?:Sockets|Support Gem Sockets|Гн[её]зда|Гн[её]зда поддержки)\s*:\s*)([A-Z](?:[ -]+[A-Z])*)\s*$/iu,
    (_match, label: string, sockets: string) => label + sockets.split(/[ -]+/u).length);
}
/** Clipboard flags describe the preceding value; render them as color, never literal annotations. */
export function itemTextSegments(text: string): ItemTextSegment[] {
  text = socketCountText(text);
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
