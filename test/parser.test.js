import assert from "node:assert/strict";
import { test } from "node:test";
import { css, inline_css } from "@konomanoasa/tree-sitter-css";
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

test("standalone An+B signs stay delimiters on closing an unfinished formula and become operators on repair", () => {
  const parser = createParser();
  const signs = (node) =>
    node
      .descendantsOfType(["+", "-", "delimiter", "number_sign"])
      .map((sign) => [sign.type, sign.text]);
  for (const { prefix, repair, recovered, complete } of [
    {
      prefix: ":nth-child(+n-",
      repair: "1",
      recovered: [
        ["delimiter", "+"],
        ["-", "-"],
      ],
      complete: [
        ["+", "+"],
        ["-", "-"],
      ],
    },
    {
      prefix: ":nth-last-child(+n+",
      repair: " 1",
      recovered: [
        ["delimiter", "+"],
        ["delimiter", "+"],
      ],
      complete: [
        ["+", "+"],
        ["+", "+"],
      ],
    },
    {
      prefix: ":nth-of-type(+\\6",
      repair: "e",
      recovered: [["delimiter", "+"]],
      complete: [["+", "+"]],
    },
    {
      prefix: ":nth-last-of-type(+2n -",
      repair: " 1",
      recovered: [
        ["number_sign", "+"],
        ["delimiter", "-"],
      ],
      complete: [
        ["number_sign", "+"],
        ["-", "-"],
      ],
    },
  ]) {
    for (const [source, outcome] of [
      [prefix, "incomplete_syntax"],
      [`${prefix}){}`, "invalid_syntax"],
    ]) {
      const root = parser.parse(source).rootNode;
      assert.equal(root.hasError, false, source);
      const [reason] = root.descendantsOfType("invalid_pseudo_argument");
      assert.equal(reason?.parent?.type, outcome, source);
      assert.deepEqual(signs(reason), recovered, source);
    }
    const source = `${prefix}${repair}){}`;
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    assert.deepEqual(root.descendantsOfType("syntax_issue"), [], source);
    const [formula] = root.descendantsOfType("an_plus_b");
    assert.deepEqual(signs(formula), complete, source);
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
      issues: [["invalid_pseudo_argument", "f(of)"]],
    },
    {
      source: ":has(:nth-last-child(\\6f f :has(b))){}",
      of: ":has(b)",
      issues: [["missing_pseudo_argument", ""]],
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

test("a nested item without a colon or a body stays a declaration whatever attribute brackets it contains", () => {
  for (const item of ["p[a|b][c|d][e|f]", "p[a|b^=c] ", "p[|0$=c]/**/"]) {
    const root = createParser().parse(`x{${item}}`).rootNode;
    assert.equal(root.hasError, false, item);
    assert.deepEqual(
      root
        .descendantsOfType("syntax_issue")
        .map((issue) => [
          issue.parent?.type,
          issue.parent?.childForFieldName("name")?.text,
          issue.firstNamedChild?.firstNamedChild?.type,
          issue.startIndex,
        ]),
      [["declaration", "p", "missing_colon", 3]],
      item,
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

const nestedValue = `x:${"f(".repeat(nestingDepth)}0${")".repeat(nestingDepth)}`;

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

for (const [property, value] of [
  ["color", "red"],
  ["--a", "{x;y}"],
  ["unicode-range", "U+AB"],
]) {
  test(`inline_css keeps a stray brace in the value of ${property} and preserves the next declaration`, () => {
    const prefix = `${property}:${value}`;
    const source = `${prefix}}x;y:1`;
    const root = createParser(inline_css).parse(source).rootNode;
    assert.equal(root.hasError, false);
    assert.deepEqual(
      root.descendantsOfType("declaration").map((n) => n.text),
      [`${prefix}}x`, "y:1"],
    );
    assert.deepEqual(
      root
        .descendantsOfType("unexpected_closing_delimiter")
        .map((n) => [n.startIndex, n.endIndex]),
      [[prefix.length, prefix.length + 1]],
    );
  });
}
