import { describe, expect, it } from 'vitest';
import { creditLine, wikiPageUrl } from '../src';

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
