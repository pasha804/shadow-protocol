export type RpsElement = 'rock' | 'paper' | 'scissors';
export type RpsRarity = 'mythic' | 'legendary' | 'rare' | 'uncommon' | 'common';

export interface RpsCard {
  id: string;
  name: string;
  rarity: RpsRarity;
  element: RpsElement;
  hp: number;
  power: number;
  attackName: string;
  attackDmg: number;
  image: string;
}

export const RPS_RARITY_META: Record<
  RpsRarity,
  { label: string; stars: string; hex: string; glow: string }
> = {
  mythic: { label: 'MYTHIC CLAN', stars: '★★★★★', hex: '#F43F5E', glow: 'rgba(244, 63, 94, 0.55)' },
  legendary: { label: 'LEGENDARY', stars: '★★★★', hex: '#F59E0B', glow: 'rgba(245, 158, 11, 0.55)' },
  rare: { label: 'RARE', stars: '★★★', hex: '#38BDF8', glow: 'rgba(56, 189, 248, 0.5)' },
  uncommon: { label: 'UNCOMMON', stars: '★★', hex: '#34D399', glow: 'rgba(52, 211, 153, 0.42)' },
  common: { label: 'COMMON', stars: '★', hex: '#94A3B8', glow: 'rgba(148, 163, 184, 0.35)' }
};

export const RPS_ELEMENT_META: Record<
  RpsElement,
  { label: string; icon: string; hex: string; beats: RpsElement }
> = {
  rock: { label: 'ROCK', icon: '✊', hex: '#EF4444', beats: 'scissors' },
  paper: { label: 'PAPER', icon: '✋', hex: '#3B82F6', beats: 'rock' },
  scissors: { label: 'SCISSORS', icon: '✌️', hex: '#22C55E', beats: 'paper' }
};

const RPS_CDN = 'https://cdn.jsdelivr.net/gh/pasha804/shadow-protocol@600f3e7/public/cards/rps';

