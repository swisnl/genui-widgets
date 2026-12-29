import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import nunjucks from 'nunjucks/browser/nunjucks.js';
import { resolveTemplate } from '../src/template';

const probe = globalThis as typeof globalThis & { HIT?: number };
const CODE = '"globalThis.HIT=1;return 7"';
const SYMBOL_CALL = 'Function`globalThis\\x2eHIT\\x3d1```';

const expression = (source: string) => `{"type":"Card","x":{{ (${source}) | tojson }}}`;
const statement = (source: string) => `${source}{"type":"Card"}`;

function attempt(template: string, context: Record<string, unknown> = {}): unknown {
  try {
    return resolveTemplate(template, context);
  } catch (error) {
    return error;
  }
}

describe('resolveTemplate does not run script', () => {
  beforeEach(() => {
    delete probe.HIT;
  });

  afterEach(() => {
    delete probe.HIT;
  });

  class Person {
    name = 'Ada';

    greet() {
      return 'hi';
    }
  }

  const memberRoutes: Record<string, [string, Record<string, unknown>?]> = {
    'dot lookup': [expression(`range.constructor(${CODE})()`)],
    'bracket lookup': [expression(`range["constructor"](${CODE})()`)],
    'concatenated key': [expression(`range["con" ~ "structor"](${CODE})()`)],
    'joined key': [expression(`range[["con","structor"]|join](${CODE})()`)],
    'array key': [expression(`range[["constructor"]](${CODE})()`)],
    'nested array key': [expression(`range[[["constructor"]]](${CODE})()`)],
    'key that changes between reads': [
      statement(
        `{% set c = cycler("name", "constructor", "constructor", "constructor") %}{% set k = {"toString": c.next} %}{{ range[k](${CODE})() }}`,
      ),
    ],
    'string method': [expression(`"".sub.constructor(${CODE})()`)],
    'constructor chain from a string': [expression(`"".constructor.constructor(${CODE})()`)],
    'constructor chain from an array': [expression(`[].constructor.constructor(${CODE})()`)],
    'constructor chain from a number': [expression(`(1).constructor.constructor(${CODE})()`)],
    'constructor chain from an object': [expression(`{}.constructor.constructor(${CODE})()`)],
    '__proto__': [expression(`range.__proto__.constructor(${CODE})()`)],
    'prototype': [expression(`range.prototype.constructor.constructor(${CODE})()`)],
    '__lookupGetter__': [expression(`{}.__lookupGetter__("__proto__").constructor(${CODE})()`)],
    'bind': [expression(`range.bind.constructor(${CODE})()`)],
    'set': [statement(`{% set f = range.constructor %}{{ f(${CODE})() }}`)],
    'set block key': [statement(`{% set k %}constructor{% endset %}{{ range[k](${CODE})() }}`)],
    'macro': [statement(`{% macro m() %}{% endmacro %}{{ m.constructor(${CODE})() }}`)],
    'macro argument': [statement(`{% macro m(f) %}{{ f.constructor(${CODE})() }}{% endmacro %}{{ m(range) }}`)],
    'macro argument named after an inherited member': [
      statement(`{% macro m(constructor) %}{{ constructor.constructor(${CODE})() }}{% endmacro %}{{ m() }}`),
    ],
    'caller': [
      statement(
        `{% macro m() %}{{ caller.constructor(${CODE})() }}{% endmacro %}{% call m() %}x{% endcall %}`,
      ),
    ],
    'cycler': [expression(`cycler("a").next.constructor(${CODE})()`)],
    'joiner': [expression(`joiner(",").constructor(${CODE})()`)],
    'slice helper': [expression(`__genuiSlice.constructor(${CODE})()`)],
    'top-level constructor': [expression(`constructor.constructor(${CODE})()`)],
    'top-level __proto__': [expression(`__proto__.constructor.constructor(${CODE})()`)],
    'top-level valueOf': [expression(`valueOf().env.renderString("{{ range.constructor('globalThis.HIT=1')() }}")`)],
    'inherited name used as a filter': [
      expression(`(1|valueOf).env.renderString("{{ range.constructor('globalThis.HIT=1')() }}")`),
    ],
    'loop over an object': [
      statement(`{% for k, v in {"f": range} %}{{ v.constructor(${CODE})() }}{% endfor %}`),
    ],
    'replace callback': [expression(`"x".replace("x", range.constructor(${CODE}))`)],
    'function in the context': [expression(`fn.constructor(${CODE})()`), { fn: () => 1 }],
    'nested function in the context': [expression(`a.fn.constructor(${CODE})()`), { a: { fn: () => 1 } }],
    'class in the context': [expression(`Person.constructor(${CODE})()`), { Person }],
    'instance in the context': [expression(`p.constructor.constructor(${CODE})()`), { p: new Person() }],
    'instance method in the context': [expression(`p.greet.constructor(${CODE})()`), { p: new Person() }],
    'reproduction from the report': [
      '{"type":"Card","x":"{{ range.constructor("globalThis.HIT=1;return 7")() }}"}',
    ],
  };

  const generatedCodeRoutes: Record<string, string> = {
    'variable name': statement(`{{ a"&&${SYMBOL_CALL}&&" }}`),
    'filter name': statement(`{{ 1|a"&&${SYMBOL_CALL}&&" }}`),
    'called member name': statement(
      String.raw`{{ range["\\\", (globalThis.HIT=1), [])), env.opts.autoescape);//"]() }}`,
    ),
    'test name': statement(`{{ 1 is '"+(globalThis.HIT=1)+"' }}`),
    'set target': statement(`{% set '"+(globalThis.HIT=1)+"' = 1 %}`),
    'macro name': statement(`{% macro '"+(globalThis.HIT=1)+"'() %}{% endmacro %}`),
    'macro keyword': statement(
      `{% macro m('"+(globalThis.HIT=1)+"'=1) %}{% endmacro %}{{ m() }}`,
    ),
    'loop key name': statement(
      `{% for a, '"+(globalThis.HIT=1)+"' in {"k": 1} %}{% endfor %}`,
    ),
    'block name': statement(`{% block a"&&${SYMBOL_CALL}&&" %}{% endblock %}`),
  };

  it.each(Object.entries(memberRoutes))('through a member lookup: %s', (_name, [template, context]) => {
    attempt(template, context);
    expect(probe.HIT).toBeUndefined();
  });

  it.each(Object.entries(generatedCodeRoutes))('through generated code: %s', (_name, template) => {
    attempt(template);
    expect(probe.HIT).toBeUndefined();
  });

  it.each([
    ['join', '[range]|join(",", "constructor")', ''],
    ['sum', '[range]|sum("constructor", "")', 'NaN'],
    ['selectattr', '[range, "a", {}]|selectattr("constructor")', []],
    ['rejectattr', '["a"]|rejectattr("constructor")', ['a']],
    ['groupby', '["a"]|groupby("constructor")', { undefined: ['a'] }],
    ['sort', '["b", "a"]|sort(false, false, "constructor")', ['b', 'a']],
  ])('attribute filters skip inherited members: %s', (_name, source, expected) => {
    expect(resolveTemplate(expression(source))).toEqual({ type: 'Card', x: expected });
  });

  it.each([
    '{% include "a" %}',
    '{% import "a" as b %}',
    '{% from "a" import b %}',
    '{% extends "a" %}',
    '{% asyncEach runtime in [1] %}{% endeach %}',
    '{% asyncAll runtime in [1] %}{% endall %}',
  ])('refuses %s', (source) => {
    expect(() => resolveTemplate(statement(source))).toThrow('Unsupported tag');
  });

  it('does not pass the render context to functions from the host', () => {
    let receivedKeys: string[] | undefined;
    const fn = function (this: object) {
      receivedKeys = Object.keys(this);
    };

    resolveTemplate(expression('fn()'), { fn });
    expect(receivedKeys).toEqual([]);
  });

  it('leaves the shared nunjucks runtime as it is', () => {
    resolveTemplate(statement(''));
    expect(nunjucks.runtime.memberLookup([], 'constructor')).toBeTypeOf('function');
    expect('constructor' in new nunjucks.Environment([]).filters).toBe(true);
  });
});

