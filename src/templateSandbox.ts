import nunjucks from 'nunjucks/browser/nunjucks.js';
import type {
  NunjucksEnvironment,
  NunjucksFrame,
  NunjucksNode,
  NunjucksRenderContext,
} from 'nunjucks/browser/nunjucks.js';

type AnyFunction = (...args: unknown[]) => unknown;

const BLOCKED_FUNCTION_NAMES = new Set(['constructor', 'prototype', '__proto__']);

const names = (list: string) => new Set(list.split(' '));

// Fixed lists instead of the live prototypes, because a host page can add its own methods to those.
const STRING_MEMBERS = names(
  'length at charAt charCodeAt codePointAt concat endsWith includes indexOf isWellFormed lastIndexOf ' +
    'localeCompare match matchAll normalize padEnd padStart repeat replace replaceAll search slice split ' +
    'startsWith substr substring toLocaleLowerCase toLocaleUpperCase toLowerCase toString toUpperCase ' +
    'toWellFormed trim trimEnd trimLeft trimRight trimStart valueOf',
);
const ARRAY_MEMBERS = names(
  'at concat copyWithin entries every fill filter find findIndex findLast findLastIndex flat flatMap ' +
    'forEach includes indexOf join keys lastIndexOf map pop push reduce reduceRight reverse shift slice ' +
    'some sort splice toLocaleString toReversed toSorted toSpliced toString unshift values with',
);
const NUMBER_MEMBERS = names('toExponential toFixed toLocaleString toPrecision toString valueOf');
const BOOLEAN_MEMBERS = names('toString valueOf');
const DATE_MEMBERS = names(
  'getDate getDay getFullYear getHours getMilliseconds getMinutes getMonth getSeconds getTime ' +
    'getTimezoneOffset getUTCDate getUTCDay getUTCFullYear getUTCHours getUTCMilliseconds getUTCMinutes ' +
    'getUTCMonth getUTCSeconds toDateString toISOString toJSON toLocaleDateString toLocaleString ' +
    'toLocaleTimeString toString toTimeString toUTCString valueOf',
);
const REGEXP_MEMBERS = names('exec flags global ignoreCase multiline source test toString');
const COLLECTION_MEMBERS = names('entries forEach get has keys size values');
const OBJECT_MEMBERS = names('hasOwnProperty toString');

function inheritedMembers(target: unknown): Set<string> {
  if (target instanceof nunjucks.runtime.SafeString) {
    return STRING_MEMBERS;
  }

  switch (Object.prototype.toString.call(target)) {
    case '[object String]':
      return STRING_MEMBERS;
    case '[object Array]':
      return ARRAY_MEMBERS;
    case '[object Number]':
      return NUMBER_MEMBERS;
    case '[object Boolean]':
      return BOOLEAN_MEMBERS;
    case '[object Date]':
      return DATE_MEMBERS;
    case '[object RegExp]':
      return REGEXP_MEMBERS;
    case '[object Map]':
    case '[object Set]':
      return COLLECTION_MEMBERS;
    default:
      return OBJECT_MEMBERS;
  }
}

function hasOwn(target: unknown, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(target, key);
}

export function memberLookup(target: unknown, rawKey: unknown): unknown {
  if (target === undefined || target === null || typeof target === 'function') {
    return undefined;
  }

  // Converted once: an object key can return a different name on every conversion.
  const key = String(rawKey);

  if (!hasOwn(target, key) && !inheritedMembers(target).has(key)) {
    return undefined;
  }

  const value = (target as Record<string, unknown>)[key];

  if (typeof value !== 'function') {
    return value;
  }

  if (BLOCKED_FUNCTION_NAMES.has(key)) {
    return undefined;
  }

  return (...args: unknown[]) => (value as AnyFunction).apply(target, args);
}

function contextOrFrameLookup(
  context: NunjucksRenderContext,
  frame: NunjucksFrame,
  name: string,
): unknown {
  const value = frame.lookup(name);

  if (value !== undefined) {
    return value;
  }

  if (hasOwn(context.ctx, name)) {
    return context.ctx[name];
  }

  return hasOwn(context.env.globals, name) ? context.env.globals[name] : undefined;
}

function callWrap(target: unknown, name: string, _context: unknown, args: unknown[]): unknown {
  // nunjucks passes its render context as `this`, which leads to the environment.
  return nunjucks.runtime.callWrap(target, name, Object.create(null), args);
}

function makeMacro(argNames: string[], kwargNames: string[], body: AnyFunction): AnyFunction {
  const macro = nunjucks.runtime.makeMacro(argNames, kwargNames, body);

  // nunjucks reads missing arguments from a plain object, which also finds inherited names.
  return (...args) => {
    const last = args[args.length - 1];
    const hasKeywords = typeof last === 'object' && last !== null && hasOwn(last, '__keywords');
    const positional = hasKeywords ? args.slice(0, -1) : args;
    const keywords = Object.assign(Object.create(null), hasKeywords ? last : {}, { __keywords: true });

    return macro(...positional, keywords);
  };
}

function ownProperties(value: unknown): unknown {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.assign(Object.create(null), value)
    : value;
}

function fromIterator(value: unknown): unknown {
  return typeof value === 'function' ? [] : ownProperties(nunjucks.runtime.fromIterator(value));
}

const sandboxRuntime = {
  ...nunjucks.runtime,
  callWrap,
  contextOrFrameLookup,
  fromIterator,
  makeMacro,
  memberLookup,
};

