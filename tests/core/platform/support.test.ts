import { describe, expect, it } from 'vitest';
import { defaultSettings, mergeSettings } from '../../../src/core/platform/settings';
import { acceleratorLabel, findAcceleratorConflicts, normalizeAccelerator } from '../../../src/core/platform/hotkeys';
import { prepareReply, renderTemplate } from '../../../src/core/features/offers/quick-replies';
import { formatRecord, redact, RingBuffer } from '../../../src/core/platform/logging';
import { retryDelayMs, TokenBucket } from '../../../src/core/platform/net/rate-limit';

describe('настройки', () => {
  it('сохраняет звук уведомления и поддерживает старые профили', () => {
    expect(mergeSettings({ sound: { enabled: true, volume: 0.25, preset: 'chime' } }).settings.sound)
      .toEqual({ enabled: true, volume: 0.25, preset: 'chime' });
    expect(mergeSettings({ sound: { enabled: false, volume: 0 } }).settings.sound.preset).toBe('classic');
    expect(mergeSettings({ sound: { preset: 'unknown' } }).settings.sound.preset).toBe('classic');
  });
  it('не содержат конфликтов клавиш по умолчанию (F-04)', () => {
    const settings = defaultSettings();
    const conflicts = findAcceleratorConflicts({
      ...settings.overlayHotkeys,
      ...Object.fromEntries(settings.quickReplies.map((reply) => [reply.id, reply.accelerator])),
    });

    expect(conflicts).toEqual([]);
  });

  it('отбрасывает битые значения и объясняет почему', () => {
    const { settings, problems } = mergeSettings({
      uiLanguage: 'de',
      overlay: { mode: 'window', scale: 12 },
      stashCalibration: { bad: { cellWidth: 'x' }, good: { cellWidth: 40, cellHeight: 40, originX: 1, originY: 2 } },
      quickReplies: [{ id: 'sold', accelerator: 'Ctrl+Alt+1' }],
    });

    expect(settings.uiLanguage).toBe('auto');
    expect(settings.overlay.mode).toBe('window');
    expect(settings.overlay.scale).toBe(1);
    expect(Object.keys(settings.stashCalibration)).toEqual(['good']);
    expect(settings.quickReplies.length).toBe(3);
    expect(problems.join(' ')).toContain('uiLanguage');
    expect(problems.join(' ')).toContain('overlay.scale');
  });

  it('сохраняет валидный набор быстрых ответов', () => {
    const { settings, problems } = mergeSettings({
      quickReplies: [{ id: 'no', accelerator: 'CommandOrControl+Alt+5', text: { ru: 'Нет', en: 'No' } }],
    });

    expect(settings.quickReplies).toEqual([{ id: 'no', accelerator: 'CommandOrControl+Alt+5', text: { ru: 'Нет', en: 'No' } }]);
    expect(problems).toEqual([]);
  });
});

describe('клавиши', () => {
  it('нормализует записи пользователя', () => {
    expect(normalizeAccelerator('ctrl+alt+d')).toBe('CommandOrControl+Alt+D');
    expect(normalizeAccelerator('Ctrl+Shift+F12')).toBe('CommandOrControl+Shift+F12');
    expect(normalizeAccelerator('ctrl+shift')).toBeNull();
    expect(normalizeAccelerator('')).toBeNull();
    expect(acceleratorLabel('CommandOrControl+Alt+C')).toBe('Ctrl + Alt + C');
  });

  it('нормализация идемпотентна: уже готовый акселератор не портится', () => {
    const once = normalizeAccelerator('CommandOrControl+Alt+H');
    expect(once).toBe('CommandOrControl+Alt+H');
    expect(normalizeAccelerator(once ?? '')).toBe(once);
    expect(normalizeAccelerator('COMMANDORCONTROL+ALT+H')).toBe('CommandOrControl+Alt+H');
    expect(normalizeAccelerator('ctrl+alt+shift+f12')).toBe('CommandOrControl+Alt+Shift+F12');
  });

  it('находит конфликт двух действий на одну клавишу', () => {
    expect(findAcceleratorConflicts({ a: 'CommandOrControl+Alt+1', b: 'ctrl+alt+1', c: 'CommandOrControl+Alt+2' })).toEqual([
      ['a', 'b'],
    ]);
  });
});

