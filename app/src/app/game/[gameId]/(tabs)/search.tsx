import { SafeAreaView } from 'react-native-safe-area-context';
import { SearchView } from '../../../../components/SearchView';
import { useTabGameId } from '../../../../data/GameIdContext';
import { colors } from '../../../../theme';

export default function GameSearch() {
  const gameId = useTabGameId();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <SearchView gameIds={[gameId]} autoFocus />
    </SafeAreaView>
  );
}
