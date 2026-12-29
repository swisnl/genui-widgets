# Changelog

All notable changes to `genui-widgets` will be documented in this file.

## Unreleased

### Changed
- Jinja templates can read own properties and the standard string, array, number, date, map and set members. Inherited members of other objects, such as methods and getters of class instances, resolve to `undefined`
- Names in Jinja templates may only contain letters, digits, `_` and `$`
- `{% include %}`, `{% import %}`, `{% extends %}`, `{% asyncEach %}` and `{% asyncAll %}` are not supported in widget templates and throw an error
- Widget JSON only sets the props a widget declares, `role` and `aria-*`. `Row`, `Col`, `ListView`, `ListViewItem` and `Form` also accept the `Box` props. Other keys, such as `class`, `style`, `id` and `data-*`, are ignored. `style` on `Button` still works
- `as` on `Box`, `Text` and `Title` accepts a fixed list of HTML tags and falls back to the default tag otherwise
- `Markdown` only renders text markup, links, images, tables and task lists. Other HTML, such as forms, and attributes such as `style`, `id` and `class` are left out
- Requires `dompurify` 3.5 or higher

### Fixed
- The standalone browser build `dist/genui-widgets.js` no longer fails with `process is not defined`
- Stricter handling of HTML in `Markdown`
- Stricter handling of widget props, tags and types
- Stricter handling of member access and names in Jinja templates
