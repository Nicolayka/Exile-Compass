export const campaignActs = [1, 2, 3, 4, 5, 6] as const;
export type CampaignAct = typeof campaignActs[number];
type Text = readonly [ru: string, en: string];

export type CampaignReward = {
  id: string;
  act: CampaignAct;
  area: string;
  reward: Text;
  objective?: Text;
};

const passivePoints: Text = ['+2 пассивных очка и +2 очка для наборов оружия', '+2 Passive Skill Points and +2 Weapon Set Passive Skill Points'];
const ascendancy: Text = ['2 очка Восхождения за первое прохождение', '2 Ascendancy points for the first qualifying clear'];

export const campaignRewards: readonly CampaignReward[] = [
  { id: 'beira', act: 1, area: 'g1_2', reward: ['+10% к сопротивлению холоду', '+10% to Cold Resistance'], objective: ['Победите Бейру и используйте голову зимней волчицы.', 'Defeat Beira and use the Head of the Winter Wolf.'] },
  { id: 'crowbell', act: 1, area: 'g1_11', reward: passivePoints, objective: ['Победите Вороний колокол за большими воротами и используйте книгу.', 'Defeat the Crowbell beyond the great gates and use the book.'] },
  { id: 'king', act: 1, area: 'g1_12', reward: ['+30 духа', '+30 Spirit'], objective: ['Пройдите три малых ритуала, победите Короля в туманах и используйте череп.', 'Finish the three minor rituals, defeat the King in the Mists and use the skull.'] },
  { id: 'lute', act: 1, area: 'g1_13_1', reward: passivePoints, objective: ['Найдите лютню в доме и верните её Уне в лагерь. Используйте книгу.', 'Find the lute in the house, give it to Una at the encampment and use the book.'] },
  { id: 'candlemass', act: 1, area: 'g1_15', reward: ['+20 к максимуму здоровья', '+20 to Maximum Life'], objective: ['Найдите Псалом безумия, победите Кэндлмасса и используйте его сущность.', 'Find the Psalm of Madness, beat Candlemass and use his essence.'] },

  { id: 'sekhemas', act: 2, area: 'g2_13', reward: ascendancy, objective: ['Пройдите испытание с барьей Балбалы, полученной на Тропе предателя.', 'Clear the trial with Balbala’s Barya from Traitor’s Passage.'] },
  { id: 'kabala', act: 2, area: 'g2_4_1', reward: passivePoints, objective: ['Победите Кабалу и используйте книгу.', 'Defeat Kabala and use the book.'] },
  { id: 'vows', act: 2, area: 'g2_6', reward: ['Бонус оберегов на выбор', 'One charm bonus of your choice'], objective: ['Принесите реликвии из Кета и Пустошей мастодонтов к медальону.', 'Bring the relics from Keth and the Mastodon Badlands to the medallion.'] },
  { id: 'letter', act: 2, area: 'g2_8', reward: passivePoints, objective: ['Подберите последнее письмо у павшей декхары, отдайте его Шамбрин и используйте книгу.', 'Collect the Final Letter from the Fallen Dekhara, give it to Shambrin and use the book.'] },
  { id: 'garukhan', act: 2, area: 'g2_9_2', reward: ['+10% к сопротивлению молнии', '+10% to Lightning Resistance'], objective: ['Активируйте монумент сестёр Гарухан и завершите встречу.', 'Activate the Sisters of Garukhan monument and finish the encounter.'] },

  { id: 'silverfist', act: 3, area: 'g3_3', reward: passivePoints, objective: ['Победите Могучего Серебряного Кулака и используйте книгу.', 'Defeat Mighty Silverfist and use the book.'] },
  { id: 'venom', act: 3, area: 'g3_4', reward: ['Один постоянный бонус от зелья', 'One permanent Venom Draught bonus'] },
  { id: 'chaos', act: 3, area: 'g3_10_airlock', reward: ['2 очка Восхождения за подходящее испытание', '2 Ascendancy points for a qualifying trial'], objective: ['Пройдите испытание с ультиматумом химеры. Новые очки зависят от уже пройденных испытаний.', 'Use the Chimeral Inscribed Ultimatum. New points depend on the trials already completed.'] },
  { id: 'blackjaw', act: 3, area: 'g3_6_1', reward: ['+10% к сопротивлению огню', '+10% to Fire Resistance'], objective: ['Откройте боковую камеру малым ядром души. Победите Чёрную Челюсть и используйте ядро пламени.', 'Open the side chamber with a Small Soul Core, defeat Blackjaw and use the Flame Core.'] },
  { id: 'ignagduk', act: 3, area: 'g3_7', reward: ['+30 духа', '+30 Spirit'], objective: ['Победите Игнагдук и используйте выпавший череп.', 'Defeat Ignagduk and use the skull she drops.'] },
  { id: 'heart', act: 3, area: 'g3_16', reward: passivePoints },

  { id: 'medicine', act: 4, area: 'g4_3_1', reward: ['Один постоянный урок на выбор', 'One permanent Lesson of your choice'], objective: ['Победите Великого белого и принесите акулий плавник Каймане в Нгакану.', 'Defeat the Great White One and bring the Shark Fin to Kaimana on Ngakanu.'] },
  { id: 'dark-mists', act: 4, area: 'g4_2_2', reward: passivePoints },
  { id: 'blind-beast', act: 4, area: 'g4_1_1', reward: ['+10% к сопротивлению молнии', '+10% to Lightning Resistance'], objective: ['Победите Слепого зверя и выпейте сульфитное зелье.', 'Defeat the Blind Beast and drink the Sulphite Potion.'] },
  { id: 'justice', act: 4, area: 'g4_5_1', reward: ['30% к восстановлению здоровья или маны флаконами', '30% increased Life or Mana Recovery from Flasks'] },
  { id: 'navali', act: 4, area: 'g4_4_1', reward: ['5% увеличения максимума маны', '5% increased maximum Mana'] },
  { id: 'tawhoa', act: 4, area: 'g4_4_2', reward: ['+5 к ловкости или +5% к сопротивлению молнии', '+5 Dexterity or +5% Lightning Resistance'], objective: ['Пройдите испытание Тавхоа и выберите татуировку.', 'Complete Tawhoa’s Test and choose a tattoo.'] },
  { id: 'tasalio', act: 4, area: 'g4_4_2', reward: ['+5 к интеллекту или +5% к сопротивлению холоду', '+5 Intelligence or +5% Cold Resistance'], objective: ['Пройдите испытание Тасалио и выберите татуировку.', 'Complete Tasalio’s Test and choose a tattoo.'] },
  { id: 'ngamahu', act: 4, area: 'g4_4_2', reward: ['+5 к силе или +5% к сопротивлению огню', '+5 Strength or +5% Fire Resistance'], objective: ['Пройдите испытание Нгамаху и выберите татуировку.', 'Complete Ngamahu’s Test and choose a tattoo.'] },
  { id: 'ancestors', act: 4, area: 'g4_4_3', reward: passivePoints, objective: ['Получите серебряную монету у Ямы Белого и заберите татуировку у Навали.', 'Recover Yama the White’s Silver Coin and collect the tattoo from Navali.'] },

  { id: 'supply', act: 5, area: 'g5_3_1', reward: ['5% увеличения максимума здоровья', '5% increased maximum Life'], objective: ['Уничтожьте гнёзда у колеса, сдайте задание Эльвиниану и используйте флакон.', 'Destroy the nests at the waterwheel, report to Elwynian and use the vial.'] },
  { id: 'veronica', act: 5, area: 'g5_6', reward: passivePoints },
  { id: 'blighted', act: 5, area: 'g5_8_2', reward: ['+40 духа', '+40 Spirit'], objective: ['Заберите череп из заражённого склепа и используйте его.', 'Recover the skull from the Blighted Crypt and use it.'] },
  { id: 'armando', act: 5, area: 'g5_4', reward: passivePoints },

  { id: 'oriana', act: 6, area: 'g6_5', reward: passivePoints },
  { id: 'doryani', act: 6, area: 'g_endgame_town', reward: passivePoints, objective: ['После победы над Зверем поговорите с Дориани в убежище у зиккурата и используйте книгу.', 'After defeating the Beast, speak to Doryani in the Ziggurat Refuge and use the book.'] },
];

export function campaignActForArea(area: string | undefined): CampaignAct | null {
  if (area === 'g_endgame_town') return 6;
  const act = Number(/^g([1-6])_/u.exec(area ?? '')?.[1]);
  return campaignActs.find(value => value === act) ?? null;
}

export type CampaignRewardStatus = { context?:string; character?:string|null; currentAct: CampaignAct | null; currentArea: string | null; confirmed: string[] };

export function campaignRewardStatus(area: string | undefined, hasReward: (id: string) => boolean): CampaignRewardStatus {
  return {
    currentAct: campaignActForArea(area),
    currentArea: area ?? null,
    confirmed: area ? campaignRewards.filter(entry => hasReward(entry.id)).map(entry => entry.id) : [],
  };
}
