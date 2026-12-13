import { itemTextSegments } from '../price-check/item-text';
const normalized = (text: string) => text.normalize('NFC').replace(/\s+/gu, ' ').trim().toLowerCase();
export function compileStatTemplate(template: string): RegExp {
  let expression = '', start = 0;
  for (let index = 0; index < template.length; index++) if (template[index] === '#') {
    let literal = template.slice(start, index);
    if (literal.endsWith('+')) literal = literal.slice(0, -1);
    expression += literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([+-]?\\d+(?:[.,]\\d+)?)';
    start = index + 1;
  }
  expression += template.slice(start).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('^' + expression + '$', 'u');
}
/** Extract actual values only from an exact stat template; tier ranges are not rolled values. */
export function valuesForStatText(template: string, text: string): number[] | null {
  const display = itemTextSegments(text).map(segment => segment.text).join('');
  const clean = normalized(display.replace(/(?<=\d)\(\s*[+-]?\d+(?:[.,]\d+)?\s*[-–]\s*[+-]?\d+(?:[.,]\d+)?\s*\)/g, ''));
  const match = compileStatTemplate(normalized(template)).exec(clean);
  return match ? match.slice(1).map(value => Number(value.replace(',', '.'))) : null;
}
