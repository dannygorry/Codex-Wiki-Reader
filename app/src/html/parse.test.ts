import { isBlock, parseHtml } from './parse';

describe('parseHtml', () => {
  it('builds a tree and decodes entities', () => {
    const nodes = parseHtml('<p>Hi &amp; <b>bye</b></p>');
    expect(nodes).toEqual([
      {
        type: 'element',
        tag: 'p',
        attrs: {},
        children: [
          { type: 'text', text: 'Hi & ' },
          { type: 'element', tag: 'b', attrs: {}, children: [{ type: 'text', text: 'bye' }] },
        ],
      },
    ]);
  });

  it('treats a link around an image as a block', () => {
    const [link] = parseHtml('<a href="https://x"><img src="https://y"></a>');
    expect(isBlock(link!)).toBe(true);
    const [plain] = parseHtml('<a href="https://x">text</a>');
    expect(isBlock(plain!)).toBe(false);
  });
});
