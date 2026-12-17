import { creditLine, type Article, type Game, type Item } from '@codex/shared';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Chips } from '../../../../components/Chips';
import { FoldingSection } from '../../../../components/FoldingSection';
import { HtmlView } from '../../../../components/HtmlView';
import { QuickFacts } from '../../../../components/QuickFacts';
import { RankBadge } from '../../../../components/RankBadge';
import { LoadingView, MessageView } from '../../../../components/StateView';
import { TextSizeControl, useTextSize } from '../../../../components/TextSize';
import { useGame } from '../../../../data/BundleProvider';
import { useSavedToggle } from '../../../../data/hooks';
import { useUserData } from '../../../../data/UserDataProvider';
import { recordRead } from '../../../../data/userRepo';
import type { Db } from '../../../../data/db';
import { findItemIdForArticle, getArticle, getItem } from '../../../../data/repo';
import { useQuery } from '../../../../data/useQuery';
import { wikiTitleFromUrl } from '../../../../html/parse';
import { groupSections } from '../../../../html/sections';
import { decodeId, itemHref } from '../../../../navigation';
import { colors, fonts, radius, space } from '../../../../theme';

export default function ArticleScreen() {
  const params = useLocalSearchParams<{ gameId: string; itemId: string }>();
  const { gameId } = params;
  const itemId = decodeId(params.itemId);
  const loaded = useGame(gameId);
  const data = useQuery(loaded ? `item:${gameId}:${itemId}` : null, async () => {
    const item = await getItem(loaded!.db, itemId);
    const article = item?.articleId ? await getArticle(loaded!.db, item.articleId) : null;
    return { item, article };
  });

  if (!loaded || data.status === 'loading') return <LoadingView />;
  if (data.status === 'error')
    return <MessageView title="Couldn't open this page" detail={data.error.message} />;
  if (!data.data.item) return <MessageView title="Item not found" />;

  return (
    <ArticleBody
      game={loaded.game}
      db={loaded.db}
      item={data.data.item}
      article={data.data.article}
    />
  );
}

function ArticleBody({
  game,
  db,
  item,
  article,
}: {
  game: Game;
  db: Db;
  item: Item;
  article: Article | null;
}) {
  const router = useRouter();
  const { scale } = useTextSize();
  const [tabId, setTabId] = useState(article?.tabs[0]?.id ?? '');
  useEffect(() => setTabId(article?.tabs[0]?.id ?? ''), [article]);
  const tab = article?.tabs.find((t) => t.id === tabId) ?? article?.tabs[0];
  const headerImage = game.imagesEnabled ? (article?.headerImageUrl ?? item.imageUrl) : null;
  const ref = useMemo(() => ({ gameId: game.id, itemId: item.id }), [game.id, item.id]);
  const { saved, toggle } = useSavedToggle(ref);
  const { db: userDb, write } = useUserData();

  // Opening a page adds it to "Continue reading".
  useEffect(() => {
    if (userDb) void write((udb) => recordRead(udb, ref));
  }, [userDb, write, ref]);

  // Links to pages in the bundle open in the app; everything else opens in the browser.
  const onLinkPress = useCallback(
    async (href: string) => {
      const title = wikiTitleFromUrl(href, game.wikiBaseUrl);
      const targetId = title ? await findItemIdForArticle(db, title) : null;
      if (targetId) router.push(itemHref(game.id, targetId));
      else await WebBrowser.openBrowserAsync(href);
    },
    [db, game, router],
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <View style={styles.headerActions}>
              <TextSizeControl />
              <Pressable
                onPress={toggle}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={saved ? 'Remove from saved' : 'Save'}
                style={styles.saveButton}
              >
                <Ionicons
                  name={saved ? 'bookmark' : 'bookmark-outline'}
                  size={20}
                  color={colors.accent}
                />
              </Pressable>
            </View>
          ),
        }}
      />

      {headerImage ? (
        <View style={styles.hero}>
          <Image
            source={{ uri: headerImage }}
            style={styles.heroImage}
            contentFit="contain"
            cachePolicy="disk"
          />
        </View>
      ) : null}

      <View style={styles.titleRow}>
        <Text style={[styles.title, { fontSize: 30 * Math.min(scale, 1.2) }]}>{item.name}</Text>
        <RankBadge maxRank={item.maxRank} />
      </View>
      <Text style={styles.type}>{item.type}</Text>

      <QuickFacts facts={item.quickFacts} />

      {!article ? (
        <Text style={styles.noArticle}>There is no wiki article for this item yet.</Text>
      ) : (
        <>
          {article.tabs.length > 1 ? (
            <View style={styles.tabs}>
              <Chips
                chips={article.tabs.map((t) => ({ id: t.id, label: t.label }))}
                active={tab?.id ?? ''}
                onChange={setTabId}
              />
            </View>
          ) : null}

          {tab ? (
            <View style={styles.body} key={tab.id}>
              {groupSections(tab.sections).map((group, g, groups) => {
                const content = group.sections.map((s, i) => (
                  <View key={s.index}>
                    {i > 0 && s.heading ? (
                      <Text style={[styles.h3, { fontSize: 17 * scale }]}>{s.heading}</Text>
                    ) : null}
                    <HtmlView
                      html={s.html}
                      scale={scale}
                      imagesEnabled={game.imagesEnabled}
                      onLinkPress={onLinkPress}
                    />
                  </View>
                ));
                return group.heading === null ? (
                  <View key={group.key} style={styles.lead}>
                    {content}
                  </View>
                ) : (
                  <FoldingSection
                    key={group.key}
                    title={group.heading}
                    scale={Math.min(scale, 1.2)}
                    initiallyOpen={groups.findIndex((x) => x.heading !== null) === g}
                  >
                    {content}
                  </FoldingSection>
                );
              })}
            </View>
          ) : null}

          <View style={styles.credit}>
            <Text style={styles.creditText}>{creditLine(game.wikiName, game.license.name)}</Text>
            <Text
              style={styles.creditLink}
              onPress={() => WebBrowser.openBrowserAsync(tab?.sourceUrl ?? article.sourceUrl)}
            >
              View source page
            </Text>
            <Text
              style={styles.creditLink}
              onPress={() => WebBrowser.openBrowserAsync(game.license.url)}
            >
              License
            </Text>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  saveButton: { width: 34, height: 30, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl * 2 },
  hero: {
    height: 220,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    marginBottom: space.lg,
    overflow: 'hidden',
  },
  heroImage: { flex: 1 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  title: { flex: 1, fontFamily: fonts.headingBold, color: colors.text },
  type: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.accent,
    marginTop: 2,
    marginBottom: space.lg,
  },
  noArticle: { fontFamily: fonts.body, fontSize: 15, color: colors.textMuted, marginTop: space.xl },
  tabs: { marginTop: space.lg },
  body: { marginTop: space.md },
  lead: { marginBottom: space.md },
  h3: {
    fontFamily: fonts.heading,
    color: colors.text,
    marginTop: space.md,
    marginBottom: space.sm,
  },
  credit: {
    marginTop: space.xl,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.md,
  },
  creditText: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, width: '100%' },
  creditLink: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.accent },
});
