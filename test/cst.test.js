import assert from "node:assert/strict";
import test from "node:test";
import { createParser, parseBytes } from "./support/parser.js";

test("isolated UTF-16 surrogates retain their source positions inside CSS identifiers", () => {
  const source = "a{x:b\ud800c; y:\udfff}";
  const root = createParser().parse(source).rootNode;
  assert.deepEqual(
    root
      .descendantsOfType("declaration_value")
      .map((value) =>
        value.namedChildren.map((node) => [
          node.type,
          node.startIndex,
          node.endIndex,
          node.text,
        ]),
      ),
    [[["identifier", 4, 7, "b\ud800c"]], [["identifier", 11, 12, "\udfff"]]],
  );
});

test("undecodable bytes between items and after URL whitespace retain separate issue ranges", () => {
  const tree = parseBytes(
    Buffer.from("a{\xff x:url(c \xfe\xffd);y:1}", "latin1"),
  );
  for (const expected of [
    "(invalid_encoding [0, 2] - [0, 3]",
    "(declaration [0, 4] - [0, 16]",
    "(unexpected_url_whitespace [0, 11] - [0, 12]",
    "(invalid_encoding [0, 12] - [0, 14]",
    "(bad_url_remnants [0, 14] - [0, 15]",
    "(declaration [0, 17] - [0, 20]",
  ])
    assert.ok(tree.includes(expected), expected);
});

test("absent selectors and rule bodies occupy empty ranges while matcher whitespace occupies its source", () => {
  const tree = createParser().parse("{} a{.bad} [x^ =v]{}");
  const [emptyRule, outerRule, attributeRule] = tree.rootNode.namedChildren;
  const nestedRule = outerRule.childForFieldName("body")?.firstNamedChild;
  const [attribute] = attributeRule.descendantsOfType("attribute_selector");
  const matcher = attribute.childForFieldName("operator");
  assert.ok(nestedRule && matcher);
  assert.equal(tree.rootNode.hasError, false);
  assert.equal(emptyRule.childForFieldName("body")?.text, "{}");
  assert.equal(nestedRule.childForFieldName("selector")?.text, ".bad");
  assert.equal(attribute.childForFieldName("value")?.text, "v");
  for (const { owner, reason, range } of [
    { owner: emptyRule, reason: "missing_selector", range: [0, 0] },
    { owner: nestedRule, reason: "missing_rule_block", range: [9, 9] },
    {
      owner: matcher,
      reason: "unexpected_matcher_whitespace",
      range: [14, 15],
    },
  ]) {
    const issue = owner.childForFieldName("issue");
    const outcome = issue?.firstNamedChild;
    const detail = outcome?.firstNamedChild;
    assert.ok(issue && outcome && detail);
    assert.equal(outcome.type, "invalid_syntax");
    assert.equal(detail.type, reason);
    for (const node of [issue, outcome, detail])
      assert.deepEqual([node.startIndex, node.endIndex], range);
  }
});

test("partial attribute matchers locate the missing equals immediately after the written operator", () => {
  for (const { source, operatorEnd, value, valueEnd, outcome } of [
    {
      source: "[x^v]{}",
      operatorEnd: 3,
      value: "v",
      outcome: "invalid_syntax",
    },
    {
      source: "[x |/**/v]{}",
      operatorEnd: 4,
      value: "v",
      outcome: "invalid_syntax",
    },
    {
      source: "[x^]{}",
      operatorEnd: 3,
      valueEnd: 3,
      outcome: "invalid_syntax",
    },
    {
      source: "[x^",
      operatorEnd: 3,
      valueEnd: 3,
      outcome: "incomplete_syntax",
    },
    {
      source: "[x^/**/",
      operatorEnd: 3,
      valueEnd: 7,
      outcome: "incomplete_syntax",
    },
  ]) {
    const root = createParser().parse(source).rootNode;
    const [attribute] = root.descendantsOfType("attribute_selector");
    const matcher = attribute.childForFieldName("operator");
    assert.ok(matcher);
    assert.equal(root.hasError, false);
    assert.equal(matcher.endIndex, operatorEnd);
    assert.equal(attribute.childForFieldName("value")?.text, value);
    const detail = matcher.childForFieldName("issue")?.firstNamedChild;
    assert.equal(detail?.type, outcome);
    assert.equal(
      detail.firstNamedChild?.type,
      "missing_attribute_matcher_equals",
    );
    assert.deepEqual(
      [detail.startIndex, detail.endIndex],
      [operatorEnd, operatorEnd],
    );
    const [missingValue] = attribute.descendantsOfType(
      "missing_attribute_value",
    );
    if (valueEnd === undefined) assert.equal(missingValue, undefined);
    else
      assert.deepEqual(
        [missingValue.startIndex, missingValue.endIndex],
        [valueEnd, valueEnd],
      );
  }
});

