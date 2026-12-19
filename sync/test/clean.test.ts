import { describe, expect, it } from 'vitest';
import { warframeAdapter } from '../src/adapters/warframe';
import { cleanArticleHtml, splitOffSections } from '../src/html/clean';

const base = {
  baseUrl: 'https://wiki.example.com',
  removeSelectors: ['.navbox', '.infobox'],
  dropSections: ['Localization'],
};

const page = (body: string) => `<div class="mw-content-ltr mw-parser-output">${body}</div>`;

describe('cleanArticleHtml', () => {
  it('splits on h2/h3 headings and keeps the lead', () => {
    const res = cleanArticleHtml(
      page(`
        <p>Lead text.</p>
        <div class="mw-heading mw-heading2"><h2 id="A">Acquisition</h2><span class="mw-editsection">[edit]</span></div>
        <p>Drops from bosses.</p>
        <div class="mw-heading mw-heading3"><h3 id="H">Historical</h3></div>
        <ul><li>Used to drop elsewhere.</li></ul>
        <h2 class="mw-html-heading">Skins</h2><p>Some skins.</p>`),
      base,
    );
    expect(res.sections.map((s) => [s.heading, s.level])).toEqual([
      [null, 0],
      ['Acquisition', 2],
      ['Historical', 3],
      ['Skins', 2],
    ]);
    expect(res.sections.map((s) => s.index)).toEqual([0, 1, 2, 3]);
    expect(res.sections[1]!.html).toBe('<p>Drops from bosses.</p>');
    expect(res.text).toContain('Drops from bosses.');
  });

  it('drops listed sections together with their sub-sections', () => {
    const res = cleanArticleHtml(
      page(`<p>Lead.</p>
        <div class="mw-heading mw-heading2"><h2>Localization</h2></div><p>Names</p>
        <div class="mw-heading mw-heading3"><h3>Name</h3></div><p>Nom</p>
        <div class="mw-heading mw-heading2"><h2>Trivia</h2></div><p>Fun fact.</p>`),
      base,
    );
    expect(res.sections.map((s) => s.heading)).toEqual([null, 'Trivia']);
  });

  it('removes scripts, styles, navboxes and adapter selectors but reads the header image first', () => {
    const res = cleanArticleHtml(
      page(`<div class="infobox"><img src="/images/thumb/X.png/300px-X.png" width="300"></div>
        <style>.a{}</style><script>alert(1)</script>
        <p onclick="evil()" style="color:red">Body <span>text</span>.</p>
        <table class="navbox"><tr><td>Nav</td></tr></table>`),
      { ...base, headerImageSelector: '.infobox img' },
    );
    expect(res.headerImageUrl).toBe('https://wiki.example.com/images/thumb/X.png/300px-X.png');
    expect(res.sections).toHaveLength(1);
    expect(res.sections[0]!.html).toBe('<p>Body text.</p>');
  });

  it('makes links absolute and unwraps anchors, red links and file links', () => {
    const res = cleanArticleHtml(
      page(`<p><a href="/w/Mag" title="Mag">Mag</a> <a href="#cite_note-1">[1]</a>
        <a class="new" href="/w/Missing?action=edit&redlink=1">Missing</a>
        <a href="/w/File:X.png"><img src="/images/X.png" width="100"></a>
        <a href="javascript:alert(1)">bad</a></p>`),
      base,
    );
    const html = res.sections[0]!.html;
    expect(html).toContain('<a href="https://wiki.example.com/w/Mag">Mag</a>');
    expect(html).not.toContain('cite_note');
    expect(html).not.toContain('redlink');
    expect(html).not.toContain('File:');
    expect(html).toContain(
      '<img src="https://wiki.example.com/images/X.png" width="100" />'.replace(' />', '>'),
    );
    expect(html).not.toContain('javascript');
  });

  it('removes small icon images and empty wrappers', () => {
    const res = cleanArticleHtml(
      page(`<p>Deals <img src="/images/Slash.png" width="16"> damage.</p><div><span></span></div>`),
      base,
    );
    expect(res.sections[0]!.html).toBe('<p>Deals damage.</p>');
  });

  it('collapses the spaces a removed icon leaves inside bold text', () => {
    const res = cleanArticleHtml(
      page(`<p>Sold for <b><img src="/images/Credits.png" width="20">&#160;1,250</b>.</p>`),
      base,
    );
    expect(res.sections[0]!.html).toBe('<p>Sold for <b>1,250</b>.</p>');
  });

  it('keeps spacing inside code and pre, and the spaces around kept images', () => {
    const res = cleanArticleHtml(
      page(
        `<p>Run <code>a    b</code> here.</p><pre>x   y</pre><p>Before <img src="/images/Map.png" width="300"> after.</p>`,
      ),
      base,
    );
    const html = res.sections[0]!.html;
    expect(html).toContain('<code>a    b</code>');
    expect(html).toContain('<pre>x   y</pre>');
    expect(html).toContain('Before <img');
    expect(html).toContain('> after.');
  });

  it('replaces icon-only tooltips with their name', () => {
    const res = cleanArticleHtml(
      page(
        `<table><tr><td><span class="tooltip" data-param-name="Credits"><span class="icon"><img src="/i.png" width="32"></span></span><br>25,000</td></tr></table>`,
      ),
      { ...base, iconLabels: { selector: '.tooltip[data-param-name]', attr: 'data-param-name' } },
    );
    expect(res.text).toContain('Credits 25,000');
  });

  it('removes audio players and their file links', () => {
    const res = cleanArticleHtml(
      page(
        `<dl><span class="audio-button"><span typeof="mw:File"><audio controls><source src="/images/A.ogg"></audio></span></span>&#160;(<a class="internal" href="/images/A.ogg">download</a>, <a href="/w/File:A.ogg">history</a>) Ash speaks.</dl><p>Ash. Avatar of murder.</p>`,
      ),
      base,
    );
    expect(res.text).toBe('Ash speaks. Ash. Avatar of murder.');
  });

  it('turns tabber tabs into headed blocks', () => {
    const res = cleanArticleHtml(
      page(
        `<div class="tabber"><div class="tabbertab" data-title="Base"><p>One</p></div><div class="tabbertab" data-title="Prime"><p>Two</p></div></div>`,
      ),
      base,
    );
    expect(res.sections[0]!.html).toContain('<h4>Base</h4>');
    expect(res.sections[0]!.html).toContain('<h4>Prime</h4>');
  });
});

