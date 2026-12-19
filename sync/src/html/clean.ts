import * as cheerio from 'cheerio';
import type { AnyNode, Element } from 'domhandler';
import sanitizeHtml from 'sanitize-html';
import type { Section } from '@codex/shared';

export interface CleanOptions {
  /** Wiki origin, used to make links and image URLs absolute. */
  baseUrl: string;
  /** CSS selectors to remove before splitting (navboxes, infoboxes, notices...). */
  removeSelectors: string[];
  /** Level-2 section headings to drop entirely (with their sub-sections). */
  dropSections: string[];
  /** Where to find the header image, e.g. ".infobox img". Read before removal. */
  headerImageSelector?: string;
  /**
   * Icon-only elements that carry a text name in an attribute, e.g.
   * { selector: '.tooltip[data-param-name]', attr: 'data-param-name' }.
   * When such an element has no visible text, it is replaced by that name,
   * so tables of icons (crafting costs) stay readable without the images.
   */
  iconLabels?: { selector: string; attr: string };
  /** Images narrower than this (by their width attribute) are inline icons and are removed. */
  minImageWidth?: number;
}

export interface CleanResult {
  headerImageUrl: string | null;
  sections: Section[];
  /** Plain text of all sections, for the search index. */
  text: string;
}

/** Removed on every wiki, whatever the adapter says. */
const ALWAYS_REMOVE = [
  'script',
  'style',
  'link',
  'meta',
  'noscript',
  '.mw-editsection',
  '.toc',
  '#toc',
  '.mw-empty-elt',
  'sup.reference',
  '.mw-references-wrap',
  'ol.references',
  '[style*="display:none"]',
  '[style*="display: none"]',
  'a[href*="action=edit"]',
];

const ALLOWED_TAGS = [
  'p',
  'div',
  'br',
  'hr',
  'b',
  'strong',
  'i',
  'em',
  'u',
  's',
  'sup',
  'sub',
  'code',
  'pre',
  'a',
  'ul',
  'ol',
  'li',
  'dl',
  'dt',
  'dd',
  'blockquote',
  'h4',
  'h5',
  'h6',
  'table',
  'caption',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'img',
];

function absolute(url: string, baseUrl: string): string | null {
  if (!url || url.startsWith('data:')) return null;
  try {
    return new URL(url, baseUrl).toString();
  } catch {
    return null;
  }
}

function sanitize(html: string): string {
  const clean = sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ['href'],
      img: ['src', 'alt', 'width', 'height'],
      th: ['colspan', 'rowspan'],
      td: ['colspan', 'rowspan'],
    },
    allowedSchemes: ['https'],
    allowProtocolRelative: false,
    // Wrapper tags we don't allow are dropped but their text is kept.
    disallowedTagsMode: 'discard',
    nonTextTags: ['style', 'script', 'textarea', 'option', 'noscript'],
  });
  return pruneEmpty(clean)
    .replace(/[ \t]*\n[\s]*/g, '\n')
    .trim();
}

const PRUNABLE = 'div, p, li, ul, ol, a, b, strong, i, em, dl, dt, dd, blockquote';

/** Removes elements with no text and no image inside, innermost first. */
function pruneEmpty(html: string): string {
  const $ = cheerio.load(html, null, false);
  for (let pass = 0; pass < 6; pass++) {
    let removed = 0;
    $(PRUNABLE).each((_, el) => {
      const node = $(el);
      if (node.text().trim() === '' && node.find('img, br, hr').length === 0) {
        node.remove();
        removed++;
      }
    });
    if (!removed) break;
  }
  collapseSpaces($);
  return $.html();
}

const SPACES = /[ \u00a0]{2,}/g;
const KEEP_SPACING = new Set(['pre', 'code']);
/** Elements that stand between words, so a space on each side of them is kept. */
const SPACE_BREAKS = new Set(['img', 'br', 'hr']);

