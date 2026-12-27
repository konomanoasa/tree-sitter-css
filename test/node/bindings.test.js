import assert from "node:assert/strict";
import { test } from "node:test";
import { css, inline_css } from "@konomanoasa/tree-sitter-css";
import Parser from "tree-sitter";

for (const { language, goal, source, tags } of [
  {
    language: css,
    goal: "stylesheet",
    source: "a { color: red }",
    tags: ["a"],
  },
  {
    language: inline_css,
    goal: "declaration_list",
    source: "color: red",
    tags: [],
  },
])
  test(`Node.js ${goal} captures the declaration name and exposes node metadata`, () => {
    const parser = new Parser();
    parser.setLanguage(language);
    assert.equal(parser.getLanguage(), language);

    const root = parser.parse(source).rootNode;
    assert.equal(root.type, goal);
    assert.equal(root.hasError, false);
    assert.equal(root.text, source);
    assert.equal(root.descendantsOfType("syntax_issue").length, 0);
    assert.ok(
      language.nodeTypeInfo.some((node) => node.type === goal && node.named),
    );
    const captures = new Parser.Query(
      language,
      language.HIGHLIGHTS_QUERY,
    ).captures(root);
    const texts = (name) =>
      captures
        .filter((capture) => capture.name === name)
        .map((capture) => capture.node.text);
    assert.deepEqual(texts("property"), ["color"]);
    assert.deepEqual(texts("tag"), tags);
  });
