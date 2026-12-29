<script setup lang="ts">
import { camelize, computed } from 'vue';
import { resolveTemplate } from '../template';
import { widgetRegistry } from '../widgetRegistry';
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

const widget = computed(() => widgetRegistry.get(resolvedTemplate.value.type));

const componentProps = computed(() => {
  const { type, key, ...template } = resolvedTemplate.value;
  const result: Record<string, unknown> = {};

  if (typeof key === 'string' || typeof key === 'number') {
    result.key = key;
  }

  // Anything else would end up on the DOM element, where names such as `innerHTML` run script.
  for (const [name, value] of Object.entries(template)) {
    const prop = type === 'Button' && name === 'style' ? 'legacyStyle' : camelize(name);

    if (widget.value?.props.has(prop)) {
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
    :is="widget.component"
    v-if="widget"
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
