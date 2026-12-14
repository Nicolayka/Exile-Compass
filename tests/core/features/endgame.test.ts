import { describe, expect, it } from 'vitest';
import { dangerousWaystoneMods, trialRoute, type TrialRoom } from '../../../src/core/features/endgame';
import { parseItemString } from '../../../src/core/features/price-check/item-parser';

const room = (id: number, from: string, risk = 0, reward = 0, blocked = false): TrialRoom =>
  ({ id, from, name: '', risk, reward, blocked });

describe('Trial of the Sekhemas route', () => {
  it('avoids blocked rooms, minimizes risk and uses reward to break ties', () => {
    const rooms = [room(1, '0', 2, 5), room(2, '0', 1, 1), room(3, '0', 1, 3), room(4, '0', 0, 5, true), room(5, '1, 2, 3, 4')];
    expect(trialRoute(rooms, 5).route).toEqual({ ids: [3, 5], risk: 1, reward: 3 });
  });

  it('reports unreachable and invalid paths separately', () => {
    expect(trialRoute([room(1, '0', 0, 0, true), room(2, '1')], 2).route).toBeUndefined();
    expect(trialRoute([room(1, '0'), room(2, '4')], 2)).toEqual({ invalidRoom: 2 });
  });
});

it('matches only waystone modifiers using the copied game text', () => {
  const item = parseItemString('Класс предмета: Путевые камни\nРедкость: Волшебный\nПутевой камень\n--------\n{ Суффикс "пример" (Уровень: 1) }\n30% снижение скорости восстановления');
  expect(dangerousWaystoneMods(item, '\nСКОРОСТИ  восстановления\n')).toEqual(['30% снижение скорости восстановления']);
  expect(dangerousWaystoneMods({ ...item, itemClass: 'Жезлы' }, 'скорости восстановления')).toEqual([]);
});
