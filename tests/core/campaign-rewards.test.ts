import { expect, test } from 'vitest';
import { campaignGuide } from '../../src/core/features/area-guide';
import { AreaProgress } from '../../src/core/features/area-progress';
import { campaignActs, campaignRewards, campaignRewardStatus } from '../../src/core/features/campaign-rewards';
import { campaignRewardSignals, rewardIdForGrant } from '../../src/core/features/campaign-reward-signals';
import { CampaignRewardHistory } from '../../src/core/features/campaign-reward-history';

test('all acts have localized rewards with a known location and instructions', () => {
  expect([...new Set(campaignRewards.map(entry => entry.act))]).toEqual(campaignActs);
  expect(new Set(campaignRewards.map(entry => entry.id)).size).toBe(campaignRewards.length);
  expect(Object.keys(campaignRewardSignals).sort()).toEqual(campaignRewards.map(entry => entry.id).sort());
  for (const entry of campaignRewards) {
    expect(campaignGuide[entry.area]?.title.every(Boolean), entry.id).toBe(true);
    expect(entry.reward.every(Boolean), entry.id).toBe(true);
    expect((entry.objective ?? campaignGuide[entry.area]?.optional)?.every(Boolean), entry.id).toBe(true);
  }
});

test('campaign rewards show the current act and require a reward-specific log entry', () => {
  const progress = new AreaProgress();
  const history = new CampaignRewardHistory();
  const status = () => campaignRewardStatus(progress.area?.id, id => history.received(42, id));
  const log = (level: string, message: string) => {
    const raw = `2026/12/14 01:04:05 2933343 2caa1679 [${level} Client 42] ${message}`;
    progress.observe(raw);
    history.observe(raw);
  };
  log('DEBUG', 'Generating level 2 area "G1_12" with seed 123');
  log('INFO', 'The King in the Mists: We will meet again...');
  expect(progress.completed('g1_12')).toContain('bosses');
  expect(status()).toEqual({ currentAct: 1, currentArea: 'g1_12', confirmed: [] });
  log('DEBUG', 'Generating level 2 area "G1_2" with seed 123');
  log('INFO', ': TestHero has received +10% to [Resistances|Cold Resistance].');
  log('DEBUG', 'Generating level 65 area "G_Endgame_Town" with seed 123');
  expect(status()).toEqual({ currentAct: 6, currentArea: 'g_endgame_town', confirmed: ['beira'] });
  progress.reset();
  expect(status()).toEqual({ currentAct: null, currentArea: null, confirmed: [] });
});

test('matches localized grants, separates tattoos and ignores unrelated or legacy rewards', () => {
  expect(rewardIdForGrant('g1_12', '+30 к духу')).toBe('king');
  expect(rewardIdForGrant('g3_7', '+30 to Spirit')).toBe('ignagduk');
  expect(rewardIdForGrant('g4_4_2', '+5% к сопротивлению холоду')).toBe('tasalio');
  expect(rewardIdForGrant('g4_4_2', '+5 to Strength')).toBe('ngamahu');
  expect(rewardIdForGrant('g5_town', '5% увеличения максимума здоровья')).toBe('supply');
  expect(rewardIdForGrant('g1_11', '2 очка пассивных умений для набора оружия')).toBe('crowbell');
  expect(rewardIdForGrant('c_g1_11', '2 очка пассивных умений для набора оружия')).toBeUndefined();
  expect(rewardIdForGrant('g_endgame_town', 'очков пассивных умений Атласа: 2')).toBeUndefined();
  expect(rewardIdForGrant('hideoutcanal', 'очков пассивных умений: 2')).toBeUndefined();
});
