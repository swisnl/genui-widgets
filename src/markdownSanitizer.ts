import DOMPurify from 'dompurify';

const ALLOWED_TAGS = [
  'a', 'b', 'blockquote', 'br', 'code', 'del', 'details', 'div', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i',
  'img', 'input', 'ins', 'kbd', 'li', 'mark', 'ol', 'p', 'pre', 's', 'small', 'span', 'strong', 'sub', 'summary', 'sup',
  'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'u', 'ul',
];

const ALLOWED_ATTR = [
  'align', 'alt', 'checked', 'class', 'colspan', 'disabled', 'height', 'href', 'open', 'rowspan', 'src', 'start',
  'title', 'type', 'width',
];

let purifier: ReturnType<typeof DOMPurify> | undefined;

function createPurifier(): ReturnType<typeof DOMPurify> {
  // An own instance, because DOMPurify shares its hooks with everything else that uses the same one.
  const instance = DOMPurify(window);

  instance.addHook('afterSanitizeAttributes', (node) => {
    const language = node.tagName === 'CODE' && node.getAttribute('class')?.match(/(?:^|\s)(language-\S+)/)?.[1];

    if (language) {
      node.setAttribute('class', language);
    } else {
      node.removeAttribute('class');
    }

    if (node.tagName !== 'INPUT') {
      return;
    }

    if (node.getAttribute('type')?.toLowerCase() === 'checkbox') {
      node.setAttribute('disabled', '');
    } else {
      node.remove();
    }
  });

  return instance;
}

export function sanitizeMarkdownHtml(html: string): string {
  purifier ??= createPurifier();

  return purifier.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR, ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false });
}
