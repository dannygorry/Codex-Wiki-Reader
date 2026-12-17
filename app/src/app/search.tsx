import { SearchView } from '../components/SearchView';
import { GAME_IDS } from '../data/bundles';

/** Search across every game's wiki, opened from Home. */
export default function GlobalSearch() {
  return <SearchView gameIds={GAME_IDS} autoFocus />;
}
