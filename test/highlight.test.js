import assert from "node:assert/strict";
import { test } from "node:test";
import css from "@konomanoasa/tree-sitter-css";
import Parser from "tree-sitter";
import { runTreeSitter } from "../scripts/tree-sitter.js";
import { createParser } from "./support/parser.js";

const query = new Parser.Query(css, css.HIGHLIGHTS_QUERY);

function captures(source) {
  const capturesByStart = new Map();
  for (const { name, node } of query.captures(
    createParser().parse(source).rootNode,
  )) {
    assert.equal(node.childCount, 0);
    assert.ok(node.startIndex < node.endIndex);
    capturesByStart.set(node.startIndex, [node.text, name]);
  }
  return [...capturesByStart.values()];
}

test("selector and declaration owners override the default identifier capture", () => {
  assert.deepEqual(captures("a:hover { color: red }"), [
    ["a", "tag"],
    [":", "punctuation.delimiter"],
    ["hover", "attribute"],
    ["{", "punctuation.bracket"],
    ["color", "property"],
    [":", "punctuation.delimiter"],
    ["red", "string.special.symbol"],
    ["}", "punctuation.bracket"],
  ]);
});

test("an open comment keeps its written delimiters and content highlighted", () => {
  assert.deepEqual(captures(".card { /*x"), [
    [".", "punctuation.delimiter"],
    ["card", "type"],
    ["{", "punctuation.bracket"],
    ["/*", "comment"],
    ["x", "comment"],
  ]);
});

test("a partial attribute matcher highlights the written operator and value", () => {
  assert.deepEqual(captures("[href^'x'i]{}"), [
    ["[", "punctuation.bracket"],
    ["href", "tag.attribute"],
    ["^", "operator"],
    ["'", "punctuation.delimiter"],
    ["x", "string"],
    ["'", "punctuation.delimiter"],
    ["i", "keyword.modifier"],
    ["]", "punctuation.bracket"],
    ["{", "punctuation.bracket"],
    ["}", "punctuation.bracket"],
  ]);
});

test("range and functional pseudo-selector captures follow their owning contexts", () => {
  assert.deepEqual(
    captures("<!-- :state(x)::part(y){unicode-range:U+4??} -->"),
    [
      ["<!--", "punctuation.special"],
      [":", "punctuation.delimiter"],
      ["state", "attribute"],
      ["(", "punctuation.bracket"],
      ["x", "string.special.symbol"],
      [")", "punctuation.bracket"],
      [":", "punctuation.delimiter"],
      [":", "punctuation.delimiter"],
      ["part", "attribute"],
      ["(", "punctuation.bracket"],
      ["y", "string.special.symbol"],
      [")", "punctuation.bracket"],
      ["{", "punctuation.bracket"],
      ["unicode-range", "property"],
      [":", "punctuation.delimiter"],
      ["U+4??", "number"],
      ["}", "punctuation.bracket"],
      ["-->", "punctuation.special"],
    ],
  );
});

test("escaped names, function brackets, units and var references have exact captures", () => {
  assert.deepEqual(
    captures(":is(.ca\\72 d){--gap:10px;x:calc(50% + var(--gap,red))}"),
    [
      [":", "punctuation.delimiter"],
      ["is", "attribute"],
      ["(", "punctuation.bracket"],
      [".", "punctuation.delimiter"],
      ["ca", "type"],
      ["\\72 ", "string.escape"],
      ["d", "type"],
      [")", "punctuation.bracket"],
      ["{", "punctuation.bracket"],
      ["--gap", "property"],
      [":", "punctuation.delimiter"],
      ["10", "number"],
      ["px", "type"],
      [";", "punctuation.delimiter"],
      ["x", "property"],
      [":", "punctuation.delimiter"],
      ["calc", "function.call"],
      ["(", "punctuation.bracket"],
      ["50", "number"],
      ["%", "punctuation.special"],
      ["var", "function.call"],
      ["(", "punctuation.bracket"],
      ["--gap", "variable"],
      [",", "punctuation.delimiter"],
      ["red", "string.special.symbol"],
      [")", "punctuation.bracket"],
      [")", "punctuation.bracket"],
      ["}", "punctuation.bracket"],
    ],
  );
});

test("leading numeric signs are operators and exponent signs keep the number capture", () => {
  assert.deepEqual(captures("a{x:-1.5e+2px +.3E-4%}").slice(4, -1), [
    ["-", "operator"],
    ["1", "number"],
    [".", "number"],
    ["5", "number"],
    ["e", "number"],
    ["+", "number"],
    ["2", "number"],
    ["px", "type"],
    ["+", "operator"],
    [".", "number"],
    ["3", "number"],
    ["E", "number"],
    ["-", "number"],
    ["4", "number"],
    ["%", "punctuation.special"],
  ]);
});

test("An+B operators stay distinct from identifier hyphens and invalid argument delimiters", () => {
  assert.deepEqual(captures(":nth-child(+n - 1){}").slice(3, -3), [
    ["+", "operator"],
    ["n", "string.special.symbol"],
    ["-", "operator"],
    ["1", "number"],
  ]);
  assert.deepEqual(captures(":nth-child(n-1){}").slice(3, -3), [
    ["n-1", "string.special.symbol"],
  ]);
  assert.deepEqual(captures(":nth-child(n +){}").slice(3, -3), [
    ["n", "string.special.symbol"],
  ]);
});

test("complete and incomplete priorities highlight the bang but ordinary values do not", () => {
  assert.deepEqual(captures("a{x:{} !important}").slice(6, -1), [
    ["!", "punctuation.special"],
    ["important", "keyword.modifier"],
  ]);
  assert.deepEqual(captures("a{x:{} !im").slice(6), [
    ["!", "punctuation.special"],
    ["im", "string.special.symbol"],
  ]);
  assert.deepEqual(captures("a{x:red !im").slice(4), [
    ["red", "string.special.symbol"],
    ["im", "string.special.symbol"],
  ]);
});

test("the CLI accepts the configured CSS highlight captures", () => {
  const result = runTreeSitter(
    ["highlight", "--check", "--quiet", "--grammar-path", "."],
    { input: "a { color: red }" },
  );
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.doesNotMatch(result.stderr, /non-standard highlight capture/i);
});
