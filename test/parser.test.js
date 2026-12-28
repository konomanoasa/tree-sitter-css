import assert from "node:assert/strict";
import { test } from "node:test";
import { css, inline_css } from "@konomanoasa/tree-sitter-css";
import { createParser } from "./support/parser.js";

const nestingDepth = 2048;

test("completing an escaped if name gives its semicolons branch syntax and keeps escaped operators", () => {
  for (const language of [css, inline_css]) {
    const parser = createParser(language);
    for (const [name, count] of [
      ["i\\65 ", 0],
      ["i\\66 ", 2],
    ]) {
      const input = `q:${name}(MeDiA(print) \\61 nd supports(x:y):a;EL\\53 E:b;);z:0`;
      const root = parser.parse(
        language === css ? `p{${input}}` : input,
      ).rootNode;
      assert.equal(root.hasError, false, input);
      assert.deepEqual(root.descendantsOfType("syntax_issue"), [], input);
      const branches = root.descendantsOfType("if_branch");
      assert.equal(branches.length, count, input);
      assert.equal(
        branches[0]
          ?.childForFieldName("condition")
          ?.childForFieldName("operator")?.text,
        count ? "\\61 nd" : undefined,
      );
      assert.equal(
        branches[1]?.childForFieldName("keyword")?.text,
        count ? "EL\\53 E" : undefined,
      );
      assert.equal(root.descendantsOfType("declaration").at(-1)?.text, "z:0");
    }
  }
});

test("ending a layer name or namespace at a required component stays incomplete until it is supplied", () => {
  const parser = createParser();
  for (const [prefix, suffix] of [
    ["@layer theme.", "buttons;"],
    ["@namespace svg", " url(x);"],
    ["@import", ' "x" layer;'],
  ]) {
    const partial = parser.parse(prefix).rootNode;
    assert.equal(partial.hasError, false, prefix);
    assert.deepEqual(
      partial
        .descendantsOfType("incomplete_syntax")
        .map((n) => [n.firstNamedChild?.type, n.startIndex, n.endIndex]),
      [
        [
          prefix === "@import"
            ? "missing_rule_prelude"
            : "missing_prelude_component",
          prefix.length,
          prefix.length,
        ],
      ],
    );
    const complete = parser.parse(prefix + suffix).rootNode;
    assert.equal(complete.hasError, false, prefix);
    assert.deepEqual(complete.descendantsOfType("syntax_issue"), []);
  }
});

test("group rules inherit scope independently of permission to write declarations", () => {
  const parser = createParser();
  for (const group of [
    "@media print",
    "@supports (display:grid)",
    "@container (width > 0px)",
    "@layer theme",
    "@scope",
    "@starting-style",
  ]) {
    for (const { source, reasons } of [
      {
        source: `@SCOPE{${group}{--x:1;>b{}}}`,
        reasons: ["disallowed_declaration"],
      },
      { source: `a{@s\\63 ope{${group}{--x:1;>b{}}}}`, reasons: [] },
    ]) {
      const root = parser.parse(source).rootNode;
      assert.equal(root.hasError, false, source);
      assert.deepEqual(
        root
          .descendantsOfType("syntax_issue")
          .map((node) => node.firstNamedChild?.firstNamedChild?.type),
        reasons,
        source,
      );
      assert.deepEqual(
        root
          .descendantsOfType(["declaration", "relative_selector_list"])
          .filter((node) => node.parent?.type !== "simple_block")
          .map((node) => [node.type, node.text]),
        [
          ["declaration", "--x:1"],
          ["relative_selector_list", ">b"],
        ],
        source,
      );
    }
  }
});

test("nested conditions carry result declarations through a function and restore normal groups afterwards", () => {
  const parser = createParser();
  for (const condition of [
    "@media print",
    "@supports (display:grid)",
    "@container (width > 0px)",
    "@when media(print)",
    "@when media(screen){}@else",
  ]) {
    const root = parser.parse(
      `@f\\75 nction --f(){${condition}{@media all{result:2}}}@media all{a{}}`,
    ).rootNode;
    assert.equal(root.hasError, false, condition);
    assert.deepEqual(
      root
        .descendantsOfType(["declaration", "style_rule", "syntax_issue"])
        .filter(
          (node) =>
            node.type !== "declaration" || node.parent?.type !== "simple_block",
        )
        .map((node) => [node.type, node.text]),
      [
        ["declaration", "result:2"],
        ["style_rule", "a{}"],
      ],
      condition,
    );
  }
});

test("shadow pseudo arguments preserve the first compound and isolate the invalid suffix", () => {
  const parser = createParser();
  for (const pseudo of [":host", ":HOST-context", "::slo\\74 ted"]) {
    for (const [input, argument, problem] of [
      ["a > b", "a", "> b"],
      ["a .b", "a", ".b"],
      [".a, .b", ".a", ", .b"],
      ["x/**/y", "x", "y"],
      [".a::before", ".a", "::before"],
      ["svg|a:is(.a,.b)", "svg|a:is(.a,.b)", ""],
      [".a/**/.b", ".a/**/.b", ""],
    ]) {
      const source = `${pseudo}(${input}){}p{}`;
      const root = parser.parse(source).rootNode;
      assert.equal(root.hasError, false, source);
      const [owner] = root.descendantsOfType([
        "pseudo_element_selector",
        "pseudo_class_selector",
      ]);
      const node = owner.childForFieldName("argument");
      assert.equal(node?.type, "compound_selector", source);
      assert.equal(node.text, argument, source);
      assert.deepEqual(
        root
          .descendantsOfType("syntax_issue")
          .map((issue) => [
            issue.parent?.id,
            issue.firstNamedChild?.firstNamedChild?.type,
            issue.text,
          ]),
        problem ? [[owner.id, "invalid_pseudo_argument", problem]] : [],
        source,
      );
      assert.equal(root.lastNamedChild?.text, "p{}", source);
    }
  }
});

test("column positions share An+B with type positions and exclude the child selector clause", () => {
  const parser = createParser();
  for (const name of [
    "nth-col",
    "nth-last-col",
    "nth-of-type",
    "nth-last-of-type",
  ]) {
    const root = parser.parse(`:${name}(2n+1):${name}(odd of a){}`).rootNode;
    assert.equal(root.hasError, false, name);
    assert.deepEqual(
      root
        .descendantsOfType(["an_plus_b", "invalid_pseudo_argument"])
        .map((node) => [node.type, node.text]),
      [
        ["an_plus_b", "2n+1"],
        ["invalid_pseudo_argument", "odd of a"],
      ],
      name,
    );
  }
});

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
