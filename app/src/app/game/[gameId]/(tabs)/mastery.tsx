import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenTitle } from '../../../../components/ScreenTitle';
import { useTabGameId } from '../../../../data/GameIdContext';
import { makeStyles, space } from '../../../../theme';
import { MasteryScreen } from '../../../../tools/MasteryScreen';

export default function MasteryTab() {
  const styles = useStyles();
  const gameId = useTabGameId();
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenTitle title="Mastery" style={styles.title} />
      <MasteryScreen gameId={gameId} />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  title: { paddingHorizontal: space.lg, paddingTop: space.lg },
}));
