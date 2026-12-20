import { Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTabGameId } from '../../../../data/GameIdContext';
import { fonts, makeStyles, space } from '../../../../theme';
import { MasteryScreen } from '../../../../tools/MasteryScreen';

export default function MasteryTab() {
  const styles = useStyles();
  const gameId = useTabGameId();
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <Text style={styles.title}>Mastery</Text>
      <MasteryScreen gameId={gameId} />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  title: {
    fontFamily: fonts.headingBold,
    fontSize: 30,
    color: colors.headerText,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
  },
}));