/**
 * Removed icons leave their surrounding spaces behind ("sold for  1,250"),
 * often split across a tag ("for <b>&nbsp;1,250"). Collapses each run of
 * spaces to one, across tags too. Text in <pre> and <code> keeps its spacing.
 */
function collapseSpaces($: cheerio.CheerioAPI): void {
  let endsWithSpace = false;
  const visit = (nodes: AnyNode[]): void => {
    for (const node of nodes) {
      if (node.type === 'text') {
        let text = node.data.replace(SPACES, ' ');
        if (endsWithSpace) text = text.replace(/^[ \u00a0]+/, '');
        node.data = text;
        if (text) endsWithSpace = /[ \u00a0]$/.test(text);
      } else if (
        node.type === 'tag' &&
        !KEEP_SPACING.has(node.name) &&
        !SPACE_BREAKS.has(node.name)
      ) {
        visit(node.children);
      } else {
        endsWithSpace = false;
      }
    }
  };
  visit($.root().contents().toArray());
}

function headingOf($: cheerio.CheerioAPI, el: Element): { text: string; level: number } | null {
  const node = $(el);
  let h: cheerio.Cheerio<Element> | null = null;
  if (/^h[23]$/.test(el.tagName)) h = node;
  else if (el.tagName === 'div' && node.hasClass('mw-heading')) h = node.children('h2, h3').first();
  if (!h || !h.length) return null;
  const level = Number(h.prop('tagName')!.slice(1));
  return { text: h.text().replace(/\s+/g, ' ').trim(), level };
}

/**
 * Turns a MediaWiki parse result into a header image and a list of clean
 * sections. Splits on level-2 and level-3 headings; anything before the first
 * heading becomes the lead (heading null, level 0).
 */
export function cleanArticleHtml(html: string, opts: CleanOptions): CleanResult {
  const $ = cheerio.load(html);
  const root = $('.mw-parser-output').first().length ? $('.mw-parser-output').first() : $('body');

  let headerImageUrl: string | null = null;
  if (opts.headerImageSelector) {
    const src = $(opts.headerImageSelector).first().attr('src');
    headerImageUrl = src ? absolute(src, opts.baseUrl) : null;
  }

  if (opts.iconLabels) {
    const { selector, attr } = opts.iconLabels;
    $(selector).each((_, el) => {
      const node = $(el);
      const name = node.attr(attr);
      if (name && node.text().trim() === '') node.replaceWith($('<b></b>').text(name));
    });
  }

  $([...ALWAYS_REMOVE, ...opts.removeSelectors].join(', ')).remove();
  removeAudioPlayers($);

  // Tabbed boxes become headed blocks so every tab's content stays readable.
  $('.tabbertab[data-title]').each((_, el) => {
    const title = $('<h4></h4>').text($(el).attr('data-title') ?? '');
    $(el).prepend(title);
  });

  const minWidth = opts.minImageWidth ?? 40;
  $('img').each((_, el) => {
    const img = $(el);
    const src = absolute(img.attr('data-src') ?? img.attr('src') ?? '', opts.baseUrl);
    const width = Number(img.attr('width') ?? '0');
    if (!src || (width > 0 && width < minWidth)) {
      img.remove();
      return;
    }
    img.attr('src', src);
    img.removeAttr('srcset');
  });

  $('a').each((_, el) => {
    const a = $(el);
    const href = a.attr('href') ?? '';
    // Footnote and in-page anchors, red links and image-page links are unwrapped.
    if (!href || href.startsWith('#') || a.hasClass('new') || href.includes('/File:')) {
      a.replaceWith(a.contents());
      return;
    }
    const abs = absolute(href, opts.baseUrl);
    if (abs) a.attr('href', abs);
    else a.replaceWith(a.contents());
  });

  const dropped = new Set(opts.dropSections.map((s) => s.toLowerCase()));
  const sections: Section[] = [];
  let current: { heading: string | null; level: number; parts: string[] } = {
    heading: null,
    level: 0,
    parts: [],
  };
  let skipping = false;

  const flush = () => {
    if (skipping) return;
    const clean = sanitize(current.parts.join('\n'));
    const hasContent = clean.replace(/<[^>]+>/g, '').trim() !== '' || /<img/.test(clean);
    if (hasContent) {
      sections.push({
        index: sections.length,
        heading: current.heading,
        level: current.level,
        html: clean,
      });
    }
  };

  root.contents().each((_, node: AnyNode) => {
    if (node.type === 'tag') {
      const heading = headingOf($, node);
      if (heading) {
        flush();
        if (heading.level === 2) skipping = dropped.has(heading.text.toLowerCase());
        current = { heading: heading.text, level: heading.level, parts: [] };
        return;
      }
    }
    if (!skipping) current.parts.push($.html(node));
  });
  flush();

  const text = sections
    .map((s) => [s.heading ?? '', plainText(s.html)].join(' '))
    .join('\n')
    .replace(/\s+/g, ' ')
    .trim();

  return { headerImageUrl, sections, text };
}

