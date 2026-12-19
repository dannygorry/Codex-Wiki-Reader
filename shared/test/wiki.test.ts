import { describe, expect, it } from 'vitest';
import { creditLine, wikiPageUrl, wikiTitleFromUrl } from '../src';

describe('wikiPageUrl', () => {
  it('replaces spaces and keeps slashes for sub-pages', () => {
    expect(wikiPageUrl('https://wiki.warframe.com', 'Excalibur/Patch History')).toBe(
      'https://wiki.warframe.com/w/Excalibur/Patch_History',
    );
  });

  it('encodes special characters', () => {
    expect(wikiPageUrl('https://wiki.warframe.com/', "Kuva Bramma & Co's")).toBe(
      "https://wiki.warframe.com/w/Kuva_Bramma_%26_Co's",
    );
  });
});

describe('creditLine', () => {
  it('names the wiki and license', () => {
    expect(creditLine('WARFRAME Wiki', 'CC BY-NC-SA 3.0')).toBe(
      'From the WARFRAME Wiki · CC BY-NC-SA 3.0',
    );
  });
});

describe('wikiTitleFromUrl', () => {
  const base = 'https://wiki.warframe.com';
  it('reads titles of article links on the same wiki', () => {
    expect(wikiTitleFromUrl('https://wiki.warframe.com/w/Kuva_Bramma', base)).toBe('Kuva Bramma');
    expect(wikiTitleFromUrl('https://wiki.warframe.com/w/Excalibur/Abilities#Passive', base)).toBe(
      'Excalibur/Abilities',
    );
  });
  it('ignores other sites and special pages', () => {
    expect(wikiTitleFromUrl('https://en.wikipedia.org/wiki/Excalibur', base)).toBeNull();
    expect(wikiTitleFromUrl('https://wiki.warframe.com/w/File:X.png', base)).toBeNull();
    expect(wikiTitleFromUrl('https://wiki.warframe.com/w/Category%3AFoo', base)).toBeNull();
  });
});
