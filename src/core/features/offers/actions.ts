import type {TradeLanguage} from '../../platform/client-log/trade-languages';
import type { Offer } from './book';
import { defaultReplyTemplate, prepareReply, type EditableReply, type QuickReplyTemplate } from './quick-replies';

export const replyActions = ['sold', 'no', 'wait', 'fixed', 'thanks', 'invite', 'trade', 'kick'] as const;
export type ReplyAction = typeof replyActions[number];
export type OfferAction = ReplyAction | 'select' | 'dismiss' | 'reply-language';

/** Produces clipboard text only. Sending it remains an explicit player action. */
export function offerReply(offer: Offer, action: ReplyAction, lang: TradeLanguage, templates: QuickReplyTemplate[]): string {
  if (!offer.buyer || /[\r\n\t/@]/.test(offer.buyer)) throw new Error('Invalid buyer name');
  const commands: Partial<Record<ReplyAction, string>> = { invite: '/invite', trade: '/tradewith', kick: '/kick' };
  if (commands[action]) return `${commands[action]} ${offer.buyer}`;
  return tradeReply(offer.buyer, offer, action as EditableReply, lang, templates, '5m');
}

export function tradeReply(player: string, offer: { item: string; amount: number; currency: string; priceUnspecified?:true }, action: EditableReply,
  lang: TradeLanguage, templates: QuickReplyTemplate[], time: string): string {
  const template = templates.find(item => item.id === action) ?? defaultReplyTemplate(action);
  const vars:Record<string,string>={name:player,item:offer.item,time};
  if(!offer.priceUnspecified)vars.price=`${offer.amount} ${offer.currency}`;
  const reply = prepareReply(template, lang, vars);
  if (reply.unresolved.length || /[\r\n]/.test(reply.text)) throw new Error('Invalid reply template');
  return `@${player} ${reply.text.trim()}`;
}