/**
 * The app cannot play sound, so audio players are removed, together with the
 * "(download, history)" file links MediaWiki prints after a player.
 */
function removeAudioPlayers($: cheerio.CheerioAPI): void {
  $('audio').each((_, el) => {
    const audio = $(el);
    const wrapper = audio.parents('.audio-button').first();
    const player = wrapper.length ? wrapper : audio.closest('[typeof="mw:File"]');
    const target = player.length ? player : audio;
    // Collect the siblings up to the closing ")" and drop them if they are the file links.
    const trail: AnyNode[] = [];
    let text = '';
    for (let n = target[0]!.nextSibling; n && trail.length < 6; n = n.nextSibling) {
      trail.push(n);
      text += $(n).text();
      if (text.includes(')')) break;
    }
    const last = trail[trail.length - 1];
    if (last?.type === 'text' && /^[\s\u00a0]*\(download, history\)/.test(text)) {
      trail.slice(0, -1).forEach((n) => $(n).remove());
      // Keep whatever follows the ")" in the same text node.
      last.data = last.data.slice(last.data.indexOf(')') + 1);
    }
    target.remove();
  });
}

/** Text of an HTML fragment, with a space wherever a block or line break ends. */
export function plainText(html: string): string {
  const spaced = html.replace(/<(br|hr|\/(p|li|td|th|div|dd|dt|h\d|caption))\b[^>]*>/gi, ' $&');
  return cheerio.load(spaced, null, false).text().replace(/\s+/g, ' ').trim();
}

/**
 * Moves the named level-2 sections (and their level-3 children) out of a
 * section list. Used when a page has e.g. "Patch History" inline instead of
 * on a sub-page, so it can still get its own tab.
 */
export function splitOffSections(
  sections: Section[],
  headings: string[],
): { kept: Section[]; moved: Map<string, Section[]> } {
  const wanted = new Map(headings.map((h) => [h.toLowerCase(), h]));
  const kept: Section[] = [];
  const moved = new Map<string, Section[]>();
  let target: Section[] | null = null;
  for (const s of sections) {
    if (s.level === 2 || s.level === 0) {
      const name = s.heading ? wanted.get(s.heading.toLowerCase()) : undefined;
      if (name) {
        target = moved.get(name) ?? [];
        moved.set(name, target);
        // The tab label replaces the heading, so the moved section becomes a lead.
        target.push({ ...s, heading: null, level: 0 });
        continue;
      }
      target = null;
    }
    (target ?? kept).push(s);
  }
  const reindex = (list: Section[]) => list.map((s, index) => ({ ...s, index }));
  return {
    kept: reindex(kept),
    moved: new Map([...moved].map(([k, v]) => [k, reindex(v)])),
  };
}
