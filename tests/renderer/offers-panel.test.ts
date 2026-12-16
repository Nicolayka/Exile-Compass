import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from '@vue/server-renderer';
import OffersPanel from '../../src/renderer/OffersPanel.vue';
import { I18n, type Dictionary } from '../../src/core/platform/i18n';
import ru from '../../locales/ru.json';
import type { TradeState } from '../../src/shared/ipc';
import { OfferBook } from '../../src/core/features/offers/book';
import { parseTradeRequest } from '../../src/core/platform/client-log/trade-line';

const translator = new I18n({ ru: ru as Dictionary }, 'ru');
async function render(overrides: Partial<TradeState> = {}): Promise<string> {
  vi.stubGlobal('window', { marketRitual: {} });
  const state: TradeState = { active: [], history: [], outgoing: [], selectedId: null, overflow: 0, revision: 1,
    logStatus: 'disabled', doNotDisturb: false, sound: { enabled: false, volume: 0 }, notify: false, ...overrides };
  return renderToString(createSSRApp({ render: () => h(OffersPanel, {
    trade: state, snapshot: null, viewport: { x: 0, y: 0, width: 1920, height: 1080 }, language: 'ru',
    t: (key: string, vars?: Record<string, string | number>) => translator.t(key, vars),
  }) }));
}
afterEach(() => vi.unstubAllGlobals());

describe('trade card rendering without desktop access', () => {
  it('displays an unpriced request without a zero price or currency icon and merges repeats',async()=>{
    const text='@От кого Buyer: Здравствуйте, хочу купить у вас Властный Сапфир взаимодействия в лиге Test (секция "Самоцветы"; позиция: 24 столбец, 2 ряд)';
    const event=parseTradeRequest(text)!;expect(event).not.toBeNull();
    const book=new OfferBook();book.ingest(event,'a',1000);book.ingest(event,'b',2000);
    expect(book.snapshot().active).toHaveLength(1);expect(book.snapshot().active[0]?.repeats).toBe(2);
    const html=await render({...book.snapshot(),logStatus:'reading'});expect(html).toContain('Цена не указана');expect(html).toContain('Самоцветы');expect(html).toContain('24');expect(html).not.toContain('currency-icon');
  });
  it('explains why the queue is empty when log access is disabled', async () => {
    const html = await render();
    expect(html).toContain('Приём запросов выключен');
    expect(html).toContain('Входящих запросов нет.');
    expect(html).toContain('offer-message-area');
    expect(html).not.toContain('offers.log.disabled');
  });
  it('shows buyer, requested tab and clipboard actions with safe text rendering', async () => {
    const event = parseTradeRequest('@От кого Buyer: хочу купить у вас Шлем за 2 divine в лиге Тест (секция "Продажа"; позиция: 2 столбец, 3 ряд)')!;
    const book = new OfferBook(); book.ingest({ ...event, item: '<script>bad</script>' }, 'a', 1000);
    const html = await render({ ...book.snapshot(), logStatus: 'reading' });
    expect(html).toContain('Buyer');
    expect(html).toContain('Продажа');
    expect(html).toContain('title="Пригласить"');
    expect(html).toContain('Вкладка «Продажа» открыта');
    expect(html).toContain('&lt;script&gt;bad&lt;/script&gt;');
    expect(html).not.toContain('<script>bad</script>');
  });
  it('shows DND and overflow instead of hiding those conditions', async () => {
    const html = await render({ doNotDisturb: true, overflow: 3 });
    expect(html).toContain('Не беспокоить');
    expect(html).toContain('Старых запросов перенесено в историю: 3');
  });
});
