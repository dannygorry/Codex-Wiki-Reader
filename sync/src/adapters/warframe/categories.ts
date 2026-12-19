import type { Category } from '@codex/shared';

const GAME_ID = 'warframe';

const defs: [id: string, name: string][] = [
  ['warframes', 'Warframes'],
  ['primary', 'Primary'],
  ['secondary', 'Secondary'],
  ['melee', 'Melee'],
  ['arch-gun', 'Arch-Guns'],
  ['arch-melee', 'Arch-Melee'],
  ['companion-weapons', 'Companion Weapons'],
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
