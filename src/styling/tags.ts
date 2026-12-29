import { h } from 'vue';
import type { VNode } from 'vue';

const ALLOWED_TAGS = new Set(
  (
    'a abbr article aside b blockquote button cite code dd del div dl dt em fieldset figcaption figure footer ' +
    'form h1 h2 h3 h4 h5 h6 header i ins label legend li main mark nav ol p pre q s section small span strong ' +
    'sub sup time u ul'
  ).split(' '),
);

// An element instead of a tag name, because Vue first looks up a name among the components of the host app.
export function resolveElement(tag: unknown, fallback: string): VNode {
  return h(typeof tag === 'string' && ALLOWED_TAGS.has(tag) ? tag : fallback);
}
