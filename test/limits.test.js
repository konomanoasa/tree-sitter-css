import assert from "node:assert/strict";
import { test } from "node:test";
import { css, inline_css } from "@konomanoasa/tree-sitter-css";
import { createParser } from "./support/parser.js";

const nestingDepth = 2048;

test("deep color functions resume checking the outer argument and preserve the next declaration", () => {
  const nested = `${"light-dark(red,".repeat(nestingDepth - 1)}red${")".repeat(nestingDepth - 1)}`;
  const value = `light-dark(${nested},2px)`;
  const input = `color:${value};z:0`;
  for (const language of [css, inline_css]) {
    const source = language === css ? `a{${input}}` : input;
    const root = createParser(language).parse(source).rootNode;
    assert.equal(root.hasError, false);
    assert.equal(root.endIndex, source.length);
    assert.equal(root.descendantsOfType("function").length, nestingDepth);
    const issues = root.descendantsOfType("syntax_issue");
    assert.equal(issues.length, 1);
    assert.equal(
      issues[0].firstNamedChild?.firstNamedChild?.type,
      "invalid_value_component",
    );
    assert.equal(issues[0].text, "2px");
    assert.equal(issues[0].parent?.text, value);
    assert.equal(root.descendantsOfType("declaration").at(-1)?.text, "z:0");
  }
});

const nestedValue = `q:${"f(".repeat(nestingDepth)}0${")".repeat(nestingDepth)}`;

for (const { language, name, source, nodeType, count } of [
  {
    language: css,
    name: "nested functions retain the innermost numeric value in a stylesheet",
    source: `a{${nestedValue}}`,
    nodeType: "function",
    count: nestingDepth,
  },
  {
    language: inline_css,
    name: "nested functions retain the innermost numeric value in a declaration list",
    source: nestedValue,
    nodeType: "function",
    count: nestingDepth,
  },
  {
    language: css,
    name: "nested style rules retain the innermost declaration",
    source: `a{${"&{".repeat(nestingDepth)}x:0${"}".repeat(nestingDepth + 1)}`,
    nodeType: "style_rule",
    count: nestingDepth + 1,
  },
]) {
  test(name, () => {
    const root = createParser(language).parse(source).rootNode;
    assert.equal(root.endIndex, source.length);
    assert.equal(root.hasError, false);
    assert.equal(root.descendantsOfType("syntax_issue").length, 0);
    assert.equal(root.descendantsOfType(nodeType).length, count);
    const start = source.indexOf("0");
    const value = root.namedDescendantForIndex(start, start + 1);
    assert.equal(value.type, "number_digits");
    assert.equal(value.text, "0");
  });
}
