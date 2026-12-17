import type { ChildNode } from 'domhandler';
import { parseDocument } from 'htmlparser2';

export type HtmlNode =
  | { type: 'text'; text: string }
  | { type: 'element'; tag: string; attrs: Record<string, string>; children: HtmlNode[] };

export type HtmlElement = Extract<HtmlNode, { type: 'element' }>;

/** Tags laid out as blocks. Everything else in the sanitized set is inline text. */
export const BLOCK_TAGS = new Set([
  'p',
  'div',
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
  'pre',
  'hr',
  'table',
  'caption',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'img',
]);

function convert(nodes: ChildNode[]): HtmlNode[] {
  const out: HtmlNode[] = [];
  for (const n of nodes) {
    if (n.type === 'text') {
      const text = n.data.replace(/\s+/g, ' ');
      if (text) out.push({ type: 'text', text });
    } else if (n.type === 'tag') {
      out.push({
        type: 'element',
        tag: n.name.toLowerCase(),
        attrs: { ...n.attribs },
        children: convert(n.children),
      });
    }
  }
  return out;
}

/** Parses a sanitized section into a small tree. Entities are decoded. */
export function parseHtml(html: string): HtmlNode[] {
  return convert(parseDocument(html).children);
}

/** True for block tags, and for inline tags that wrap a block (e.g. a link around an image). */
export function isBlock(node: HtmlNode): node is HtmlElement {
  return node.type === 'element' && (BLOCK_TAGS.has(node.tag) || node.children.some(isBlock));
}

/** Text with whitespace-only runs between blocks removed. */
export function isBlankText(node: HtmlNode): boolean {
  return node.type === 'text' && node.text.trim() === '';
}

/** "https://wiki.x.com/w/Excalibur/Abilities#Passive" → "Excalibur/Abilities" for links on that wiki. */
export function wikiTitleFromUrl(href: string, wikiBaseUrl: string): string | null {
  const prefix = wikiBaseUrl.replace(/\/$/, '') + '/w/';
  if (!href.startsWith(prefix)) return null;
  const rest = href.slice(prefix.length).split('#')[0]!.split('?')[0]!;
  if (!rest || rest.includes(':')) return null; // File:, Category:, Module: ...
  try {
    return decodeURIComponent(rest).replace(/_/g, ' ');
  } catch {
    return null;
  }
}