test("BOM exclusion, decode errors and preprocessed NUL retain original byte positions across CRLF", () => {
  const input = Buffer.from([
    0xef, 0xbb, 0xbf, 0xff, 0x0d, 0x0a, 0, 97, 123, 125,
  ]);
  const tree = parseBytes(input);
  for (const expected of [
    "(stylesheet [0, 3] - [1, 4]",
    "issue: (syntax_issue [0, 3] - [0, 4]",
    "(invalid_syntax [0, 3] - [0, 4]",
    "(invalid_encoding [0, 3] - [0, 4]",
    "name: (identifier [1, 0] - [1, 2]",
    "body: (block [1, 2] - [1, 4]",
  ]) {
    assert.ok(tree.includes(expected), expected);
  }
});

test("undecodable selector bytes preserve the class name, attribute name and comparison", () => {
  const input = Buffer.from([
    46, 0xff, 99, 91, 0xff, 0xfe, 105, 100, 61, 0xff, 93, 123, 125,
  ]);
  const tree = parseBytes(input);
  assert.doesNotMatch(tree, /missing_|ERROR/);
  assert.equal(tree.split("issue: (syntax_issue ").length - 1, 3);
  for (const expected of [
    "(class_selector [0, 0] - [0, 3]",
    "(invalid_encoding [0, 1] - [0, 2]",
    "name: (identifier [0, 2] - [0, 3]",
    "(attribute_selector [0, 3] - [0, 11]",
    "(invalid_encoding [0, 4] - [0, 6]",
    "name: (identifier [0, 6] - [0, 8]",
    "operator: (attribute_matcher [0, 8] - [0, 9]",
    "(invalid_encoding [0, 9] - [0, 10]",
  ])
    assert.ok(tree.includes(expected), expected);
});

test("selector recovery keeps each issue on its owner at the written range or insertion point", () => {
  for (const { source, expected } of [
    {
      source: "[x=y i s I]{}",
      expected: [
        ["attribute_selector", "extra_attribute_modifier", 7, 8],
        ["attribute_selector", "extra_attribute_modifier", 9, 10],
      ],
    },
    {
      source: "ns| {}",
      expected: [["type_selector", "missing_identifier", 3, 3]],
    },
    {
      source: ":lang(en, /**/ ,\n fr, ",
      expected: [
        ["language_range_list", "missing_language_range", 15, 15],
        ["language_range_list", "missing_language_range", 22, 22],
        ["pseudo_class_selector", "missing_function_close", 22, 22],
        ["style_rule", "missing_rule_block", 22, 22],
      ],
    },
    {
      source: ":nth-child( /**/ o\\66  /**/ ){}",
      expected: [
        ["pseudo_class_selector", "missing_pseudo_argument", 17, 17],
        ["pseudo_class_selector", "missing_selector", 28, 28],
      ],
    },
    {
      source: ":has(::before:has(x),.ok){}",
      expected: [
        ["complex_selector", "disallowed_pseudo_element", 5, 20],
        ["pseudo_class_selector", "nested_has", 14, 18],
      ],
    },
    {
      source: "a::before.x:hover{}",
      expected: [["pseudo_compound_selector", "invalid_selector_token", 9, 11]],
    },
  ]) {
    const root = createParser().parse(source).rootNode;
    assert.equal(root.hasError, false);
    assert.deepEqual(
      root
        .descendantsOfType("syntax_issue")
        .map((issue) => [
          issue.parent?.type,
          issue.firstNamedChild?.firstNamedChild?.type,
          issue.startIndex,
          issue.endIndex,
        ]),
      expected,
    );
  }
});

