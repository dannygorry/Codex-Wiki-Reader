import { decodeId, encodeId } from './navigation';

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
