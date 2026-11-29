import assert from "node:assert/strict";
import { test } from "node:test";
import css from "@konomanoasa/tree-sitter-css";
import Parser from "tree-sitter";

test("the packaged CSS language captures the declaration name and exposes node metadata", () => {
  const parser = new Parser();
  parser.setLanguage(css);
  const tree = parser.parse("a { color: red }");
  assert.ok(!tree.rootNode.hasError);
  assert.equal(tree.rootNode.descendantsOfType("syntax_issue").length, 0);
  assert.ok(
    css.nodeTypeInfo.some((node) => node.type === "stylesheet" && node.named),
  );
  const properties = new Parser.Query(css, css.HIGHLIGHTS_QUERY)
    .captures(tree.rootNode)
    .filter((capture) => capture.name === "property");
  assert.deepEqual(
    properties.map((capture) => capture.node.text),
    ["color"],
  );
});