describe('resolveTemplate only reads own properties', () => {
  let getterCalls = 0;

  class Person {
    name = 'Ada';

    greet() {
      return 'inherited';
    }

    slice() {
      return 'inherited';
    }

    get secret() {
      getterCalls += 1;
      return 'inherited';
    }
  }

  const person = Object.assign(new Person(), { job: 'Engineer' });
  const parent = { city: 'inherited' };
  const child = Object.assign(Object.create(parent), { name: 'Ada' }) as Record<string, unknown>;

  beforeEach(() => {
    getterCalls = 0;
  });

  it.each([
    ['own property', 'person.name', 'Ada'],
    ['inherited method', 'person.greet', null],
    ['inherited method by key', 'person["greet"]', null],
    ['inherited getter', 'person.secret', null],
    ['inherited value', 'child.city', null],
    ['constructor', 'person.constructor', null],
    ['prototype', 'person.__proto__', null],
    ['string constructor', '"".constructor', null],
    ['array constructor', '[].constructor', null],
    ['function member', 'format.call', null],
    ['top-level constructor', 'constructor', null],
    ['slice of an object with a slice method', 'person[:2]', { name: 'Ada', job: 'Engineer' }],
    ['dictsort', 'child|dictsort', [['name', 'Ada']]],
  ])('%s', (_name, source, expected) => {
    expect(resolveTemplate(expression(source), { child, format: () => 'x', person })).toEqual({
      type: 'Card',
      x: expected,
    });
    expect(getterCalls).toBe(0);
  });

  it('loops over own properties', () => {
    const template = '{"type":"Card","x":"{% for k, v in child %}{{ k }}={{ v }} {{ loop.length }}{% endfor %}"}';

    expect(resolveTemplate(template, { child })).toEqual({ type: 'Card', x: 'name=Ada 1' });
  });

  it.each([
    ['variable', '{{ a"b" }}', 'Invalid name'],
    ['filter', '{{ 1|a"b" }}', 'Invalid name'],
    ['set target', `{% set 'a"b' = 1 %}`, 'Invalid name'],
    ['test', `{{ 1 is 'a"b' }}`, 'Invalid test name'],
    ['called member', String.raw`{{ range["\\\"b"]() }}`, 'Invalid function name'],
  ])('refuses an unsafe %s name', (_name, source, message) => {
    expect(() => resolveTemplate(statement(source))).toThrow(message);
  });
});

