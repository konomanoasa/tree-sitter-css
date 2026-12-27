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

- [CSS Custom Properties for Cascading Variables Module Level 1](https://www.w3.org/TR/css-variables-1/)
- [CSS Nesting Module Level 1](https://www.w3.org/TR/css-nesting-1/)
- [CSS Style Attributes syntax and parsing](https://www.w3.org/TR/css-style-attr/#syntax)
- [CSS Syntax Module Level 3](https://www.w3.org/TR/css-syntax-3/)
- [Selectors Level 4](https://www.w3.org/TR/selectors-4/)

## License

[MIT](LICENSE)
