import { useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { LoadingView } from '../../../components/StateView';
import { useGame } from '../../../data/BundleProvider';
import { FissureList } from '../../../live/FissureList';
import { LiveStatus } from '../../../live/LiveSections';
import { useNow } from '../../../live/useNow';
import { useWorldState } from '../../../live/useWorldState';
import { useYourRelics } from '../../../live/useYourRelics';
import { makeStyles, space } from '../../../theme';

/** Every open fissure, filtered by kind, era and mission. `era` in the route preselects an era. */
export default function FissuresScreen() {
  const styles = useStyles();
  const { gameId, era } = useLocalSearchParams<{ gameId: string; era?: string }>();
  const loaded = useGame(gameId);
  const live = useWorldState();
  const now = useNow();
  const yours = useYourRelics(loaded?.db ?? null, gameId);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <LiveStatus live={live} onRefresh={live.refresh} />
      {live.state ? (
        <FissureList
          fissures={live.state.fissures}
          now={now}
          yourEras={yours.eras}
          filters
          initialEra={era ?? 'all'}
        />
      ) : live.status === 'loading' ? (
        <LoadingView />
      ) : (
        <View />
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, gap: space.md },
}));
