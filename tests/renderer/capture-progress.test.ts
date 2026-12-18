import {it,expect} from 'vitest';
import {captureProgressKey} from '../../src/renderer/capture-progress';
import ru from '../../locales/ru.json';import en from '../../locales/en.json';
it('uses localized campaign messages for every phase including errors without item codes',()=>{
 for(const phase of ['countdown','reading','done','error','cancelled']){const key=captureProgressKey({kind:'campaign',phase});expect(ru).toHaveProperty(key);expect(en).toHaveProperty(key);expect(key).not.toContain('undefined');}
});
it('handles an error without a domain or item error code without leaking a translation key',()=>{const key=captureProgressKey({phase:'error'});expect(key).toBe('capture.error');expect(ru).toHaveProperty(key);expect(en).toHaveProperty(key);});

it('uses localized chaos messages for all OCR phases',()=>{for(const phase of ['countdown','reading','done','error','cancelled']){const key=captureProgressKey({kind:'chaos',phase});expect(ru).toHaveProperty(key);expect(en).toHaveProperty(key);expect(key.startsWith('chaos.progress.')).toBe(true);}});

it('localizes every temple capture phase',()=>{for(const phase of ['countdown','reading','done','error','cancelled']){const key=captureProgressKey({kind:'temple',phase});expect(ru).toHaveProperty(key);expect(en).toHaveProperty(key);}});