test("undecodable bytes preserve a qualified type name and distinguish complete and partial matchers", () => {
  const tree = parseBytes(
    Buffer.from("ns|\xffp[x^ \xff=v][y^\xffz]{}", "latin1"),
  );
  for (const expected of [
    "(invalid_encoding [0, 3] - [0, 4]",
    "name: (identifier [0, 4] - [0, 5]",
    "operator: (attribute_matcher [0, 7] - [0, 11]",
    "(unexpected_matcher_whitespace [0, 8] - [0, 9]",
    "(invalid_encoding [0, 9] - [0, 10]",
    "value: (identifier [0, 11] - [0, 12]",
    "operator: (attribute_matcher [0, 15] - [0, 16]",
    "(missing_attribute_matcher_equals [0, 16] - [0, 16]",
    "(invalid_encoding [0, 16] - [0, 17]",
    "value: (identifier [0, 17] - [0, 18]",
  ])
    assert.ok(tree.includes(expected), expected);
});

test("function openers keep the written name and parenthesis with CSS URL lookahead whitespace", () => {
  const root = createParser().parse(
    'a{x:c\\61 lc(1);y:\\75 rl(\r\n  "q");z:URL(  p)}',
  ).rootNode;
  const opens = root.descendantsOfType(["function_token", "url_start"]);
  assert.deepEqual(
    opens.map((open) => [
      open.type,
      open.text,
      open.childForFieldName("name")?.text,
      open.children
        .filter((child) => child.type === "(")
        .map((child) => [child.text, child.startIndex - open.startIndex]),
    ]),
    [
      ["function_token", "c\\61 lc(", "c\\61 lc", [["(", 7]]],
      ["function_token", "\\75 rl(\r\n ", "\\75 rl", [["(", 6]]],
      ["url_start", "URL( ", "URL", [["(", 3]]],
    ],
  );
});

test("CDO and CDC retain their full spelling in stylesheet trivia and selector issues", () => {
  const root = createParser().parse("<!--a <!-- b[x=-->]{}-->").rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(
    root
      .descendantsOfType(["<!--", "-->"])
      .map((node) => [
        node.type,
        node.text,
        node.parent?.type,
        node.startIndex,
        node.endIndex,
      ]),
    [
      ["<!--", "<!--", "stylesheet", 0, 4],
      ["<!--", "<!--", "invalid_selector_token", 6, 10],
      ["-->", "-->", "invalid_attribute_value", 15, 18],
      ["-->", "-->", "stylesheet", 21, 24],
    ],
  );
});

test("dimensions stop the number before the unit and escapes retain the consumed terminator", () => {
  const root = createParser().parse(
    "a{x:-.5e+2p\\000078\r\ny 1e+ 2E2% 3\\%}",
  ).rootNode;
  const [value] = root.descendantsOfType("declaration_value");
  assert.deepEqual(
    value.namedChildren.map((token) => [
      token.type,
      token.childForFieldName("value")?.text,
      token.childForFieldName("unit")?.text,
    ]),
    [
      ["dimension", "-.5e+2", "p\\000078\r\ny"],
      ["dimension", "1", "e"],
      ["delimiter", undefined, undefined],
      ["percentage", "2E2", undefined],
      ["dimension", "3", "\\%"],
    ],
  );
  assert.deepEqual(
    root
      .descendantsOfType("escape")
      .map((node) => [node.text, node.startIndex, node.endIndex]),
    [
      ["\\000078\r\n", 11, 20],
      ["\\%", 32, 34],
    ],
  );
});

test("only a complete custom-property name in the first var argument owns the reference field", () => {
  for (const { source, expected } of [
    {
      source: "a{x:v\\61 r(/**/ --G\\61 p /**/,var(--nested, --fallback))}",
      expected: ["--G\\61 p", "--nested"],
    },
    { source: "a{x:var(--gap", expected: ["--gap"] },
    {
      source: "a{x:var(--);y:var(--x/**/y);z:var(,--fallback);w:f(--x)}",
      expected: [],
    },
    { source: ":var(--pseudo) {x:var([--inside], --fallback)}", expected: [] },
  ]) {
    const root = createParser().parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    assert.deepEqual(
      root.descendantsOfType("function").flatMap((fn) => {
        const reference = fn.childForFieldName("reference");
        return reference ? [reference.text] : [];
      }),
      expected,
      source,
    );
  }
});
