import { Redirect } from 'expo-router';
import { GAME_IDS } from '../data/bundles';
import { hubHref } from '../navigation';

/** Phase 1 has one game, so start in its hub. The Home screen comes later. */
export default function Index() {
  return <Redirect href={hubHref(GAME_IDS[0]!)} />;
}
