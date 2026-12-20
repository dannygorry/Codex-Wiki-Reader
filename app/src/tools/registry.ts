import type { Ionicons } from '@expo/vector-icons';
import type { ComponentType } from 'react';
import type { ToolId } from '../navigation';
import { CompareScreen } from './CompareScreen';
import { FarmScreen } from './FarmScreen';
import { MasteryScreen } from './MasteryScreen';
import { ModBuilderScreen } from './ModBuilderScreen';
import { RelicsScreen } from './RelicsScreen';

/** A screen in the Tools tab. Each tool adds itself here, which lists it on the tab. */
export interface ToolDef {
  id: ToolId;
  title: string;
  /** One line under the title on the Tools tab. */
  blurb: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** Reads its own route params (an item to start from, for example) with useLocalSearchParams. */
  Screen: ComponentType<{ gameId: string }>;
}

export const TOOLS: ToolDef[] = [
  {
    id: 'compare',
    title: 'Compare items',
    blurb: 'Two items side by side, with the better stat marked.',
    icon: 'git-compare-outline',
    Screen: CompareScreen,
  },
  {
    id: 'relics',
    title: 'Relic finder',
    blurb: 'Which relics drop a Prime part, and the chance at each refinement.',
    icon: 'planet-outline',
    Screen: RelicsScreen,
  },
  {
    id: 'farm',
    title: 'Farm guide',
    blurb: 'Where a mod or resource drops, best chance first.',
    icon: 'locate-outline',
    Screen: FarmScreen,
  },
  {
    id: 'mods',
    title: 'Mod builder',
    blurb: 'Fill the mod slots, check capacity and see the modded stats.',
    icon: 'construct-outline',
    Screen: ModBuilderScreen,
  },
  {
    id: 'mastery',
    title: 'Mastery tracker',
    blurb: 'Tick what you have mastered and plan the best relics to open.',
    icon: 'ribbon-outline',
    Screen: MasteryScreen,
  },
];
