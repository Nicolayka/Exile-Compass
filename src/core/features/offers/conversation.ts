import { parseClientLine, clientLineEpochMs } from '../../platform/client-log/line';
import { parseWhisper, parseSentWhisper, parseReceivedWhisper } from '../../platform/client-log/trade-line';
import type { OfferBook } from './book';

/** Read-only log observation: never creates a request, sends a reply or triggers a notification. */
export function recordTradeConversation(book: OfferBook, raw: string): boolean {
  const line = parseClientLine(raw);
  if (!line || line.level !== 'INFO') return false;
  if (parseSentWhisper(line.message) || parseReceivedWhisper(line.message)) return false;
  const at = clientLineEpochMs(line);
  for (const direction of ['received', 'sent'] as const) {
    const whisper = parseWhisper(line.message, direction);
    if (whisper) return book.recordConversation(whisper.player, whisper.text, direction, raw, at);
  }
  return false;
}
