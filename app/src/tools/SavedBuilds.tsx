import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { deleteBuild, listBuilds, saveBuild, type SavedBuild } from '../data/buildStore';
import { fonts, makeStyles, radius, space, useColors } from '../theme';
import { ToolButton } from './ToolButton';

/** Saves the build on screen under a name, and lists saved builds to load or delete. */
export function SavedBuilds({
  gameId,
  defaultName,
  capacity,
  makeBuild,
  onLoad,
}: {
  gameId: string;
  defaultName: string;
  /** Null until an item is picked. */
  capacity: { used: number; available: number } | null;
  /** The build to save, with the given id and name. */
  makeBuild: (id: string, name: string) => SavedBuild;
  /** Rejects or resolves when the build is on screen; Load shows a spinner meanwhile. */
  onLoad: (build: SavedBuild) => Promise<void>;
}) {
  const styles = useStyles();
  const colors = useColors();
  const [builds, setBuilds] = useState<SavedBuild[]>([]);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const load = async (b: SavedBuild) => {
    setLoadingId(b.id);
    try {
      await onLoad(b);
    } finally {
      setLoadingId(null);
    }
  };

  useEffect(() => {
    void listBuilds(gameId).then(setBuilds);
  }, [gameId]);

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      await saveBuild(gameId, makeBuild(id, name.trim() || defaultName), capacity!);
      setBuilds(await listBuilds(gameId));
      setName('');
      setMessage('Saved.');
    } catch (e) {
      setMessage(`Couldn't save: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const over = capacity ? capacity.used - capacity.available : 0;
  const canSave = !!capacity && over <= 0;
  const blockedReason = !capacity
    ? 'Pick an item to save a build.'
    : over > 0
      ? `Over capacity by ${over}. Remove a mod or lower a rank.`
      : null;

  const remove = async (id: string) => {
    await deleteBuild(gameId, id);
    setConfirming(null);
    setBuilds(await listBuilds(gameId));
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.heading}>Saved builds</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder={defaultName}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Build name"
        style={styles.input}
      />
      <ToolButton label="Save build" onPress={save} disabled={!canSave} loading={saving} />
      {blockedReason ? <Text style={styles.reason}>{blockedReason}</Text> : null}
      {message ? <Text style={styles.message}>{message}</Text> : null}

      {builds.length === 0 ? (
        <Text style={styles.note}>No saved builds yet.</Text>
      ) : (
        builds.map((b) => (
          <View key={b.id} style={styles.card}>
            <Text style={styles.name} numberOfLines={1}>
              {b.name}
            </Text>
            <View style={styles.actions}>
              <ToolButton
                label="Load"
                loading={loadingId === b.id}
                disabled={loadingId !== null}
                onPress={() => void load(b)}
              />
              {confirming === b.id ? (
                <ToolButton label="Confirm delete" danger onPress={() => void remove(b.id)} />
              ) : (
                <ToolButton label="Delete" danger onPress={() => setConfirming(b.id)} />
              )}
            </View>
          </View>
        ))
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { gap: space.sm },
  heading: { fontFamily: fonts.heading, fontSize: 13, color: colors.accent },
  input: {
    height: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 15,
  },
  reason: { fontFamily: fonts.body, fontSize: 13, color: colors.danger },
  message: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  note: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  card: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  name: { fontFamily: fonts.heading, fontSize: 15, color: colors.text },
  actions: { flexDirection: 'row', gap: space.sm },
}));
