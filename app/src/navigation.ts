import type { Href } from 'expo-router';

/**
 * Item IDs are game paths like "/Lotus/Powersuits/Excalibur/Excalibur", so
 * they are base64url-encoded to fit in a single route segment.
 */
export function encodeId(id: string): string {
  // encodeURIComponent first makes the input pure ASCII, which btoa needs.
  return btoa(encodeURIComponent(id)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeId(encoded: string): string {
  const b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  return decodeURIComponent(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)));
}

export const hubHref = (gameId: string): Href => ({
  pathname: '/game/[gameId]',
  params: { gameId },
});

export const categoryHref = (gameId: string, categoryId: string): Href => ({
  pathname: '/game/[gameId]/category/[categoryId]',
  params: { gameId, categoryId },
});

export const itemHref = (gameId: string, itemId: string): Href => ({
  pathname: '/game/[gameId]/item/[itemId]',
  params: { gameId, itemId: encodeId(itemId) },
});

/** A wiki page that is not an item, opened from a link in an article. */
export const pageHref = (gameId: string, articleId: string): Href => ({
  pathname: '/game/[gameId]/page/[articleId]',
  params: { gameId, articleId: encodeId(articleId) },
});
