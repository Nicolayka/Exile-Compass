import { campaignRewards } from './campaign-rewards';
import type { ClientLogLine } from '../platform/client-log/line';

const points = /^(?:\+?2 (?:weapon set )?passive skill points|2 очка пассивных умений для набора оружия|очков пассивных умений: 2)$/iu;
const ascendancy = /^(?:\+?2 ascendancy points|2 очка восхождения|очков восхождения: 2)$/iu;
const cold = /^\+10% (?:to cold resistance|к сопротивлению холоду)$/iu;
const fire = /^\+10% (?:to fire resistance|к сопротивлению огню)$/iu;
const lightning = /^\+10% (?:to lightning resistance|к сопротивлению молнии)$/iu;
const spirit30 = /^\+30 (?:to )?(?:spirit|к духу)$/iu;
export const campaignRewardSignals: Readonly<Record<string, RegExp>> = {
  beira: cold,
  crowbell: points,
  king: spirit30,
  lute: points,
  candlemass: /^\+20 (?:to maximum life|к максимуму здоровья)$/iu,
  sekhemas: ascendancy,
  kabala: points,
  vows: /^(?:\+1 (?:charm slot|к количеству гнёзд для оберегов)|30% (?:increased charm (?:duration|charges gained)|увеличение (?:времени действия оберегов|количества получаемых зарядов оберегов)))$/iu,
  letter: points,
  garukhan: lightning,
  silverfist: points,
  venom: /^(?:25% (?:increased mana regeneration rate|повышение скорости регенерации маны)|30% (?:increased elemental ailment threshold|увеличение порога стихийных состояний)|15% (?:reduced effect of slowing debuffs on you|ослабление влияния замедления от отрицательных эффектов на вас))$/iu,
  chaos: ascendancy,
  blackjaw: fire,
  ignagduk: spirit30,
  heart: points,
  medicine: /^(?:30% (?:increased global defences|увеличение общих защитных свойств)|\d+% (?:increased elemental armour, deflection and energy shield recharge|увеличение стихийной брони, отклонения и перезарядки энергетического щита))$/iu,
  'dark-mists': points,
  'blind-beast': lightning,
  justice: /^30% (?:increased (?:life|mana) recovery from flasks|увеличение восстановления (?:здоровья|маны) от флаконов)$/iu,
  navali: /^5% (?:increased maximum mana|увеличени[ея] максимума маны)$/iu,
  tawhoa: /^\+5 (?:to dexterity|к ловкости)$|^\+5% (?:to lightning resistance|к сопротивлению молнии)$/iu,
  tasalio: /^\+5 (?:to intelligence|к интеллекту)$|^\+5% (?:to cold resistance|к сопротивлению холоду)$/iu,
  ngamahu: /^\+5 (?:to strength|к силе)$|^\+5% (?:to fire resistance|к сопротивлению огню)$/iu,
  ancestors: points,
  supply: /^5% (?:increased maximum life|увеличени[ея] максимума здоровья)$/iu,
  veronica: points,
  blighted: /^\+40 (?:to )?(?:spirit|к духу)$/iu,
  armando: points,
  oriana: points,
  doryani: points,
};

const turnInAreas: Readonly<Record<string, readonly string[]>> = {
  lute: ['g1_town'],
  letter: ['g2_town'],
  venom: ['g3_town'],
  blackjaw: ['g3_6_2', 'g3_town'],
  medicine: ['g4_11_1a', 'g4_11_1b'],
  'dark-mists': ['g4_town'],
  supply: ['g5_town'],
  veronica: ['g5_town'],
};

export function campaignGrant(line: ClientLogLine): { character: string; bonus: string } | undefined {
  if (line.level !== 'INFO') return undefined;
  const message = line.message.replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g, (_, token, label) => label ?? token);
  const match = /^: ([\p{L}\p{N}_-]+) (?:has received|получили) (.+)\.$/iu.exec(message);
  return match ? { character: match[1]!, bonus: match[2]! } : undefined;
}

export function rewardIdForGrant(area: string, bonus: string): string | undefined {
  const matching = campaignRewards.filter(entry =>
    (entry.area === area || turnInAreas[entry.id]?.includes(area)) && campaignRewardSignals[entry.id]?.test(bonus));
  return matching.length === 1 ? matching[0]?.id : undefined;
}
