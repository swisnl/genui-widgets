import type { Component } from 'vue';

interface RegisteredWidget {
  component: Component;
  props: Set<string>;
}

// These render a Box and hand it every prop they do not declare themselves.
const BOX_WIDGETS = ['Row', 'Col', 'ListView', 'ListViewItem', 'Form'];

const modules = import.meta.glob(['./components/*.vue', '!./components/DynamicWidget.vue'], {
  eager: true,
  import: 'default',
}) as Record<string, Component & { props?: object }>;

export const widgetRegistry = new Map<string, RegisteredWidget>(
  Object.entries(modules).map(([path, component]) => [
    path.slice('./components/'.length, -'.vue'.length),
    { component, props: new Set(Object.keys(component.props ?? {})) },
  ]),
);

for (const type of BOX_WIDGETS) {
  widgetRegistry.get('Box')?.props.forEach((prop) => widgetRegistry.get(type)?.props.add(prop));
}