describe('splitOffSections', () => {
  it('moves named sections and their sub-sections out', () => {
    const sections = [
      { index: 0, heading: null, level: 0, html: '<p>Lead</p>' },
      { index: 1, heading: 'Trivia', level: 2, html: '<p>T</p>' },
      { index: 2, heading: 'Patch History', level: 2, html: '<p>U1</p>' },
      { index: 3, heading: 'Older', level: 3, html: '<p>U0</p>' },
      { index: 4, heading: 'Media', level: 2, html: '<p>M</p>' },
    ];
    const { kept, moved } = splitOffSections(sections, ['Patch History']);
    expect(kept.map((s) => s.heading)).toEqual([null, 'Trivia', 'Media']);
    expect(kept.map((s) => s.index)).toEqual([0, 1, 2]);
    expect(moved.get('Patch History')!.map((s) => [s.heading, s.level, s.index])).toEqual([
      [null, 0, 0],
      ['Older', 3, 1],
    ]);
  });
});

describe('Warframe cleanup', () => {
  const wf = { baseUrl: 'https://wiki.warframe.com', ...warframeAdapter.clean };

  it('drops the gallery guidelines box and sound clips from Media pages', () => {
    const res = cleanArticleHtml(
      page(`<table style="padding:5px"><tbody><tr><td><b>The following page is a <a href="/w/Category:Gallery">gallery page</a> of Excalibur.</b></td></tr>
        <tr><td><ul><li><b>High resolution preferred</b>.</li></ul></td></tr></tbody></table>
        <div class="mw-heading mw-heading2"><h2>SFX</h2></div>
        <ul><li>Using any ability <dl><span class="audio-button"><audio controls><source src="/images/A.ogg"></audio></span>&#160;(<a href="/images/A.ogg">download</a>, <a href="/w/File:A.ogg">history</a>)</dl></li></ul>
        <div class="mw-heading mw-heading2"><h2>Images</h2></div>
        <ul><li><div><img src="/images/thumb/X.png/136px-X.png" width="136"></div><div>The Braton in Codex.</div></li></ul>`),
      wf,
    );
    expect(res.sections.map((s) => s.heading)).toEqual(['Images']);
    expect(res.text).not.toContain('gallery page');
    expect(res.text).not.toContain('download');
    expect(res.sections[0]!.html).toContain('<img');
  });

  it('removes only the guidelines box when it sits inside a layout table', () => {
    const res = cleanArticleHtml(
      page(`<table><tbody><tr><td>
        <table><tbody><tr><td>A <a href="/w/Category:Gallery">gallery page</a>.</td></tr></tbody></table>
        <p>The page itself.</p>
        </td></tr></tbody></table>`),
      wf,
    );
    expect(res.text).not.toContain('gallery page');
    expect(res.text).toContain('The page itself.');
  });
});
