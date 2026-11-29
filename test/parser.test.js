import assert from "node:assert/strict";
import { test } from "node:test";
import { createParser } from "./support/parser.js";

const nestingDepth = 2048;

for (const { name, source, nodeType, count } of [
  {
    name: "nested functions retain the innermost numeric value",
    source: `a{x:${"f(".repeat(nestingDepth)}0${")".repeat(nestingDepth)}}`,
    nodeType: "function",
    count: nestingDepth,
  },
  {
    name: "nested style rules retain the innermost declaration",
    source: `a{${"&{".repeat(nestingDepth)}x:0${"}".repeat(nestingDepth + 1)}`,
    nodeType: "style_rule",
    count: nestingDepth + 1,
  },
]) {
  test(name, () => {
    const root = createParser().parse(source).rootNode;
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
