import type { Ionicons } from '@expo/vector-icons';
import type { ComponentType } from 'react';
import type { ToolId } from '../navigation';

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

export const TOOLS: ToolDef[] = [];
