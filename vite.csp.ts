import type { Plugin } from 'vite';

const NUNJUCKS_BROWSER_BUILD = /[\\/]nunjucks[\\/]browser[\\/]nunjucks(-slim)?\.js$/;
const GLOBAL_POLYFILL = 'Function("return this")() || (1,eval)("this")';

/**
 * nunjucks ships a webpack 4 build whose global-object polyfill runs eval on
 * load. The catch around it keeps it harmless, but every host page with a
 * Content Security Policy without 'unsafe-eval' logs a violation for it.
 */
export function cspSafeNunjucks(): Plugin {
  return {
    name: 'genui-csp-safe-nunjucks',
    transform(code, id) {
      if (!NUNJUCKS_BROWSER_BUILD.test(id)) {
        return null;
      }

      if (!code.includes(GLOBAL_POLYFILL)) {
        this.error(`The global-object polyfill in ${id} changed; update cspSafeNunjucks().`);
      }

      return { code: code.replace(GLOBAL_POLYFILL, 'globalThis'), map: null };
    },
  };
}
