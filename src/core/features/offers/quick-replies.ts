import type {TradeLanguage} from '../../platform/client-log/trade-languages';
import {localizedReplies} from './localized-replies';
import type { Lang } from '../../../shared/types';

export type QuickReplyTemplate = {
  id: string;
  accelerator: string;
  text: Record<Lang, string> & Partial<Record<TradeLanguage,string>>;
};
export const editableReplies = ['thanks', 'wait', 'no', 'sold', 'fixed'] as const;
export type EditableReply = typeof editableReplies[number];
export type ReplyTexts = Record<EditableReply, Record<Lang, string>>;
export const defaultReplyTexts: ReplyTexts = {
  thanks: { ru: 'Спасибо за сделку!', en: 'Thanks for the trade!' },
  wait: { ru: 'Подожди {time}, я в бою.', en: 'Wait {time}, I am in a fight.' },
  no: { ru: 'Нет, спасибо.', en: 'No, thanks.' },
  sold: { ru: 'Продано, спасибо!', en: 'Sold, thanks!' },
  fixed: { ru: 'Цена фиксированная.', en: 'The price is fixed.' },
};

const defaultAccelerators: Partial<Record<EditableReply, string>> = {
  sold: 'CommandOrControl+Alt+1', no: 'CommandOrControl+Alt+2', wait: 'CommandOrControl+Alt+3',
};

export function defaultReplyTemplate(id: EditableReply): QuickReplyTemplate {
  return { id, accelerator: defaultAccelerators[id] ?? '', text: { ...defaultReplyTexts[id] } };
}

export function editableReplyTexts(templates: QuickReplyTemplate[]): ReplyTexts {
  const texts = structuredClone(defaultReplyTexts);
  for (const id of editableReplies) {
    const saved = templates.find(template => template.id === id);
    if (saved) texts[id] = { ...saved.text };
  }
  return texts;
}

export function validReplyTexts(raw: unknown): raw is ReplyTexts {
  if (!raw || typeof raw !== 'object') return false;
  const texts = raw as ReplyTexts;
  return editableReplies.every(id => ['ru', 'en'].every(language => {
    const text = texts[id]?.[language as Lang];
    return typeof text === 'string' && !!text.trim() && text.length <= 500 && !/[\x00-\x1f\x7f]/u.test(text)
      && [...text.matchAll(/\{(\w+)\}/gu)].every(match => ['name', 'item', 'price', 'time'].includes(match[1]!));
  }));
}

/**
 * Подстановка переменных в шаблон ответа (F-23).
 * Неизвестная переменная остаётся в тексте: так видно опечатку в шаблоне, а не молчаливую пустоту.
 */
export function renderTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? vars[key]! : whole,
  );
}

export function replyText(template: QuickReplyTemplate, lang: TradeLanguage, vars: Record<string, string>): string {
  return renderTemplate(template.text[lang] ?? localizedReplies[lang]?.[template.id] ?? template.text.en, vars);
}

/**
 * Что делает «быстрый ответ» в модели «показать, но не нажимать»: текст готовится и кладётся в
 * буфер обмена, а вставку и отправку выполняет игрок. Функция возвращает и текст, и список переменных,
 * которые не удалось подставить.
 */
export function prepareReply(
  template: QuickReplyTemplate,
  lang: TradeLanguage,
  vars: Record<string, string>,
): { text: string; unresolved: string[] } {
  const source = template.text[lang] ?? localizedReplies[lang]?.[template.id] ?? template.text.en;
  const unresolved = [...source.matchAll(/\{(\w+)\}/g)]
    .map((match) => match[1])
    .filter((name): name is string => name !== undefined && !Object.prototype.hasOwnProperty.call(vars, name));

  return { text: renderTemplate(source, vars), unresolved };
}
