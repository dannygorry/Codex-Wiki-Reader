import { creditLine, wikiTitleFromUrl, type Article, type Game, type Item } from '@codex/shared';
import { Image } from 'expo-image';
import { Stack, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Db } from '../data/db';
import { findLinkTarget } from '../data/repo';
import { groupSections } from '../html/sections';
import { itemHref, pageHref } from '../navigation';
import { fonts, makeStyles, radius, space } from '../theme';
import { Chips } from './Chips';
import { FoldingSection } from './FoldingSection';
import { HtmlView } from './HtmlView';
import { OrokinRule } from './OrokinRule';
import { QuickFacts } from './QuickFacts';
import { RankBadge } from './RankBadge';
import { TextSizeControl, useTextSize } from './TextSize';

/**
 * A wiki article with its tabs. Items show their facts above it; pages that only
 * exist because articles link to them have no item, so no facts and no Save.
 */
export function ArticleView({
  game,
  db,
  article,
  item,
  actions,
}: {
  game: Game;
  db: Db;
  article: Article | null;
  item?: Item;
  /** Extra buttons beside the text size control, e.g. Save. */
  actions?: ReactNode;
}) {
  const styles = useStyles();
  const router = useRouter();
  const { scale } = useTextSize();
  const [tabId, setTabId] = useState(article?.tabs[0]?.id ?? '');
  useEffect(() => setTabId(article?.tabs[0]?.id ?? ''), [article]);
  const tab = article?.tabs.find((t) => t.id === tabId) ?? article?.tabs[0];
  const headerImage = game.imagesEnabled
    ? (article?.headerImageUrl ?? item?.imageUrl ?? null)
    : null;
  // Links to pages in the bundle open in the app; everything else opens in the browser.
  const onLinkPress = useCallback(
    async (href: string) => {
      const title = wikiTitleFromUrl(href, game.wikiBaseUrl);
      const target = title ? await findLinkTarget(db, title) : null;
      if (!target) await WebBrowser.openBrowserAsync(href);
      else if (target.itemId) router.push(itemHref(game.id, target.itemId));
      else router.push(pageHref(game.id, target.articleId));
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
              {actions}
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

      <View style={styles.titleBlock}>
        <Text
          style={[styles.title, { fontSize: 28 * Math.min(scale, 1.2) }]}
          accessibilityRole="header"
        >
          {item?.name ?? article?.title}
        </Text>
        <OrokinRule centered />
        {item ? (
          <View style={styles.typeRow}>
            <Text style={styles.type}>{item.type}</Text>
            <RankBadge maxRank={item.maxRank} />
          </View>
        ) : null}
      </View>

      {item ? <QuickFacts facts={item.quickFacts} /> : null}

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
                    // Each tab opens its first section; the rest start collapsed.
                    initiallyOpen={g === groups.findIndex((x) => x.heading !== null)}
                    scale={Math.min(scale, 1.2)}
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

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl * 2 },
  hero: {
    height: 220,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    marginBottom: space.lg,
    overflow: 'hidden',
  },
  heroImage: { flex: 1 },
  titleBlock: { alignItems: 'stretch', gap: space.sm, marginBottom: space.lg },
  title: {
    fontFamily: fonts.displayBold,
    color: colors.text,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  type: { fontFamily: fonts.body, fontSize: 14, color: colors.accent },
  noArticle: { fontFamily: fonts.body, fontSize: 15, color: colors.textMuted, marginTop: space.xl },
  tabs: { marginTop: space.lg },
  body: { marginTop: space.md },
  lead: { marginBottom: space.md },
  h3: {
    fontFamily: fonts.display,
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
}));
