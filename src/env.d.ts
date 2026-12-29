declare module '*.vue' {
  import type { DefineComponent } from 'vue';

  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>;
  export default component;
}

declare module 'nunjucks/browser/nunjucks.js' {
  export interface NunjucksEnvironmentOptions {
    autoescape?: boolean;
    lstripBlocks?: boolean;
    throwOnUndefined?: boolean;
    trimBlocks?: boolean;
  }

  export type NunjucksFunction = (...args: unknown[]) => unknown;

  export interface NunjucksEnvironment {
    opts: NunjucksEnvironmentOptions;
    loaders: unknown[];
    globals: Record<string, unknown>;
    filters: Record<string, NunjucksFunction>;
    tests: Record<string, NunjucksFunction>;
    addFilter(name: string, filter: NunjucksFunction): void;
    addGlobal(name: string, value: unknown): void;
  }

  export interface NunjucksRenderContext {
    ctx: Record<string, unknown>;
    env: NunjucksEnvironment;
  }

  export interface NunjucksFrame {
    lookup(name: string): unknown;
  }

  export interface NunjucksNode {
    typename: string;
    value?: unknown;
    children?: NunjucksNode[];
    [field: string]: unknown;
  }

  export interface NunjucksRuntime {
    SafeString: new (value: string) => object;
    callWrap(target: unknown, name: string, context: unknown, args: unknown[]): unknown;
    contextOrFrameLookup(context: NunjucksRenderContext, frame: NunjucksFrame, name: string): unknown;
    fromIterator(value: unknown): unknown;
    makeMacro(argNames: string[], kwargNames: string[], body: NunjucksFunction): NunjucksFunction;
    memberLookup(target: unknown, key: unknown): unknown;
  }

  export interface NunjucksTemplate {
    rootRenderFunc: (
      env: NunjucksEnvironment,
      context: NunjucksRenderContext,
      frame: NunjucksFrame,
      runtime: NunjucksRuntime,
      callback: NunjucksFunction,
    ) => void;
    render(context: Record<string, unknown>): string;
  }

  interface NunjucksModule {
    Environment: new (loaders?: unknown, options?: NunjucksEnvironmentOptions) => NunjucksEnvironment;
    Template: new (
      source: string,
      environment: NunjucksEnvironment,
      path?: string,
      eagerCompile?: boolean,
    ) => NunjucksTemplate;
    lib: {
      _prettifyError(path: string | undefined, withInternals: boolean, error: unknown): Error;
    };
    parser: {
      parse(source: string, extensions: unknown[], options: NunjucksEnvironmentOptions): NunjucksNode;
    };
    runtime: NunjucksRuntime;
  }

  const nunjucks: NunjucksModule;
  export default nunjucks;
}
