# Changelog

All notable changes to `genui-widgets` will be documented in this file.

## Unreleased

### Changed
- Jinja templates can read own properties and the standard string, array, number, date, map and set members. Inherited members of other objects, such as methods and getters of class instances, resolve to `undefined`
- Names in Jinja templates may only contain letters, digits, `_` and `$`
- `{% include %}`, `{% import %}`, `{% extends %}`, `{% asyncEach %}` and `{% asyncAll %}` are not supported in widget templates and throw an error

### Fixed
- Stricter handling of member access and names in Jinja templates
