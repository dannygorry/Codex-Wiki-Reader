import { Redirect } from 'expo-router';
import { COMPANION_GAME_ID, hubHref } from '../navigation';

/** The app is a Warframe companion: it opens straight into the game, with no game picker. */
export default function Root() {
  return <Redirect href={hubHref(COMPANION_GAME_ID)} />;
}
