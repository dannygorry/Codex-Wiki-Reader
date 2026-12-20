import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PressableLink } from '../../../../components/PressableLink';
import { useTabGameId } from '../../../../data/GameIdContext';
import { toolHref } from '../../../../navigation';
import { TOOLS } from '../../../../tools/registry';
import { fonts, makeStyles, radius, space, useColors } from '../../../../theme';

export default function ToolsTab() {
  const styles = useStyles();
  const colors = useColors();
  const gameId = useTabGameId();
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Tools</Text>
        {TOOLS.length === 0 ? <Text style={styles.empty}>No tools for this game yet.</Text> : null}
        {TOOLS.map((tool) => (
          <PressableLink key={tool.id} href={toolHref(gameId, tool.id)} style={styles.card}>
            <View style={styles.iconBox}>
              <Ionicons name={tool.icon} size={24} color={colors.accent} />
            </View>
            <View style={styles.text}>
              <Text style={styles.cardTitle}>{tool.title}</Text>
              <Text style={styles.blurb}>{tool.blurb}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </PressableLink>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, gap: space.md },
  title: { fontFamily: fonts.headingBold, fontSize: 30, color: colors.headerText },
  empty: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.accentDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  cardTitle: { fontFamily: fonts.heading, fontSize: 17, color: colors.text },
  blurb: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
}));
