import type { Category } from '@codex/shared';

const GAME_ID = 'warframe';

const defs: [id: string, name: string][] = [
  ['warframes', 'Warframes'],
  ['primary', 'Primary'],
  ['secondary', 'Secondary'],
  ['melee', 'Melee'],
  ['zaws', 'Zaws'],
  ['kitguns', 'Kitguns'],
  ['companions', 'Companions'],
  ['sentinels', 'Sentinels'],
  ['companion-weapons', 'Companion Weapons'],
  ['archwings', 'Archwings'],
  ['arch-gun', 'Arch-Guns'],
  ['arch-melee', 'Arch-Melee'],
  ['necramechs', 'Necramechs'],
  ['k-drives', 'K-Drives'],
  ['amps', 'Amps'],
  ['mods', 'Mods'],
];

export const warframeCategories: Category[] = defs.map(([id, name], sortOrder) => ({
  id,
  gameId: GAME_ID,
  name,
  group: 'gear',
  sortOrder,
  masterable: id !== 'mods',
}));
