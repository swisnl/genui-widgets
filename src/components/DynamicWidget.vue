<script setup lang="ts">
import { camelize, computed } from 'vue';
import type { Component } from 'vue';
import { resolveTemplate } from '../template';
import type { TemplateContext, WidgetTemplate, WidgetTemplateSource } from '../types/widget';

const props = withDefaults(
  defineProps<{
    template: WidgetTemplateSource;
    templateContext?: TemplateContext;
  }>(),
  {
    templateContext: () => ({}),
  },
);

function trackReactiveValue(value: unknown, seen = new Set<unknown>()): void {
  if (!value || typeof value !== 'object' || seen.has(value)) {
    return;
  }

  seen.add(value);

  if (Array.isArray(value)) {
    for (const item of value) {
      trackReactiveValue(item, seen);
    }

    return;
  }

  for (const key in value as Record<string, unknown>) {
    trackReactiveValue((value as Record<string, unknown>)[key], seen);
  }
}

// Load sibling widgets eagerly
const modules = import.meta.glob('./*.vue', { eager: true }) as Record<string, { default: Component }>;
const widgets = new Map<string, Component>();

for (const path in modules) {
  const name = path.split('/').pop()?.replace('.vue', '');

  if (name && name !== 'DynamicWidget') {
    widgets.set(name, modules[path].default);
  }
}

// These render a Box and hand it every prop they do not declare themselves.
const BOX_WIDGETS = new Set(['Row', 'Col', 'ListView', 'ListViewItem', 'Form']);

function declaredProps(type: string): string[] {
  return Object.keys((widgets.get(type) as { props?: object } | undefined)?.props ?? {});
}

function allowedProps(type: string): Set<string> {
  return new Set([...declaredProps(type), ...(BOX_WIDGETS.has(type) ? declaredProps('Box') : [])]);
}

function isAccessibilityAttribute(name: string, value: unknown): boolean {
  return /^(?:role|aria-[a-z]+)$/.test(name) && ['string', 'number', 'boolean'].includes(typeof value);
}

const resolvedTemplate = computed<WidgetTemplate>(() => {
  if (typeof props.template !== 'string') {
    trackReactiveValue(props.template);
  }

  trackReactiveValue(props.templateContext);
  return resolveTemplate(props.template, props.templateContext);
});

const componentToRender = computed(() => widgets.get(resolvedTemplate.value.type));

const componentProps = computed(() => {
  const { type, key, ...template } = resolvedTemplate.value;
  const allowed = allowedProps(type);
  const result: Record<string, unknown> = {};

  if (typeof key === 'string' || typeof key === 'number') {
    result.key = key;
  }

  // Anything else would end up on the DOM element, where names such as `innerHTML` run script.
  for (const [name, value] of Object.entries(template)) {
    const prop = type === 'Button' && name === 'style' ? 'legacyStyle' : camelize(name);

    if (allowed.has(prop)) {
      result[prop] = value;
    } else if (isAccessibilityAttribute(name, value)) {
      result[name] = value;
    }
  }

  return result;
});
</script>

<template>
  <component
    :is="componentToRender"
    v-if="componentToRender"
    v-bind="componentProps"
  >
    <template v-if="resolvedTemplate.children && resolvedTemplate.children.length > 0">
      <DynamicWidget
        v-for="(child, index) in resolvedTemplate.children"
        :key="index"
        :template="child"
      />
    </template>
  </component>
</template>