describe('быстрые ответы (F-23)', () => {
  const template = { id: 'wait', accelerator: 'CommandOrControl+Alt+3', text: { ru: 'Жди {time}', en: 'Wait {time}' } };

  it('подставляет переменные', () => {
    expect(renderTemplate('Продано, {name}!', { name: 'Иван' })).toBe('Продано, Иван!');
    expect(prepareReply(template, 'ru', { time: '5m' })).toEqual({ text: 'Жди 5m', unresolved: [] });
  });

  it('сообщает о неподставленных переменных, а не отдаёт пустоту', () => {
    expect(prepareReply(template, 'en', {})).toEqual({ text: 'Wait {time}', unresolved: ['time'] });
  });

  it('использует английский текст, когда язык en', () => {
    expect(prepareReply(template, 'en', { time: '3m' }).text).toBe('Wait 3m');
  });
});

describe('логирование и маскирование (F-63)', () => {
  it('маскирует токены, e-mail, адреса и длинные id', () => {
    expect(redact('token=abc123; POESESSID=deadbeef')).toBe('token=***; POESESSID=***');
    expect(redact('Authorization: Bearer aaa.bbb-ccc')).toBe('Authorization: Bearer ***');
    expect(redact('mail me at user@example.com')).toBe('mail me at ***@***');
    expect(redact('instance 134.168.255.199:21360')).toBe('instance ***:***');
    expect(redact('listing c66708d98d350298186753096dbe9bed7dedbcd6d02d740e32b161c0c5d0c49d')).toBe('listing ***');
  });

  it('форматирует запись с уровнем и областью', () => {
    const line = formatRecord({ at: Date.UTC(2026, 11, 12, 10, 0, 0), level: 'warn', scope: 'hotkeys', message: 'занято' });

    expect(line.startsWith('2026-12-12T10:00:00.000Z WARN  [hotkeys] занято')).toBe(true);
  });

  it('кольцевой буфер держит последние записи', () => {
    const buffer = new RingBuffer<number>(3);
    expect(() => new RingBuffer<number>(0)).toThrowError();

    for (const value of [1, 2, 3, 4, 5]) buffer.push(value);

    expect(buffer.toArray()).toEqual([3, 4, 5]);
    expect(buffer.size).toBe(3);
  });
});

describe('ограничение запросов (§5 п. 4)', () => {
  it('выдаёт токены по заполнению и ждёт восполнения', () => {
    let now = 0;
    const bucket = new TokenBucket({ capacity: 2, refillPerSecond: 1 }, () => now);

    expect(bucket.tryTake()).toBe(true);
    expect(bucket.tryTake()).toBe(true);
    expect(bucket.tryTake()).toBe(false);
    expect(bucket.msUntilAvailable()).toBe(1000);

    now = 1500;
    expect(bucket.tryTake()).toBe(true);
  });

  it('проверяет параметры', () => {
    expect(() => new TokenBucket({ capacity: 0, refillPerSecond: 1 })).toThrowError();
  });

  it('Retry-After важнее экспоненциальной задержки', () => {
    expect(retryDelayMs({ attempt: 3, retryAfterHeader: '7' })).toBe(7000);
    expect(retryDelayMs({ attempt: 1, baseMs: 1000, retryAfterHeader: '999999', capMs: 5000 })).toBe(5000);
    expect(retryDelayMs({ attempt: 2, baseMs: 1000, capMs: 60000 })).toBeGreaterThanOrEqual(2000);
    expect(retryDelayMs({ attempt: 99, baseMs: 1000, capMs: 30000 })).toBe(30000);
  });
});
