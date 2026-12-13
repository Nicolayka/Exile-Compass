import type { Lang } from '../../../shared/types';

export type QuickReplyTemplate = {
  id: string;
  accelerator: string;
  text: Record<Lang, string>;
};

/**
 * Подстановка переменных в шаблон ответа (F-23).
 * Неизвестная переменная остаётся в тексте: так видно опечатку в шаблоне, а не молчаливую пустоту.
 */
export function renderTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? vars[key]! : whole,
  );
}

export function replyText(template: QuickReplyTemplate, lang: Lang, vars: Record<string, string>): string {
  return renderTemplate(template.text[lang] ?? template.text.ru, vars);
}

/**
 * Что делает «быстрый ответ» в модели «показать, но не нажимать»: текст готовится и кладётся в
 * буфер обмена, а вставку и отправку выполняет игрок. Функция возвращает и текст, и список переменных,
 * которые не удалось подставить.
 */
export function prepareReply(
  template: QuickReplyTemplate,
  lang: Lang,
  vars: Record<string, string>,
): { text: string; unresolved: string[] } {
  const source = template.text[lang] ?? template.text.ru;
  const unresolved = [...source.matchAll(/\{(\w+)\}/g)]
    .map((match) => match[1])
    .filter((name): name is string => name !== undefined && !Object.prototype.hasOwnProperty.call(vars, name));

  return { text: renderTemplate(source, vars), unresolved };
}