/** All 59 authentic cards cataloged directly from the user's CARDS collection */
export const RPS_CARDS: RpsCard[] = [
  // Sheet 1: Mythic Clan (5), Legendary (4), Rare (3)
  { id: 'rps_01', name: 'HYUGA CLAN • BYAKUGAN PULSE', rarity: 'mythic', element: 'scissors', hp: 14600, power: 13300, attackName: 'Gentle Fist Astral Pulse', attackDmg: 1340, image: `${RPS_CDN}/rps_01.webp` },
  { id: 'rps_02', name: 'UZUMAKI CLAN • SEALING VORTEX', rarity: 'mythic', element: 'paper', hp: 14800, power: 13500, attackName: 'Crimson Sealing Chains', attackDmg: 1380, image: `${RPS_CDN}/rps_02.webp` },
  { id: 'rps_03', name: 'SENJU CLAN • PRIMORDIAL WOOD', rarity: 'mythic', element: 'rock', hp: 15100, power: 13800, attackName: 'Primordial Nature Surge', attackDmg: 1420, image: `${RPS_CDN}/rps_03.webp` },
  { id: 'rps_04', name: 'OTSUTSUKI CLAN • CELESTIAL VOID', rarity: 'mythic', element: 'paper', hp: 15500, power: 14200, attackName: 'Truth-Seeker Void Rift', attackDmg: 1490, image: `${RPS_CDN}/rps_04.webp` },
  { id: 'rps_05', name: 'UCHIHA CLAN • CRIMSON ECLIPSE', rarity: 'mythic', element: 'scissors', hp: 14900, power: 13600, attackName: 'Eclipse & Susanoo Aura', attackDmg: 1400, image: `${RPS_CDN}/rps_05.webp` },
  { id: 'rps_06', name: 'MADARA UCHIHA • SIX PATHS', rarity: 'legendary', element: 'rock', hp: 15000, power: 13800, attackName: 'Infinite Tsukuyomi Orb', attackDmg: 1450, image: `${RPS_CDN}/rps_06.webp` },
  { id: 'rps_07', name: 'SASUKE UCHIHA • RINNEGAN', rarity: 'legendary', element: 'scissors', hp: 14400, power: 13100, attackName: "Indra's Arrow Lightning", attackDmg: 1340, image: `${RPS_CDN}/rps_07.webp` },
  { id: 'rps_08', name: 'NARUTO UZUMAKI • SIX PATHS', rarity: 'legendary', element: 'scissors', hp: 14500, power: 13200, attackName: 'Six Paths Rasenshuriken', attackDmg: 1350, image: `${RPS_CDN}/rps_08.webp` },
  { id: 'rps_09', name: 'HASHIRAMA SENJU • GOD OF SHINOBI', rarity: 'legendary', element: 'rock', hp: 14300, power: 13000, attackName: 'Sage Art: Wood Golem', attackDmg: 1320, image: `${RPS_CDN}/rps_09.webp` },
  { id: 'rps_10', name: 'KAGUYA OTSUTSUKI • RABBIT GODDESS', rarity: 'rare', element: 'paper', hp: 12100, power: 10750, attackName: 'Expansive Truth-Seeker', attackDmg: 1050, image: `${RPS_CDN}/rps_10.webp` },
  { id: 'rps_11', name: 'SASUKE UCHIHA • MANGEKYOU', rarity: 'rare', element: 'scissors', hp: 11600, power: 10300, attackName: 'Amaterasu Flames', attackDmg: 990, image: `${RPS_CDN}/rps_11.webp` },
  { id: 'rps_12', name: 'OBITO UCHIHA • TEN-TAILS', rarity: 'rare', element: 'paper', hp: 12500, power: 11100, attackName: 'Truth-Seeking Orbs', attackDmg: 1080, image: `${RPS_CDN}/rps_12.webp` },

  // Sheet 2: Rare (6) + Uncommon (6)
  { id: 'rps_13', name: 'MADARA UCHIHA • EDO TENSEI', rarity: 'rare', element: 'rock', hp: 12800, power: 11400, attackName: 'Shattered Heaven Meteor', attackDmg: 1120, image: `${RPS_CDN}/rps_13.webp` },
  { id: 'rps_14', name: 'MINATO NAMIKAZE • FLYING RAIJIN', rarity: 'rare', element: 'scissors', hp: 12900, power: 11500, attackName: 'Flying Raijin: Guiding Thunder', attackDmg: 1130, image: `${RPS_CDN}/rps_14.webp` },
  { id: 'rps_15', name: 'NARUTO UZUMAKI • KCM', rarity: 'rare', element: 'scissors', hp: 11500, power: 10200, attackName: 'Planetary Rasengan', attackDmg: 980, image: `${RPS_CDN}/rps_15.webp` },
  { id: 'rps_16', name: 'ITACHI UCHIHA • SUSANOO', rarity: 'rare', element: 'scissors', hp: 12400, power: 11000, attackName: 'Totsuka Blade Slash', attackDmg: 1060, image: `${RPS_CDN}/rps_16.webp` },
  { id: 'rps_17', name: 'NAGATO • SIX PATHS', rarity: 'rare', element: 'paper', hp: 12000, power: 10700, attackName: 'Chibaku Tensei', attackDmg: 1020, image: `${RPS_CDN}/rps_17.webp` },
  { id: 'rps_18', name: 'MINATO NAMIKAZE • YELLOW FLASH', rarity: 'uncommon', element: 'scissors', hp: 9450, power: 8150, attackName: 'Flying Raijin: Level 2', attackDmg: 790, image: `${RPS_CDN}/rps_18.webp` },
  { id: 'rps_19', name: 'HASHIRAMA SENJU • FIRST HOKAGE', rarity: 'rare', element: 'rock', hp: 12200, power: 10800, attackName: 'Wood Dragon Jutsu', attackDmg: 1040, image: `${RPS_CDN}/rps_19.webp` },
  { id: 'rps_20', name: 'TSUNADE • FIFTH HOKAGE', rarity: 'uncommon', element: 'rock', hp: 9000, power: 7600, attackName: 'Heavenly Foot of Pain', attackDmg: 720, image: `${RPS_CDN}/rps_20.webp` },
  { id: 'rps_21', name: 'ROCK LEE • DRUNKEN FIST', rarity: 'uncommon', element: 'scissors', hp: 8800, power: 7500, attackName: 'Drunken Fist Strike', attackDmg: 710, image: `${RPS_CDN}/rps_21.webp` },
  { id: 'rps_22', name: 'ITACHI UCHIHA • AKATSUKI', rarity: 'uncommon', element: 'paper', hp: 8900, power: 7700, attackName: 'Tsukuyomi: Crow Illusion', attackDmg: 740, image: `${RPS_CDN}/rps_22.webp` },
  { id: 'rps_23', name: 'GAARA • KAZEKAGE', rarity: 'uncommon', element: 'paper', hp: 9050, power: 7650, attackName: 'Sand Tsunami', attackDmg: 730, image: `${RPS_CDN}/rps_23.webp` },
  { id: 'rps_24', name: 'JIRAIYA • TOAD SAGE', rarity: 'uncommon', element: 'rock', hp: 9100, power: 7800, attackName: 'Massive Rasengan', attackDmg: 760, image: `${RPS_CDN}/rps_24.webp` },

  // Sheet 3: Uncommon (10) + Common (2)
  { id: 'rps_25', name: 'SHIKAMARU NARA • SHADOW MASTER', rarity: 'uncommon', element: 'paper', hp: 9100, power: 7900, attackName: 'Shadow Possession Bind', attackDmg: 760, image: `${RPS_CDN}/rps_25.webp` },
  { id: 'rps_26', name: 'MIGHT GUY • EIGHT GATES', rarity: 'uncommon', element: 'rock', hp: 9300, power: 8000, attackName: 'Hirudora', attackDmg: 780, image: `${RPS_CDN}/rps_26.webp` },
  { id: 'rps_27', name: 'PAIN • DEVA PATH', rarity: 'uncommon', element: 'rock', hp: 9600, power: 8300, attackName: 'Almighty Push', attackDmg: 810, image: `${RPS_CDN}/rps_27.webp` },
  { id: 'rps_28', name: 'KAKASHI HATAKE • SHARINGAN', rarity: 'uncommon', element: 'scissors', hp: 8400, power: 7300, attackName: 'Lightning Blade', attackDmg: 690, image: `${RPS_CDN}/rps_28.webp` },
  { id: 'rps_29', name: 'OROCHIMARU • SANNIN', rarity: 'uncommon', element: 'paper', hp: 9200, power: 7750, attackName: 'Summoning: Manda', attackDmg: 750, image: `${RPS_CDN}/rps_29.webp` },
  { id: 'rps_30', name: 'KONAN • PAPER ANGEL', rarity: 'uncommon', element: 'paper', hp: 9150, power: 7850, attackName: 'Dance of the Shikigami', attackDmg: 770, image: `${RPS_CDN}/rps_30.webp` },
  { id: 'rps_31', name: 'SASUKE UCHIHA • CURSE MARK', rarity: 'uncommon', element: 'rock', hp: 8600, power: 7400, attackName: 'Chidori: Dark Lightning', attackDmg: 710, image: `${RPS_CDN}/rps_31.webp` },
  { id: 'rps_32', name: 'TOBIRAMA SENJU • SECOND HOKAGE', rarity: 'uncommon', element: 'paper', hp: 9800, power: 8500, attackName: 'Water Dragon Blast', attackDmg: 840, image: `${RPS_CDN}/rps_32.webp` },
  { id: 'rps_33', name: 'KILLER BEE • EIGHT-TAILS', rarity: 'uncommon', element: 'scissors', hp: 9700, power: 8400, attackName: 'Lariat: Eight-Tails', attackDmg: 820, image: `${RPS_CDN}/rps_33.webp` },
  { id: 'rps_34', name: 'NARUTO UZUMAKI • SAGE MODE', rarity: 'uncommon', element: 'scissors', hp: 8500, power: 7200, attackName: 'Rasenshuriken', attackDmg: 680, image: `${RPS_CDN}/rps_34.webp` },
  { id: 'rps_35', name: 'SHINO ABURAME', rarity: 'common', element: 'paper', hp: 3600, power: 3200, attackName: 'Insect Clone', attackDmg: 230, image: `${RPS_CDN}/rps_35.webp` },
  { id: 'rps_36', name: 'ZABUZA MOMOCHI', rarity: 'common', element: 'scissors', hp: 4150, power: 3750, attackName: 'Water Dragon Jutsu', attackDmg: 280, image: `${RPS_CDN}/rps_36.webp` },

  // Sheet 4: Common (12)
  { id: 'rps_37', name: 'KABUTO YAKUSHI', rarity: 'common', element: 'scissors', hp: 3900, power: 3500, attackName: 'Chakra Scalpel', attackDmg: 250, image: `${RPS_CDN}/rps_37.webp` },
  { id: 'rps_38', name: 'KAKUZU', rarity: 'common', element: 'rock', hp: 4200, power: 3800, attackName: 'Earth Grudge Fear', attackDmg: 250, image: `${RPS_CDN}/rps_38.webp` },
  { id: 'rps_39', name: 'SASORI', rarity: 'common', element: 'scissors', hp: 4050, power: 3650, attackName: 'Puppet: Iron Sand', attackDmg: 280, image: `${RPS_CDN}/rps_39.webp` },
  { id: 'rps_40', name: 'HAKU', rarity: 'common', element: 'paper', hp: 3850, power: 3450, attackName: 'Ice Crystal Mirrors', attackDmg: 240, image: `${RPS_CDN}/rps_40.webp` },
  { id: 'rps_41', name: 'IRUKA SENSEI', rarity: 'common', element: 'paper', hp: 3500, power: 2950, attackName: 'Shuriken Barrage', attackDmg: 200, image: `${RPS_CDN}/rps_41.webp` },
  { id: 'rps_42', name: 'NARUTO UZUMAKI • GENIN', rarity: 'common', element: 'paper', hp: 3800, power: 3200, attackName: 'Shadow Clone Jutsu', attackDmg: 250, image: `${RPS_CDN}/rps_42.webp` },
  { id: 'rps_43', name: 'KONOHAMARU SARUTOBI', rarity: 'common', element: 'rock', hp: 3200, power: 2700, attackName: 'Shadow Clone Trick', attackDmg: 190, image: `${RPS_CDN}/rps_43.webp` },
  { id: 'rps_44', name: 'ROCK LEE', rarity: 'common', element: 'rock', hp: 4000, power: 3600, attackName: 'Primary Lotus', attackDmg: 300, image: `${RPS_CDN}/rps_44.webp` },
  { id: 'rps_45', name: 'DEIDARA', rarity: 'common', element: 'paper', hp: 4000, power: 3650, attackName: 'Exploding Clay: C1', attackDmg: 270, image: `${RPS_CDN}/rps_45.webp` },
  { id: 'rps_46', name: 'KISAME HOSHIGAKI', rarity: 'common', element: 'rock', hp: 4250, power: 3850, attackName: 'Shark Bomb Jutsu', attackDmg: 290, image: `${RPS_CDN}/rps_46.webp` },
  { id: 'rps_47', name: 'HIDAN', rarity: 'common', element: 'scissors', hp: 3950, power: 3550, attackName: 'Triple-Bladed Scythe', attackDmg: 260, image: `${RPS_CDN}/rps_47.webp` },
  { id: 'rps_48', name: 'SASUKE UCHIHA • GENIN', rarity: 'common', element: 'scissors', hp: 3900, power: 3400, attackName: 'Fire Style: Fireball Jutsu', attackDmg: 280, image: `${RPS_CDN}/rps_48.webp` },

  // Sheet 5: Common (11)
  { id: 'rps_49', name: 'OROCHIMARU • BASE', rarity: 'common', element: 'paper', hp: 4300, power: 3900, attackName: 'Hidden Shadow Snake Hands', attackDmg: 300, image: `${RPS_CDN}/rps_49.webp` },
  { id: 'rps_50', name: 'TENTEN', rarity: 'common', element: 'scissors', hp: 3450, power: 3000, attackName: 'Weapon Barrage', attackDmg: 220, image: `${RPS_CDN}/rps_50.webp` },
  { id: 'rps_51', name: 'HINATA HYUGA', rarity: 'common', element: 'paper', hp: 3600, power: 3000, attackName: 'Gentle Fist', attackDmg: 230, image: `${RPS_CDN}/rps_51.webp` },
  { id: 'rps_52', name: 'CHOJI AKIMICHI', rarity: 'common', element: 'rock', hp: 3700, power: 3100, attackName: 'Human Bullet Tank', attackDmg: 240, image: `${RPS_CDN}/rps_52.webp` },
  { id: 'rps_53', name: 'INO YAMANAKA', rarity: 'common', element: 'paper', hp: 3300, power: 2800, attackName: 'Mind Transfer Jutsu', attackDmg: 210, image: `${RPS_CDN}/rps_53.webp` },
  { id: 'rps_54', name: 'SAKURA HARUNO', rarity: 'common', element: 'rock', hp: 3400, power: 2900, attackName: 'Chakra Punch', attackDmg: 210, image: `${RPS_CDN}/rps_54.webp` },
  { id: 'rps_55', name: 'KAKASHI HATAKE', rarity: 'common', element: 'scissors', hp: 4200, power: 3800, attackName: 'Lightning Blade', attackDmg: 320, image: `${RPS_CDN}/rps_55.webp` },
  { id: 'rps_56', name: 'NEJI HYUGA', rarity: 'common', element: 'scissors', hp: 3950, power: 3550, attackName: 'Eight Trigrams: 64 Palms', attackDmg: 290, image: `${RPS_CDN}/rps_56.webp` },
  { id: 'rps_57', name: 'GAARA • SAND', rarity: 'common', element: 'rock', hp: 4100, power: 3700, attackName: 'Sand Shield', attackDmg: 260, image: `${RPS_CDN}/rps_57.webp` },
  { id: 'rps_58', name: 'KIBA & AKAMARU', rarity: 'common', element: 'scissors', hp: 3650, power: 3250, attackName: 'Fang Over Fang', attackDmg: 250, image: `${RPS_CDN}/rps_58.webp` },
  { id: 'rps_59', name: 'SHIKAMARU NARA', rarity: 'common', element: 'paper', hp: 3500, power: 3100, attackName: 'Shadow Possession Jutsu', attackDmg: 240, image: `${RPS_CDN}/rps_59.webp` }
];

export const RPS_CARD_MAP: Record<string, RpsCard> = Object.fromEntries(
  RPS_CARDS.map((c) => [c.id, c])
);