describe('resolveTemplate keeps ordinary templates working', () => {
  const context = () => ({
    date: new Date(0),
    format: (value: string) => `<${value}>`,
    helpers: { suffix: '!', shout(value: string) { return value + this.suffix; } },
    items: [
      { name: 'B', value: 2, done: true },
      { name: 'A', value: 1, done: false },
    ],
    price: 3.14159,
    scores: new Map([['ada', 1]]),
    tags: ['x', 'y', 'z'],
    team: { constructor: 'Ferrari' },
    title: 'Hello World',
  });

  it.each<[string, unknown]>([
    ['title.length', 11],
    ['title.toUpperCase()', 'HELLO WORLD'],
    ['title.split(" ")[1]', 'World'],
    ['title.replace("Hello", "Bye")', 'Bye World'],
    ['title.includes("World")', true],
    ['title[0:5]', 'Hello'],
    ['price.toFixed(2)', '3.14'],
    ['tags.length', 3],
    ['tags.join("-")', 'x-y-z'],
    ['tags.indexOf("y")', 1],
    ['tags[1:]', ['y', 'z']],
    ['(title|safe)[:5]', 'Hello'],
    ['missing[:5]', null],
    ['price[:5]', 3.14159],
    ['tags.map(format)', ['<x>', '<y>', '<z>']],
    ['date.toISOString()', '1970-01-01T00:00:00.000Z'],
    ['scores.get("ada")', 1],
    ['format(title)', '<Hello World>'],
    ['helpers.shout("hi")', 'hi!'],
    ['team.constructor', 'Ferrari'],
    ['team.missing.deeper', null],
    ['items[0].name', 'B'],
    ['items|join(", ", "name")', 'B, A'],
    ['items|sum("value")', 3],
    ['items|sum("value", 10)', 13],
    ['missing|join(", ", "name")', ''],
    ['(items|selectattr("done")|first).name', 'B'],
    ['(items|rejectattr("done")|first).name', 'A'],
    ['(items|sort(attribute="name")|first).name', 'A'],
    ['title is string', true],
    ['missing is none', false],
    ['user?.name', null],
  ])('%s', (source, expected) => {
    expect(resolveTemplate(expression(source), context())).toEqual({ type: 'Card', x: expected });
  });

  it.each([
    [
      'macro with defaults and keywords',
      '{% macro m(a, b=2, c="z") %}{{ a }}{{ b }}{{ c }}{% endmacro %}',
      '{{ m(1) }},{{ m(1, 3) }},{{ m(1, c=5) }},{{ m(a=7, b=8) }}',
      '12z,13z,125,78z',
    ],
    [
      'call block',
      '{% macro m() %}[{{ caller("q") }}]{% endmacro %}',
      '{% call(v) m() %}in {{ v }}{% endcall %}',
      '[in q]',
    ],
    [
      'cycler and joiner',
      '{% set c = cycler("a", "b") %}{% set j = joiner("-") %}',
      '{{ c.next() }}{{ c.next() }}{{ c.current }}{{ j() }}1{{ j() }}2',
      'abb1-2',
    ],
    ['loop over a map', '', '{% for k, v in scores %}{{ k }}{{ v }}{% endfor %}', 'ada1'],
    ['loop over an object', '', '{% for k, v in helpers %}{{ loop.index }}{{ k }} {% endfor %}', '1suffix 2shout '],
    ['switch', '', '{% switch title %}{% case "Hello World" %}yes{% default %}no{% endswitch %}', 'yes'],
  ])('%s', (_name, setup, source, expected) => {
    expect(resolveTemplate(`${setup}{"type":"Card","x":"${source}"}`, context())).toEqual({
      type: 'Card',
      x: expected,
    });
  });
});
