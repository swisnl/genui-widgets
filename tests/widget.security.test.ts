import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, h, nextTick } from 'vue';
import DynamicWidget from '../src/components/DynamicWidget.vue';
import { render } from '../src/render';
import type { WidgetInstance } from '../src/types/instance';
import type { WidgetTemplate } from '../src/types/widget';

const MARKUP = '<b class="injected">x</b>';
const mounted: WidgetInstance[] = [];

function mount(template: Record<string, unknown>, format?: 'chatkit'): HTMLElement {
  const container = document.createElement('div');

  mounted.push(render(container, template as unknown as WidgetTemplate, { format }));
  return container;
}

function attributeNames(container: HTMLElement): string[] {
  return [...container.querySelectorAll('*')].flatMap((element) => element.getAttributeNames());
}

afterEach(() => {
  mounted.splice(0).forEach((widget) => widget.destroy());
  vi.restoreAllMocks();
});

const samples: Record<string, Record<string, unknown>> = {
  Badge: { label: 'x' },
  BaseLoader: {},
  Box: {},
  Button: { label: 'x' },
  Caption: { value: 'x' },
  Card: {},
  Checkbox: {},
  Col: {},
  DatePicker: {},
  Divider: {},
  Form: {},
  Icon: { name: 'info' },
  Image: { src: 'x.png' },
  Input: {},
  Label: { value: 'x', fieldName: 'x' },
  ListView: {},
  ListViewItem: {},
  Markdown: { value: 'x' },
  RadioGroup: {},
  Row: {},
  Select: {},
  Spacer: {},
  Text: { value: 'x' },
  Textarea: {},
  Title: { value: 'x' },
};

describe('widget JSON only sets known props', () => {
  it.each(Object.entries(samples))('%s ignores other keys', (type, props) => {
    const plain = mount({ type, name: 'field', ...props }).innerHTML;
    const container = mount({
      type,
      name: 'field',
      ...props,
      innerHTML: MARKUP,
      'inner-h-t-m-l': MARKUP,
      '.innerHTML': MARKUP,
      '^innerHTML': MARKUP,
      textContent: 'injected',
      outerHTML: MARKUP,
      onclick: 'globalThis.HIT=1',
      onClick: 'globalThis.HIT=1',
      ONCLICK: 'globalThis.HIT=1',
      'on-click': 'globalThis.HIT=1',
      'onUpdate:modelValue': 'globalThis.HIT=1',
      onerror: 'globalThis.HIT=1',
      onVnodeMounted: 'globalThis.HIT=1',
      '^onclick': 'globalThis.HIT=1',
      srcdoc: MARKUP,
      href: 'javascript:void 0',
      action: 'javascript:void 0',
      formaction: 'javascript:void 0',
      ref: 'x',
      ref_for: true,
      is: 'script',
      class: 'injected',
      id: 'injected',
      'data-injected': 'x',
      constructor: 'x',
      ...JSON.parse('{"__proto__":{"innerHTML":"x"}}'),
    });

    expect(container.innerHTML).toBe(plain);
  });

  it('ignores them on nested widgets and in ChatKit format', () => {
    const template = {
      type: 'Card',
      children: [{ type: 'Row', children: [{ type: 'Box', innerHTML: MARKUP, onclick: 'x', onClick: 'x' }] }],
    };

    for (const container of [mount(template), mount(template, 'chatkit')]) {
      expect(container.querySelector('.injected')).toBeNull();
      expect(attributeNames(container).filter((name) => name.startsWith('on'))).toEqual([]);
    }
  });

  it.each(['script', 'SCRIPT', 'iframe', 'style', 'object', 'embed', 'svg', 'link', 'base', 'template', 'x-element'])(
    'does not create a %s element',
    (tag) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});

      for (const type of ['Box', 'Row', 'Col', 'ListView', 'ListViewItem', 'Form', 'Text', 'Title']) {
        const container = mount({ type, value: 'x', as: tag });

        expect(container.querySelector(tag), type).toBeNull();
        expect(container.childElementCount, type).toBe(1);
      }
    },
  );

  it('does not accept a component definition as a tag', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    for (const type of ['Box', 'Text', 'Title']) {
      const container = mount({ type, as: { template: MARKUP, innerHTML: MARKUP } });

      expect(container.querySelector('.injected')).toBeNull();
      expect(container.firstElementChild?.className).toContain('genui-');
    }
  });

  it.each(['constructor', '__proto__', 'toString', 'valueOf', 'hasOwnProperty', 'DynamicWidget', 'script'])(
    'renders nothing for type %s',
    (type) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const container = mount({ type, innerHTML: MARKUP });

      expect(container.childElementCount).toBe(0);
      expect(container.textContent).toBe('');
    },
  );

  it('renders an HTML element when the host app has a component with that name', () => {
    const hostComponent = { name: 'Button', component: () => h('i', 'host') };

    for (const type of ['Box', 'Row', 'Text', 'Title']) {
      const container = document.createElement('div');
      const app = createApp({
        render: () => h(DynamicWidget, { template: { type, value: 'x', as: 'button' } as unknown as WidgetTemplate }),
      });

      app.component(hostComponent.name, hostComponent.component);
      app.mount(container);

      expect(container.firstElementChild?.localName, type).toBe('button');
      app.unmount();
    }
  });

  it.each(Object.entries(samples))('%s adds no classes from other props', (type, props) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const keys = [
      'align', 'background', 'border', 'color', 'direction', 'fit', 'justify', 'position', 'radius', 'size', 'spacing',
      'textAlign', 'variant', 'weight', 'wrap',
    ];
    const separators = [' ', '\t', '\n', '\f', '\r'];

    for (const separator of separators) {
      const extra = Object.fromEntries(keys.map((key) => [key, `md${separator}injected`]));

      expect(mount({ type, ...props, ...extra }).querySelector('.injected')).toBeNull();
    }
    expect(mount({ type, ...props, size: ['md injected'] }).querySelector('.injected')).toBeNull();
  });

  it('renders no icon for an inherited name', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    for (const name of ['constructor', 'toString', '__proto__']) {
      expect(mount({ type: 'Icon', name }).textContent).toBe('');
      expect(mount({ type: 'Button', iconStart: name }).textContent).toBe('');
    }
  });
});

