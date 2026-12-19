import { decodeId, encodeId, toolHref } from './navigation';

describe('item ID encoding', () => {
  it('round-trips game paths without slashes in the encoded form', () => {
    const id = '/Lotus/Weapons/Tenno/Rifle/Rifle';
    const encoded = encodeId(id);
    expect(encoded).not.toMatch(/[/+=]/);
    expect(decodeId(encoded)).toBe(id);
  });
  it('handles non-ASCII names', () => {
    expect(decodeId(encodeId('/Lotus/Ünïcode & co'))).toBe('/Lotus/Ünïcode & co');
  });
});

describe('toolHref', () => {
  it('opens the tool screen with the game and extra params', () => {
    expect(toolHref('warframe', 'compare', { a: 'Braton' })).toEqual({
      pathname: '/game/[gameId]/tool/[tool]',
      params: { gameId: 'warframe', tool: 'compare', a: 'Braton' },
    });
  });
});
