// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { render } from '../src/render';
import type { WidgetInstance } from '../src/types/instance';

const mounted: WidgetInstance[] = [];

function markdown(value: string): HTMLElement {
  const container = document.createElement('div');

  mounted.push(render(container, { type: 'Markdown', value }));
  return container.querySelector<HTMLElement>('.genui-markdown')!;
}

afterEach(() => {
  mounted.splice(0).forEach((widget) => widget.destroy());
});

describe('markdown leaves out HTML that is not text markup', () => {
  it('drops forms and their fields', () => {
    const element = markdown(
      '<form action="https://other.example"><input type="password" name="p"><input name="q">'
      + '<textarea>t</textarea><select><option>o</option></select><button formaction="https://other.example">Go</button></form>',
    );

    expect(element.querySelector('form, input, textarea, select, option, button')).toBeNull();
  });

  it.each(['style', 'id', 'name', 'data-vragenai-template', 'aria-label', 'onclick'])('drops the %s attribute', (name) => {
    const element = markdown(`<div ${name}="position:fixed">text</div>\n\n<span ${name}="x">text</span>`);

    expect(element.querySelector(`[${name}]`)).toBeNull();
    expect(element.textContent).toContain('text');
  });

  it('drops classes of the host page', () => {
    const element = markdown('<a class="fixed inset-0" href="https://other.example">link</a>\n\n<code class="fixed language-js">x</code>');

    expect(element.querySelector('a')!.hasAttribute('class')).toBe(false);
    expect(element.querySelector('code')!.className).toBe('language-js');
  });

  it.each(['style', 'iframe', 'svg', 'math', 'video', 'audio', 'object', 'embed', 'dialog', 'template'])('drops <%s>', (tag) => {
    expect(markdown(`text\n\n<${tag}>x</${tag}>`).querySelector(tag)).toBeNull();
  });

  it('drops script URLs and handlers', () => {
    const element = markdown('[a](javascript:alert(1))\n\n<img src="x" onerror="alert(1)">');

    expect(element.querySelector('a')!.hasAttribute('href')).toBe(false);
    expect(element.querySelector('img')!.hasAttribute('onerror')).toBe(false);
  });

  it('only keeps a checkbox that cannot be used', () => {
    const inputs = markdown('<input type="checkbox">\n\n<input type="CHECKBOX">\n\n<input type="image" src="x">').querySelectorAll('input');

    expect(inputs).toHaveLength(2);
    inputs.forEach((input) => expect(input.hasAttribute('disabled')).toBe(true));
  });
});

describe('markdown keeps text markup', () => {
  it('renders everything markdown itself produces', () => {
    const element = markdown([
      '# One', '###### Six', '**bold** _italic_ ~~gone~~ `code`', '[link](https://example.com "Title")',
      '![alt](https://example.com/a.png "Title")', '> quote', '- item', '3. third', '---',
      '| a | b |\n| :-- | --: |\n| 1 | 2 |', '```js\nconst a = 1;\n```',
    ].join('\n\n'));

    for (const selector of [
      'h1', 'h6', 'strong', 'em', 'del', 'p > code', 'a[href="https://example.com"][title="Title"]',
      'img[src="https://example.com/a.png"][alt="alt"][title="Title"]', 'blockquote', 'ul > li', 'ol[start="3"]', 'hr',
      'thead th[align="left"]', 'tbody td[align="right"]', 'pre > code.language-js',
    ]) {
      expect(element.querySelector(selector), selector).not.toBeNull();
    }
  });

  it('renders task lists', () => {
    const inputs = markdown('- [x] done\n- [ ] open').querySelectorAll('input');

    expect([...inputs].map((input) => [input.type, input.hasAttribute('checked'), input.hasAttribute('disabled')]))
      .toEqual([['checkbox', true, true], ['checkbox', false, true]]);
  });

  it('keeps simple inline HTML', () => {
    const element = markdown('H<sub>2</sub>O<br>x<sup>2</sup> <kbd>Esc</kbd> <mark>new</mark>\n\n<details open><summary>More</summary>text</details>');

    expect(element.querySelector('sub, sup')).not.toBeNull();
    for (const tag of ['br', 'kbd', 'mark', 'details[open] > summary']) {
      expect(element.querySelector(tag), tag).not.toBeNull();
    }
  });
});