describe('widget JSON keeps its documented props', () => {
  it.each(['Row', 'Col', 'ListView', 'ListViewItem', 'Form'])('%s accepts the Box props', (type) => {
    const handler = vi.fn();
    const container = mount({
      type,
      padding: '4px',
      width: 120,
      background: 'red',
      gap: '3px',
      onClickAction: { type: 'open', payload: {} },
    });
    const element = container.firstElementChild as HTMLElement;

    container.addEventListener('genui-action', (event) => handler((event as CustomEvent).detail.action.type));
    element.click();

    expect(element.style.width).toBe('120px');
    expect(element.style.padding).toBe('4px');
    expect(element.style.background).toBe('red');
    expect(element.style.gap).toBe('3px');
    expect(handler).toHaveBeenCalledWith('open');
  });

  it('accepts kebab-case names', () => {
    const container = mount({
      type: 'Row',
      'aspect-ratio': '1 / 1',
      children: [
        { type: 'Text', value: 'x', 'text-align': 'center' },
        { type: 'RadioGroup', 'aria-label': 'Choice', options: [] },
      ],
    });

    expect((container.firstElementChild as HTMLElement).style.aspectRatio).toBe('1 / 1');
    expect(container.querySelector('.genui-text--align-center')).not.toBeNull();
    expect(container.querySelector('[aria-label="Choice"]')).not.toBeNull();
  });

  it.each([
    ['Box', 'section'],
    ['Row', 'ul'],
    ['Text', 'span'],
    ['Title', 'h1'],
  ])('%s can render as %s', (type, tag) => {
    expect(mount({ type, value: 'x', as: tag }).firstElementChild?.localName).toBe(tag);
  });

  it.each(Object.entries(samples))('%s keeps role and aria attributes', (type, props) => {
    const element = mount({
      type,
      ...props,
      role: 'group',
      'aria-label': '"><b>Offer</b>',
      'aria-hidden': true,
      'aria-level': 2,
    }).firstElementChild!;

    expect(element.getAttribute('role')).toBe('group');
    expect(element.getAttribute('aria-label')).toBe('"><b>Offer</b>');
    expect(element.getAttribute('aria-hidden')).toBe('true');
    expect(element.getAttribute('aria-level')).toBe('2');
  });

  it('only keeps aria attributes with a plain name and value', () => {
    const element = mount({
      type: 'Box',
      role: { toString: 'x' },
      'aria-label': ['x'],
      'aria-': 'x',
      'aria-x onclick': 'x',
      '^aria-label': 'x',
      '.aria-label': 'x',
      'ARIA-LABEL': 'x',
    }).firstElementChild!;

    expect(element.getAttributeNames().filter((name) => name !== 'class' && name !== 'style')).toEqual([]);
  });

  it('keeps its elements when the template changes', async () => {
    const container = document.createElement('div');
    const template = (value: string) =>
      ({ type: 'Box', as: 'section', children: [{ type: 'Text', value }, { type: 'Input', name: 'q' }] }) as unknown as WidgetTemplate;
    const widget = render(container, template('before'));
    const elements = [...container.querySelectorAll('section, p, input')];

    mounted.push(widget);
    widget.update(template('after'));
    await nextTick();

    expect(container.querySelector('p')?.textContent).toContain('after');
    expect([...container.querySelectorAll('section, p, input')]).toEqual(elements);
    elements.forEach((element) => expect(container.contains(element)).toBe(true));
  });

  it('keeps Form a form', () => {
    expect(mount({ type: 'Form' }).firstElementChild?.localName).toBe('form');
  });

  it('maps ChatKit actions and the Button style', async () => {
    const handler = vi.fn();
    const container = mount(
      { type: 'Button', label: 'Go', style: 'secondary', onClick: { type: 'go' } },
      'chatkit',
    );

    container.addEventListener('genui-action', (event) => handler((event as CustomEvent).detail.action));
    container.querySelector('button')?.click();
    await nextTick();

    expect(handler).toHaveBeenCalledWith({ type: 'go' });
    expect(container.querySelector('.genui-button--variant-outline')).not.toBeNull();
  });
});
