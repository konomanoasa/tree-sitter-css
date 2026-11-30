import assert from "node:assert/strict";
import { test } from "node:test";
import { createParser } from "./support/parser.js";

const nestingDepth = 2048;

test("only top-level commas separate language ranges and their diagnostics", () => {
  const parser = createParser();
  for (const [spelling, type] of [
    ['"en,fr"', "string"],
    ["en\\,fr", "identifier"],
    ["f(en,fr)", "syntax_issue"],
    ["[en,fr]", "syntax_issue"],
    ["{en,fr}", "syntax_issue"],
    ["url(en,fr)", "syntax_issue"],
  ]) {
    const root = parser.parse(`:lang(,${spelling},de){}`).rootNode;
    assert.equal(root.hasError, false, spelling);
    const [list] = root.descendantsOfType("language_range_list");
    assert.deepEqual(
      list.children.map((node) => [node.type, node.text]),
      [
        ["syntax_issue", ""],
        [",", ","],
        [type, spelling],
        [",", ","],
        ["identifier", "de"],
      ],
      spelling,
    );
  }
});

test("nth-child separates the of-list from formula recovery and retains its selector issues", () => {
  for (const { source, argument, of, issues } of [
    {
      source: ":nth-child(2n of ? .ok){}",
      argument: "2n",
      of: "? .ok",
      issues: [["invalid_selector_token", "?"]],
    },
    {
      source: ":has(:nth-last-child(f(of) \\6f f :has(b))){}",
      of: ":has(b)",
      issues: [
        ["invalid_pseudo_argument", "f(of)"],
        ["nested_has", "has("],
      ],
    },
    {
      source: ":has(:nth-last-child(\\6f f :has(b))){}",
      of: ":has(b)",
      issues: [
        ["missing_pseudo_argument", ""],
        ["nested_has", "has("],
      ],
    },
    {
      source: ":nth-child(of(.x)){}",
      issues: [["invalid_pseudo_argument", "of(.x)"]],
    },
    {
      source: ":nth-of-type(2n of .ok){}",
      issues: [["invalid_pseudo_argument", "2n of .ok"]],
    },
  ]) {
    const root = createParser().parse(source).rootNode;
    const nth = root
      .descendantsOfType("pseudo_class_selector")
      .find((node) => node.text.startsWith(":nth-"));
    assert.ok(nth);
    assert.equal(root.hasError, false, source);
    assert.equal(nth.childForFieldName("argument")?.text, argument, source);
    assert.equal(nth.childForFieldName("of")?.text, of, source);
    assert.deepEqual(
      root
        .descendantsOfType("syntax_issue")
        .map((issue) => [
          issue.firstNamedChild?.firstNamedChild?.type,
          issue.text,
        ]),
      issues,
      source,
    );
  }
});

test("selector lists retain the valid selector after a malformed comma-separated item prefix", () => {
  for (const [source, listType, reason, prefix] of [
    ["a, f() .ok {}", "selector_list", "invalid_selector_token", "f()"],
    [
      "@media{a, ] .ok {}}",
      "selector_list",
      "unexpected_closing_delimiter",
      "]",
    ],
    [
      "x{a, ) .ok {} y:1}",
      "relative_selector_list",
      "unexpected_closing_delimiter",
      ")",
    ],
    [
      ":is(a, ? .ok){}",
      "forgiving_selector_list",
      "invalid_selector_token",
      "?",
    ],
    [
      ":has(a, ] .ok){}",
      "relative_selector_list",
      "unexpected_closing_delimiter",
      "]",
    ],
    [
      ":has(:not(a, ] .ok)){}",
      "selector_list",
      "unexpected_closing_delimiter",
      "]",
    ],
  ]) {
    const root = createParser().parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    const [issue] = root.descendantsOfType("syntax_issue");
    assert.equal(issue.parent?.type, listType, source);
    assert.equal(issue.firstNamedChild?.firstNamedChild?.type, reason, source);
    assert.equal(issue.text, prefix, source);
    assert.equal(
      issue.nextNamedSibling?.descendantsOfType("class_selector")[0]?.text,
      ".ok",
      source,
    );
  }
});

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
