import type { Lang } from '../../../shared/types';
import type { Offer } from './book';
import { prepareReply, type QuickReplyTemplate } from './quick-replies';

export const replyActions = ['sold', 'no', 'wait', 'fixed', 'thanks', 'invite', 'trade', 'kick'] as const;
export type ReplyAction = typeof replyActions[number];
export type OfferAction = ReplyAction | 'select' | 'dismiss' | 'reply-language';

/** Produces clipboard text only. Sending it remains an explicit player action. */
export function offerReply(offer: Offer, action: ReplyAction, lang: Lang, templates: QuickReplyTemplate[]): string {
  if (!offer.buyer || /[\r\n\t/@]/.test(offer.buyer)) throw new Error('Invalid buyer name');
  const commands: Partial<Record<ReplyAction, string>> = { invite: '/invite', trade: '/tradewith', kick: '/kick' };
  if (commands[action]) return `${commands[action]} ${offer.buyer}`;
  const fallback: Record<string, Record<Lang, string>> = {
    fixed: { ru: 'Цена фиксированная.', en: 'The price is fixed.' },
    thanks: { ru: 'Спасибо за сделку!', en: 'Thanks for the trade!' },
  };
  const template = templates.find(item => item.id === action) ?? (fallback[action] ? { id: action, accelerator: '', text: fallback[action] } : null);
  if (!template) throw new Error('Reply template not found');
  const reply = prepareReply(template, lang, { name: offer.buyer, item: offer.item, price: `${offer.amount} ${offer.currency}`, time: '5m' });
  if (reply.unresolved.length || /[\r\n]/.test(reply.text)) throw new Error('Invalid reply template');
  return `@${offer.buyer} ${reply.text}`;
}
