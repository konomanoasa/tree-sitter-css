import assert from "node:assert/strict";
import { test } from "node:test";
import language from "@konomanoasa/tree-sitter-css";
import Parser from "tree-sitter";

test("Node.js captures the declaration name and exposes node metadata", () => {
  const parser = new Parser();
  parser.setLanguage(language);
  assert.equal(parser.getLanguage(), language);
  const source = "a { color: red }";
  const root = parser.parse(source).rootNode;
  assert.equal(root.type, "stylesheet");
  assert.equal(root.hasError, false);
  assert.equal(root.text, source);
  assert.equal(root.descendantsOfType("syntax_issue").length, 0);
  assert.ok(
    language.nodeTypeInfo.some(
      (node) => node.type === "stylesheet" && node.named,
    ),
  );
  const properties = new Parser.Query(language, language.HIGHLIGHTS_QUERY)
    .captures(root)
    .filter((capture) => capture.name === "property");
  assert.deepEqual(
    properties.map((capture) => capture.node.text),
    ["color"],
  );
});
