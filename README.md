# tree-sitter-css

[![CI](https://github.com/konomanoasa/tree-sitter-css/actions/workflows/ci.yaml/badge.svg)](https://github.com/konomanoasa/tree-sitter-css/actions/workflows/ci.yaml)
[![crates.io](https://img.shields.io/crates/v/konomanoasa-tree-sitter-css?color=ea7233)](https://crates.io/crates/konomanoasa-tree-sitter-css)
[![npm](https://img.shields.io/npm/v/@konomanoasa/tree-sitter-css?color=ea7233)](https://www.npmjs.com/package/@konomanoasa/tree-sitter-css)
[![pkg.go.dev](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fpkg.go.dev%2Fv1%2Fmodule%2Fgithub.com%2Fkonomanoasa%2Ftree-sitter-css&query=%24.version&label=pkg.go.dev&color=ea7233)](https://pkg.go.dev/github.com/konomanoasa/tree-sitter-css/bindings/go)
[![PyPI](https://img.shields.io/pypi/v/konomanoasa-tree-sitter-css?color=ea7233)](https://pypi.org/project/konomanoasa-tree-sitter-css/)
[![Swift Package Index](https://img.shields.io/github/v/tag/konomanoasa/tree-sitter-css?sort=semver&label=swift%20package%20index&color=ea7233)](https://swiftpackageindex.com/konomanoasa/tree-sitter-css)

[Tree-sitter](https://tree-sitter.github.io/tree-sitter/) grammars for
Cascading Style Sheets.

## Installation

```sh
npm install @konomanoasa/tree-sitter-css
```

## Grammars

| Grammar ID   | Dialect    |
| ------------ | ---------- |
| `css`        | CSS        |
| `inline_css` | Inline CSS |

## Development

```sh
npm ci
npm test
```

## Specifications

- [CSS Cascading and Inheritance Level 6 scoped styles](https://www.w3.org/TR/css-cascade-6/#scoped-styles)
- [CSS Conditional Rules Module Level 3 feature queries](https://www.w3.org/TR/css-conditional-3/#at-supports)
- [CSS Conditional Rules Module Level 4 selector queries](https://www.w3.org/TR/css-conditional-4/#at-supports-ext)
- [CSS Conditional Rules Module Level 5](https://www.w3.org/TR/css-conditional-5/)
- [CSS Custom Properties for Cascading Variables Module Level 1](https://www.w3.org/TR/css-variables-1/)
- [CSS Environment Variables Module Level 1](https://www.w3.org/TR/css-env-1/)
- [CSS Fonts Module Level 4 font formats and technologies](https://www.w3.org/TR/css-fonts-4/#src-desc)
- [CSS Functions and Mixins Module Level 1 function body](https://www.w3.org/TR/css-mixins-1/#function-body)
- [Media Queries Level 5](https://www.w3.org/TR/mediaqueries-5/)
- [CSS Nesting Module Level 1](https://www.w3.org/TR/css-nesting-1/)
- [CSS Shadow Module Level 1 selectors](https://drafts.csswg.org/css-shadow-1/#selectors)
- [CSS Shadow Module Level 1 part pseudo-element](https://drafts.csswg.org/css-shadow-1/#part)
- [CSS Box Sizing Module Level 3 preferred sizes](https://www.w3.org/TR/css-sizing-3/#preferred-size-properties)
- [CSS Box Sizing Module Level 4 sizing values](https://www.w3.org/TR/css-sizing-4/#sizing-values)
- [CSS Style Attributes syntax and parsing](https://www.w3.org/TR/css-style-attr/#syntax)
- [CSS Syntax Module Level 3](https://www.w3.org/TR/css-syntax-3/)
- [CSS Values and Units Module Level 4](https://www.w3.org/TR/css-values-4/)
- [CSS Values and Units Module Level 5 arbitrary substitution](https://www.w3.org/TR/css-values-5/#arbitrary-substitution)
- [CSS Values and Units Module Level 5 conditional value selection](https://www.w3.org/TR/css-values-5/#if-notation)
- [CSS Transitions Module Level 2 `@starting-style` rule](https://www.w3.org/TR/css-transitions-2/#defining-before-change-style)
- [Selectors Level 4](https://www.w3.org/TR/selectors-4/)
- [Selectors Level 5](https://www.w3.org/TR/selectors-5/)

## License

[MIT](LICENSE)
