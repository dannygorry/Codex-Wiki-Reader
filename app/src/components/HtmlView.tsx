import { Image } from 'expo-image';
import { Fragment, memo, useMemo, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { isBlankText, isBlock, parseHtml, type HtmlElement, type HtmlNode } from '../html/parse';
import { layoutTable, textOf, type Cell } from '../html/tables';
import { bodyFont, fonts, makeStyles, type Palette, radius, space, useColors } from '../theme';

export interface HtmlViewProps {
  html: string;
  /** Multiplies every font size (the article text size control). */
  scale?: number;
  /** Whether remote images may load. */
  imagesEnabled?: boolean;
  onLinkPress?: (href: string) => void;
}

interface Ctx {
  scale: number;
  imagesEnabled: boolean;
  maxWidth: number;
  onLinkPress?: (href: string) => void;
  styles: ReturnType<typeof useStyles>;
  colors: Palette;
}

interface InlineStyle {
  bold: boolean;
  italic: boolean;
}

const BASE_SIZE = 16;

/**
 * Renders the sanitized article HTML with native components. The input only
 * contains the small tag set the sync allows, so this stays deliberately small.
 */
export const HtmlView = memo(function HtmlView({
  html,
  scale = 1,
  imagesEnabled = true,
  onLinkPress,
}: HtmlViewProps) {
  const { width } = useWindowDimensions();
  const nodes = useMemo(() => parseHtml(html), [html]);
  const styles = useStyles();
  const colors = useColors();
  const ctx: Ctx = {
    scale,
    imagesEnabled,
    maxWidth: width - space.lg * 2,
    onLinkPress,
    styles,
    colors,
  };
  return <View>{renderBlocks(nodes, ctx, 'r')}</View>;
});

function bodyText(ctx: Ctx) {
  return {
    fontFamily: fonts.body,
    fontSize: BASE_SIZE * ctx.scale,
    lineHeight: BASE_SIZE * ctx.scale * 1.55,
    color: ctx.colors.text,
  };
}

/** Renders mixed content: runs of inline nodes become one Text, blocks become Views. */
function renderBlocks(nodes: HtmlNode[], ctx: Ctx, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  let run: HtmlNode[] = [];
  const flush = () => {
    if (run.length && !run.every(isBlankText)) {
      const k = `${key}.t${out.length}`;
      out.push(
        <Text key={k} style={[bodyText(ctx), ctx.styles.paragraph]}>
          {trimRun(run).map((n, i) =>
            renderInline(n, ctx, { bold: false, italic: false }, `${k}.${i}`),
          )}
        </Text>,
      );
    }
    run = [];
  };
  nodes.forEach((node, i) => {
    if (isBlock(node)) {
      flush();
      out.push(renderBlock(node, ctx, `${key}.${i}`));
    } else {
      run.push(node);
    }
  });
  flush();
  return out;
}

/** Drops leading/trailing whitespace of a text run so paragraphs don't start with a space. */
function trimRun(run: HtmlNode[]): HtmlNode[] {
  const copy = [...run];
  const first = copy[0];
  if (first?.type === 'text') copy[0] = { ...first, text: first.text.trimStart() };
  const lastIdx = copy.length - 1;
  const last = copy[lastIdx];
  if (last?.type === 'text') copy[lastIdx] = { ...last, text: last.text.trimEnd() };
  return copy;
}

function renderInline(node: HtmlNode, ctx: Ctx, style: InlineStyle, key: string): ReactNode {
  if (node.type === 'text') return node.text;
  const kids = (s: InlineStyle) =>
    node.children.map((c, i) => renderInline(c, ctx, s, `${key}.${i}`));
  switch (node.tag) {
    case 'br':
      return '\n';
    case 'b':
    case 'strong': {
      const s = { ...style, bold: true };
      return (
        <Text key={key} style={{ fontFamily: bodyFont(s.bold, s.italic) }}>
          {kids(s)}
        </Text>
      );
    }
    case 'i':
    case 'em': {
      const s = { ...style, italic: true };
      return (
        <Text key={key} style={{ fontFamily: bodyFont(s.bold, s.italic) }}>
          {kids(s)}
        </Text>
      );
    }
    case 'u':
      return (
        <Text key={key} style={{ textDecorationLine: 'underline' }}>
          {kids(style)}
        </Text>
      );
    case 's':
      return (
        <Text key={key} style={{ textDecorationLine: 'line-through' }}>
          {kids(style)}
        </Text>
      );
    case 'sup':
    case 'sub':
      return (
        <Text key={key} style={{ fontSize: BASE_SIZE * ctx.scale * 0.75 }}>
          {kids(style)}
        </Text>
      );
    case 'code':
      return (
        <Text key={key} style={{ fontFamily: fonts.mono }}>
          {kids(style)}
        </Text>
      );
    case 'a': {
      const href = node.attrs.href;
      return (
        <Text
          key={key}
          style={ctx.styles.link}
          onPress={href && ctx.onLinkPress ? () => ctx.onLinkPress!(href) : undefined}
          accessibilityRole="link"
        >
          {kids(style)}
        </Text>
      );
    }
    default:
      return <Fragment key={key}>{kids(style)}</Fragment>;
  }
}

function renderBlock(el: HtmlElement, ctx: Ctx, key: string): ReactNode {
  const children = () => renderBlocks(el.children, ctx, key);
  switch (el.tag) {
    case 'h4':
    case 'h5':
    case 'h6':
      return (
        <Text key={key} style={[ctx.styles.subheading, { fontSize: 17 * ctx.scale }]}>
          {el.children.map((c, i) =>
            renderInline(c, ctx, { bold: false, italic: false }, `${key}.${i}`),
          )}
        </Text>
      );
    case 'hr':
      return <View key={key} style={ctx.styles.rule} />;
    case 'img':
      return renderImage(el, ctx, key);
    case 'ul':
    case 'ol':
      return (
        <View key={key} style={ctx.styles.list}>
          {el.children
            .filter((c): c is HtmlElement => c.type === 'element' && c.tag === 'li')
            .map((li, i) => (
              <View key={`${key}.${i}`} style={ctx.styles.listItem}>
                <Text style={[bodyText(ctx), ctx.styles.bullet]}>
                  {el.tag === 'ol' ? `${i + 1}.` : '•'}
                </Text>
                <View style={ctx.styles.listBody}>
                  {renderBlocks(li.children, ctx, `${key}.${i}`)}
                </View>
              </View>
            ))}
        </View>
      );
    case 'table':
      return renderTable(el, ctx, key);
    case 'blockquote':
      return (
        <View key={key} style={ctx.styles.quote}>
          {children()}
        </View>
      );
    case 'pre':
      return (
        <ScrollView key={key} horizontal style={ctx.styles.pre}>
          <Text style={[bodyText(ctx), { fontFamily: fonts.mono }]}>{textOf(el)}</Text>
        </ScrollView>
      );
    case 'a': {
      const href = el.attrs.href;
      return (
        <Pressable
          key={key}
          onPress={href && ctx.onLinkPress ? () => ctx.onLinkPress!(href) : undefined}
        >
          {children()}
        </Pressable>
      );
    }
    default:
      return <View key={key}>{children()}</View>;
  }
}

function renderImage(el: HtmlElement, ctx: Ctx, key: string): ReactNode {
  const src = el.attrs.src;
  if (!src || !ctx.imagesEnabled) return null;
  const w = Number(el.attrs.width) || 160;
  const h = Number(el.attrs.height) || w;
  const width = Math.min(w, ctx.maxWidth);
  return (
    <Image
      key={key}
      source={{ uri: src }}
      style={{ width, height: (width * h) / w, marginVertical: space.xs }}
      contentFit="contain"
      cachePolicy="disk"
      accessibilityLabel={el.attrs.alt}
    />
  );
}

/** Lays a table out to fit the screen width (see `layoutTable`); nothing scrolls sideways. */
function renderTable(el: HtmlElement, ctx: Ctx, key: string): ReactNode {
  const model = layoutTable(el, ctx.maxWidth);
  if (model.kind === 'hidden') return null;
  const caption = el.children.find(
    (c): c is HtmlElement => c.type === 'element' && c.tag === 'caption',
  );
  const small = { ...ctx, scale: ctx.scale * 0.9 };
  const strong = (cell: Cell, k: string) => (
    <Text key={k} style={[bodyText(small), { fontFamily: fonts.bodyBold }]}>
      {cell.text}
    </Text>
  );
  const content = (cell: Cell, maxWidth: number, k: string) =>
    cell.th ? strong(cell, k) : renderBlocks(cell.el.children, { ...small, maxWidth }, k);

  let body: ReactNode;
  if (model.kind === 'grid') {
    const colWidth = ctx.maxWidth / model.cols;
    body = (
      <View style={ctx.styles.table}>
        {model.rows.map((row, r) => (
          <View key={`${key}.${r}`} style={ctx.styles.tr}>
            {row.map((cell, c) => (
              <View
                key={`${key}.${r}.${c}`}
                style={[ctx.styles.cell, cell.th && ctx.styles.th, { flex: cell.span }]}
              >
                {content(cell, colWidth * cell.span - space.md, `${key}.${r}.${c}`)}
              </View>
            ))}
          </View>
        ))}
      </View>
    );
  } else if (model.kind === 'cards') {
    const leadWidth = ctx.maxWidth - space.md * 2;
    const statWidth = Math.floor((leadWidth - space.md * 2) / 3);
    body = model.groups.map((group, g) => (
      <View key={`${key}.${g}`} style={ctx.styles.cardGroup}>
        {group.title ? (
          <Text style={[bodyText(small), ctx.styles.cardTitle]}>{group.title.text}</Text>
        ) : null}
        <View style={ctx.styles.card}>
          {group.entries.map((fields, e) => (
            // The first field leads the entry; the rest sit beside each other as small stats.
            <View key={e} style={[ctx.styles.cardEntry, e > 0 && ctx.styles.cardDivider]}>
              {fields[0] ? content(fields[0].cell, leadWidth, `${key}.${g}.${e}.lead`) : null}
              <View style={ctx.styles.stats}>
                {fields.slice(1).map((f, i) => (
                  <View key={i} style={{ minWidth: statWidth, maxWidth: leadWidth }}>
                    <Text style={ctx.styles.statLabel}>{f.label}</Text>
                    {content(f.cell, leadWidth, `${key}.${g}.${e}.${i}`)}
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      </View>
    ));
  } else {
    const gap = space.sm;
    const tileWidth = Math.floor((ctx.maxWidth - gap * 2) / 3);
    body = model.rows.map((row, r) =>
      row.kind === 'title' ? (
        <Text key={`${key}.${r}`} style={[bodyText(small), ctx.styles.tileTitle]}>
          {row.cell.text}
        </Text>
      ) : (
        <View key={`${key}.${r}`} style={ctx.styles.tiles}>
          {row.cells.map(({ cell, wide }, c) => {
            const w = wide ? ctx.maxWidth : tileWidth;
            return (
              <View key={c} style={[ctx.styles.tile, { width: w }]}>
                {content(cell, w - space.sm * 2, `${key}.${r}.${c}`)}
              </View>
            );
          })}
        </View>
      ),
    );
  }
  return (
    <View key={key} style={ctx.styles.tableWrap}>
      {caption ? <Text style={[bodyText(ctx), ctx.styles.caption]}>{textOf(caption)}</Text> : null}
      {body}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  paragraph: { marginBottom: space.sm },
  link: { color: colors.accent },
  subheading: {
    fontFamily: fonts.heading,
    color: colors.text,
    marginTop: space.md,
    marginBottom: space.xs,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: space.md,
  },
  list: { marginBottom: space.sm },
  listItem: { flexDirection: 'row', marginBottom: space.xs },
  bullet: { width: 22, color: colors.accent },
  listBody: { flex: 1 },
  quote: {
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
    paddingLeft: space.md,
    marginBottom: space.sm,
  },
  pre: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    padding: space.sm,
    marginBottom: space.sm,
  },
  tableWrap: { marginBottom: space.md },
  caption: { color: colors.textMuted, marginBottom: space.xs },
  table: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.sm,
  },
  tr: { flexDirection: 'row' },
  cell: {
    padding: space.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  th: { backgroundColor: colors.surfaceRaised },
  cardGroup: { marginBottom: space.md },
  cardTitle: { fontFamily: fonts.bodyBold, marginBottom: space.xs },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderLeftWidth: 2,
    borderLeftColor: colors.accent,
    overflow: 'hidden',
  },
  cardEntry: { paddingHorizontal: space.md, paddingVertical: space.sm },
  cardDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  stats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md },
  statLabel: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  tileTitle: { fontFamily: fonts.bodyBold, marginTop: space.sm, marginBottom: space.xs },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.sm },
  tile: { backgroundColor: colors.surfaceRaised, borderRadius: radius.sm, padding: space.sm },
}));
