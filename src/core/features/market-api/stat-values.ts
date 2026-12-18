import { itemTextSegments } from '../price-check/item-text';
const normalized = (text: string) => text.normalize('NFC').replace(/\s+/gu, ' ').trim().toLowerCase();
/** Trade catalogues express many reductions as negative increases. Only invert a
 * leading numeric stat; never negate unrelated numbers in conditional text. */
export function statTextVariants(text:string):Array<{text:string;inverted:boolean}>{
 const result=[{text,inverted:false}];
 const pairs=[['reduced','increased'],['less','more'],['снижение','увеличение'],['понижение','повышение'],['уменьшение','увеличение']];
 for(const [from,to] of pairs){const expression=new RegExp('^([+-]?\\d+(?:[.,]\\d+)?%?\\s+)'+from+'(?=\\s)','u');if(expression.test(text))result.push({text:text.replace(expression,'$1'+to),inverted:true});}
 return result;
}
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
  for(const variant of statTextVariants(clean)){
    if(variant.inverted&&!/^\+?#%?\s/u.test(template))continue;
    const match = compileStatTemplate(normalized(template)).exec(variant.text);
    if(match)return match.slice(1).map((value,index)=>Number(value.replace(',', '.'))*(variant.inverted&&index===0?-1:1));
  }
  return null;
}