const ALLOWED_NODES = names(
  'Add And Array Block Caller Capture Case Compare CompareOperand Concat Dict Div Filter FloorDiv For ' +
    'FunCall Group If In InlineIf Is KeywordArgs Literal LookupVal Macro Mod Mul Neg NodeList Not Or ' +
    'Output Pair Pos Pow Root Set Sub Super Switch Symbol TemplateData',
);
const SAFE_NAME = /^[\p{L}\p{M}\p{N}_$?&]+$/u;
const SAFE_QUOTED_TEXT = /^(?:[^"\\\r\n]|\\[^\r\n])*$/;

function isNode(value: unknown): value is NunjucksNode {
  return typeof value === 'object' && value !== null && 'typename' in value;
}

function assertName(node: unknown): void {
  if (!isNode(node) || node.typename !== 'Symbol' || !SAFE_NAME.test(String(node.value))) {
    throw new Error(`Invalid name in widget template: ${isNode(node) ? String(node.value) : 'unknown'}`);
  }
}

function assertLoopNames(name: NunjucksNode): void {
  if (name.typename === 'Array') {
    name.children?.forEach(assertName);
  } else {
    assertName(name);
  }
}

function assertMacroArguments(args: NunjucksNode): void {
  for (const argument of args.children ?? []) {
    if (argument.typename === 'Dict' || argument.typename === 'KeywordArgs') {
      argument.children?.forEach((pair) => assertName(pair.key));
    } else {
      assertName(argument);
    }
  }
}

// Mirrors Compiler._getNodeName, which nunjucks writes into the generated code.
function calledName(node: NunjucksNode): string {
  switch (node.typename) {
    case 'Symbol':
    case 'Literal':
      return String(node.value);
    case 'FunCall':
      return `the return value of (${calledName(node.name as NunjucksNode)})`;
    case 'LookupVal':
      return `${calledName(node.target as NunjucksNode)}["${calledName(node.val as NunjucksNode)}"]`;
    default:
      return '--expression--';
  }
}

function assertGeneratedNames(node: NunjucksNode): void {
  switch (node.typename) {
    case 'Symbol':
      assertName(node);
      break;
    case 'Block':
    case 'Filter':
      assertName(node.name);
      break;
    case 'For':
      assertLoopNames(node.name as NunjucksNode);
      break;
    case 'FunCall':
      if (!SAFE_QUOTED_TEXT.test(calledName(node.name as NunjucksNode).replace(/"/g, '\\"'))) {
        throw new Error('Invalid function name in widget template.');
      }
      break;
    case 'Is': {
      const test = node.right as NunjucksNode;
      const name = isNode(test.name) ? test.name.value : test.value;

      if (!SAFE_NAME.test(String(name))) {
        throw new Error('Invalid test name in widget template.');
      }
      break;
    }
    case 'Macro':
      assertName(node.name);
      assertMacroArguments(node.args as NunjucksNode);
      break;
    case 'Caller':
      assertMacroArguments(node.args as NunjucksNode);
      break;
    case 'Set':
      (node.targets as NunjucksNode[]).forEach(assertName);
      break;
  }
}

/**
 * nunjucks turns a template into JavaScript source and copies some names into it
 * unescaped, so every name is checked before that source is generated.
 */
function assertSafeSyntax(value: unknown): void {
  if (Array.isArray(value)) {
    value.forEach(assertSafeSyntax);
    return;
  }

  if (!isNode(value)) {
    return;
  }

  if (!ALLOWED_NODES.has(value.typename)) {
    throw new Error(`Unsupported tag in widget template: ${value.typename}`);
  }

  assertGeneratedNames(value);
  Object.values(value).forEach(assertSafeSyntax);
}

function readAttributes(items: unknown, attribute: unknown): unknown[] {
  return Array.from((items ?? []) as ArrayLike<unknown>, (item) => memberLookup(item, attribute));
}

export function createSandboxedEnvironment(): NunjucksEnvironment {
  const environment = new nunjucks.Environment([], {
    autoescape: false,
    lstripBlocks: true,
    trimBlocks: true,
  });
  const { dictsort, join, sum } = environment.filters;

  // The default loaders fetch templates from the host page.
  environment.loaders = [];
  // Otherwise inherited names such as `valueOf` count as filters and tests.
  Object.setPrototypeOf(environment.filters, null);
  Object.setPrototypeOf(environment.tests, null);

  environment.addFilter('dictsort', (value, ...options) => dictsort(ownProperties(value), ...options));
  environment.addFilter('join', (items, separator, attribute) =>
    join(attribute ? readAttributes(items, attribute) : items, separator),
  );
  environment.addFilter('sum', (items, attribute, start) =>
    sum(attribute ? readAttributes(items, attribute) : items, undefined, start),
  );
  environment.addFilter('selectattr', (items, attribute) =>
    (items as unknown[]).filter((item) => Boolean(memberLookup(item, attribute))),
  );
  environment.addFilter('rejectattr', (items, attribute) =>
    (items as unknown[]).filter((item) => !memberLookup(item, attribute)),
  );

  return environment;
}

export function renderSandboxed(
  environment: NunjucksEnvironment,
  source: string,
  context: Record<string, unknown>,
): string {
  try {
    assertSafeSyntax(nunjucks.parser.parse(source, [], environment.opts));
  } catch (error) {
    throw nunjucks.lib._prettifyError(undefined, false, error);
  }

  const template = new nunjucks.Template(source, environment, undefined, true);
  const { rootRenderFunc } = template;

  // Swapped per template, so the runtime of a nunjucks copy shared with the host page stays as it is.
  template.rootRenderFunc = (env, renderContext, frame, _runtime, callback) =>
    rootRenderFunc(env, renderContext, frame, sandboxRuntime, callback);

  return template.render(context);
}
