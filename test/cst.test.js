import assert from "node:assert/strict";
import { test } from "node:test";
import { css, inline_css } from "@konomanoasa/tree-sitter-css";
import { createParser, parseBytes } from "./support/parser.js";

test("isolated UTF-16 surrogates retain their positions in CSS identifiers without encoding errors", () => {
  const source = "a{x:b\ud800c; y:\udfff}";
  const root = createParser().parse(source).rootNode;
  assert.deepEqual(root.descendantsOfType("invalid_encoding"), []);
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

test("an escaped supplementary character keeps one range when the input buffer splits its surrogates", () => {
  const source = '\\😀.a\\😀b{c:1\\😀 "\\😀d" url(\\😀) url(e f\\😀)}';
  const escapes = [
    [0, 3],
    [5, 8],
    [13, 16],
    [18, 21],
    [28, 31],
  ];
  const parser = createParser();
  for (let bufferSize = 2; bufferSize <= source.length + 1; bufferSize++) {
    const root = parser.parse(source, null, { bufferSize }).rootNode;
    assert.deepEqual(
      root
        .descendantsOfType("escape")
        .map((node) => [node.startIndex, node.endIndex]),
      escapes,
      `buffer size ${bufferSize}`,
    );
    assert.deepEqual(
      root
        .descendantsOfType(["identifier_content", "string_content"])
        .map((node) => node.text),
      ["a", "b", "c", "d", "url", "url"],
      `buffer size ${bufferSize}`,
    );
  }
});

test("decode errors inside selector and property names keep one name field and the written colon", () => {
  const tree = parseBytes(Buffer.from("a\xffb[a\xffb]{x\xffy:1}", "latin1"));
  assert.doesNotMatch(tree, /ERROR|MISSING/);
  assert.equal(tree.split("issue: (syntax_issue ").length - 1, 3);
  for (const expected of [
    "name: (identifier [0, 0] - [0, 3]",
    "(invalid_encoding [0, 1] - [0, 2]",
    "name: (identifier [0, 4] - [0, 7]",
    "(invalid_encoding [0, 5] - [0, 6]",
    "name: (identifier [0, 9] - [0, 12]",
    "(invalid_encoding [0, 10] - [0, 11]",
    "value: (declaration_value [0, 13] - [0, 14]",
  ])
    assert.ok(tree.includes(expected), expected);
});

test("a dimension unit groups bad bytes while its escape owns only its own bad byte", () => {
  const tree = parseBytes(
    Buffer.from("a{x:2em\xff\xfed\\\xff\xfe;z:f\xff(1)}", "latin1"),
  );
  assert.doesNotMatch(tree, /ERROR|MISSING/);
  assert.equal(tree.split("issue: (syntax_issue ").length - 1, 4);
  for (const expected of [
    "unit: (identifier [0, 5] - [0, 13]",
    "(invalid_encoding [0, 7] - [0, 9]",
    "(escape [0, 10] - [0, 12]\n",
    "(invalid_encoding [0, 11] - [0, 12]",
    "(invalid_encoding [0, 12] - [0, 13]",
    "(function_token [0, 16] - [0, 19]",
    "name: (identifier [0, 16] - [0, 18]",
    "(invalid_encoding [0, 17] - [0, 18]",
  ])
    assert.ok(tree.includes(expected), expected);
});

test("string and URL escapes own one undecodable byte and leave the following bad bytes together", () => {
  const tree = parseBytes(
    Buffer.from('a{x:"\\\xff\xfey";z:url(\\\xff\xfe\xfdy)}', "latin1"),
  );
  assert.doesNotMatch(tree, /ERROR|MISSING/);
  assert.equal(tree.split("issue: (syntax_issue ").length - 1, 4);
  for (const expected of [
    "(escape [0, 5] - [0, 7]\n",
    "(invalid_encoding [0, 6] - [0, 7]",
    "(invalid_encoding [0, 7] - [0, 8]",
    "(string_content [0, 8] - [0, 9]",
    "(escape [0, 17] - [0, 19]\n",
    "(invalid_encoding [0, 18] - [0, 19]",
    "(invalid_encoding [0, 19] - [0, 21]",
    "(url_content [0, 21] - [0, 22]",
  ])
    assert.ok(tree.includes(expected), expected);
});

test("decode errors preserve prefixed names and an independent missing escape at EOF", () => {
  const tree = parseBytes(
    Buffer.from("@m\xffdia #a\xff; a{x:2e\xffq\\", "latin1"),
  );
  assert.doesNotMatch(tree, /ERROR|MISSING/);
  assert.equal(tree.split("issue: (syntax_issue ").length - 1, 5);
  for (const expected of [
    "name: (at_keyword [0, 0] - [0, 6]",
    "(invalid_encoding [0, 2] - [0, 3]",
    "(hash [0, 7] - [0, 10]",
    "(invalid_encoding [0, 9] - [0, 10]",
    "unit: (identifier [0, 17] - [0, 21]",
    "(invalid_encoding [0, 18] - [0, 19]",
    "(missing_escaped_code_point [0, 21] - [0, 21]",
    "(missing_block_close [0, 21] - [0, 21]",
  ])
    assert.ok(tree.includes(expected), expected);
});

test("decode errors after URL whitespace keep escaped closing parentheses in the remnants and bad escapes separate", () => {
  const tree = parseBytes(
    Buffer.from("a{\xff x:url(c \xfe\xffd\\)\\\xff\xfe);y:1}", "latin1"),
  );
  assert.doesNotMatch(tree, /ERROR|MISSING/);
  assert.equal(tree.split("issue: (syntax_issue ").length - 1, 5);
  for (const expected of [
    "(invalid_encoding [0, 2] - [0, 3]",
    "(declaration [0, 4] - [0, 21]",
    "(unexpected_url_whitespace [0, 11] - [0, 12]",
    "(invalid_encoding [0, 12] - [0, 14]",
    "(bad_url_remnants [0, 14] - [0, 17]",
    "(escape [0, 17] - [0, 19]\n",
    "(invalid_encoding [0, 18] - [0, 19]",
    "(invalid_encoding [0, 19] - [0, 20]",
    "(declaration [0, 22] - [0, 25]",
  ])
    assert.ok(tree.includes(expected), expected);
});

test("a declaration owns the unfinished priority after its lone curly value", () => {
  const parser = createParser();
  for (const [prefix, value, written, suffix] of [
    ["a{x:{} ", "{}", "!", "important}"],
    ["a{x:{p:{}; q:0} /*c*/ ", "{p:{}; q:0}", "!im", "portant}"],
    ["a{x:{}", "{}", "!/**/IM", "PORTANT}"],
    ["a{unicode-range:{U+2} ", "{U+2}", "!\\69m", "portant}"],
    ["a{unicode-range:{} ", "{}", "!im\\7", "0ortant}"],
  ]) {
    const source = prefix + written;
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    const [decl] = root.descendantsOfType("declaration");
    assert.equal(decl.childForFieldName("value")?.text, value, source);
    assert.equal(decl.childForFieldName("priority"), null, source);
    const issue = decl.childForFieldName("issue");
    assert.ok(issue, source);
    assert.equal(issue.firstNamedChild?.type, "incomplete_syntax", source);
    assert.equal(
      issue.firstNamedChild?.firstNamedChild?.type,
      "incomplete_priority",
      source,
    );
    assert.deepEqual(
      [issue.startIndex, issue.endIndex],
      [prefix.length, source.length],
      source,
    );
    const complete = parser.parse(source + suffix).rootNode;
    assert.equal(complete.hasError, false, source);
    assert.deepEqual(complete.descendantsOfType("syntax_issue"), [], source);
    assert.equal(
      complete.descendantsOfType("important")[0].text,
      written + suffix.slice(0, -1),
      source,
    );
  }
});

test("only a completable priority after a lone curly value changes EOF recovery", () => {
  const parser = createParser();
  for (const source of [
    "a{x:{} !ix",
    "a{x:{} !im ",
    "a{x:{} !im;",
    "a{x:{} !im}",
    "a{x:{} !im/**/",
    "a{unicode-range:{} !i\\0fff",
    "a{x:q{} !im",
  ]) {
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    assert.deepEqual(root.descendantsOfType("declaration"), [], source);
    assert.deepEqual(root.descendantsOfType("incomplete_priority"), [], source);
  }
  for (const [source, value] of [
    ["a{x:red !im", "red !im"],
    ["a{unicode-range:U+1 !im", "U+1 !im"],
    ["a{--x:{} !im", "{} !im"],
  ]) {
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    const [decl] = root.descendantsOfType("declaration");
    assert.equal(decl.childForFieldName("value")?.text, value, source);
    assert.equal(decl.childForFieldName("issue"), null, source);
  }
});

test("ordinary tokens bound the source retokenized for a unicode-range declaration", () => {
  for (const { source, values, priority, stringContent } of [
    { source: "a{unicode-range:U+2url(()}", values: ["U+2url(()}"] },
    {
      source: "a{unicode-range:U+2url(()\n};x:y);z:0}",
      values: ["U+2url(()\n};x:y)", "0"],
    },
    {
      source: 'a{unicode-range:U+2url(a") /**/  /*");p:1}',
      values: ['U+2url(a")', "1"],
    },
    {
      source: 'a{unicode-range:U+2url(a"x)y") /*c*/ !important;p:1}',
      values: ['U+2url(a"x)y") /*c*/ !important', "1"],
      stringContent: ") /*c*/ !important",
    },
    {
      source: 'a{unicode-range:U+2url(a"x)y")\r\n /**/ !IMPORTANT  ;p:1}',
      values: ['U+2url(a"x)y")', "1"],
      priority: "!IMPORTANT",
      stringContent: ")",
    },
    {
      source: 'a{unicode-range:U+2url(a"x)y")  \n /**/ !important  ;p:1}',
      values: ['U+2url(a"x)y")  ', "1"],
      priority: "!important",
      stringContent: ")  ",
    },
    {
      source: 'a{unicode-range:U+2url(a"x)y") !important /*c*/;p:1}',
      values: ['U+2url(a"x)y") !important ', "1"],
      stringContent: ") !important ",
    },
    {
      source: 'a{unicode-range:U+2url(a"x)y") !important /*c*/ ;p:1}',
      values: ['U+2url(a"x)y") !important /*c*/ ', "1"],
      stringContent: ") !important /*c*/ ",
    },
    { source: 'a{unicode-range:U+2url(a"x)y") {b:c};z:w}', values: ["c", "w"] },
    {
      source: "a{unicode-range:url(\n  a) ;p:1}",
      values: ["url(\n  a)", "1"],
    },
  ]) {
    const root = createParser().parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    const declarations = root.descendantsOfType("declaration");
    assert.deepEqual(
      declarations.map((node) => node.childForFieldName("value")?.text),
      values,
      source,
    );
    assert.equal(
      declarations[0].childForFieldName("priority")?.text,
      priority,
      source,
    );
    if (stringContent !== undefined)
      assert.deepEqual(
        declarations[0]
          .descendantsOfType("string_content")
          .map((node) => node.text),
        [stringContent],
        source,
      );
  }
});

test("retokenized declaration ranges exclude trailing layout but keep whitespace inside components", () => {
  const parser = createParser();
  for (const [value, layout, tail] of [
    ["U+1url(()", " ", ""],
    ["U+1url(()", " \t/**/\r\n", ""],
    ["U+1url(()", "  /*", ""],
    ["U+1url(() /**/x", " ", ""],
    ['U+2url(a")', '/*")', ""],
    ['U+2url(a")', ' /**/ /*")', ";p:1}"],
    ['U+2url(a")f(/*")', "", ";p:1}"],
    ['U+1url(a"x)foo', " /**/ ", ""],
    ['U+1url(a"x)y")  ', "\n  ", ";p:1}"],
    ["U+1url(() \\61 ", " ", ""],
    ["U+1url(() f(  ", "", ""],
    ["U+1url(() [  ", "", ""],
    ["U+1url(() url(x  ", "", ""],
    ['U+1url(() "x  ', "", ""],
  ]) {
    const source = `a{unicode-range:${value}${layout}${tail}`;
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    const [declaration] = root.descendantsOfType("declaration");
    assert.equal(declaration.childForFieldName("value")?.text, value, source);
    assert.equal(declaration.text, `unicode-range:${value}`, source);
  }
});

test("a decode error after a number starts no unit in the ordinary tokens that bound a unicode-range value", () => {
  const tree = parseBytes(
    Buffer.from(
      "a{unicode-range:1\xffurl(a[b);unicode-range:-2e5\xffurl(a[b);unicode-range:3-4\xffurl(a[b);c:d}",
      "latin1",
    ),
  );
  assert.doesNotMatch(tree, /ERROR|MISSING/);
  for (const expected of [
    "value: (declaration_value [0, 16] - [0, 26]",
    "value: (declaration_value [0, 41] - [0, 54]",
    "value: (declaration_value [0, 69] - [0, 81]",
    "value: (declaration_value [0, 84] - [0, 85]",
  ])
    assert.ok(tree.includes(expected), expected);
});

test("a decode error before the colon keeps the values of unicode-range and custom properties", () => {
  const tree = parseBytes(
    Buffer.from("a{unicode-range \xff:u+1;--x/**/\xff:{} y}", "latin1"),
  );
  assert.doesNotMatch(tree, /ERROR|MISSING/);
  for (const expected of [
    "(invalid_encoding [0, 16] - [0, 17]",
    "(unicode_range [0, 18] - [0, 21]",
    "(invalid_encoding [0, 29] - [0, 30]",
    "value: (declaration_value [0, 31] - [0, 35]",
  ])
    assert.ok(tree.includes(expected), expected);
  assert.equal(tree.split("(invalid_syntax ").length - 1, 2);
});

test("skipped source between parentheses does not change the unicode-range value boundary", () => {
  const source = "a{unicode-range:U+2url(\nGAP()};p:1);q:2}";
  const root = createParser().parse(source, undefined, {
    includedRanges: [
      {
        startIndex: 0,
        endIndex: 23,
        startPosition: { row: 0, column: 0 },
        endPosition: { row: 0, column: 23 },
      },
      {
        startIndex: 27,
        endIndex: source.length,
        startPosition: { row: 1, column: 3 },
        endPosition: { row: 1, column: source.length - 24 },
      },
    ],
  }).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(
    root.descendantsOfType("declaration_value").map((node) => node.text),
    ["U+2url(\nGAP()};p:1)", "2"],
  );
});

test("syntax left open at a retokenized unicode-range value end is incomplete only while an EOF append can extend the value", () => {
  const parser = createParser();
  const prefix = "a{unicode-range:";
  const issuesAt = (root, index) =>
    root
      .descendantsOfType("syntax_issue")
      .filter(
        (node) =>
          node.parent.type !== "block" &&
          node.startIndex === index &&
          node.endIndex === index,
      )
      .map((node) => [
        node.firstNamedChild.type,
        node.firstNamedChild.firstNamedChild.type,
      ]);
  for (const [value, tail, open, append, left] of [
    [
      'U+2url(a"x)(")',
      "}",
      [
        ["invalid_syntax", "missing_string_close"],
        ["invalid_syntax", "missing_parenthesis"],
      ],
    ],
    [
      'U+2url(a"x)y") !important',
      ";}",
      [["invalid_syntax", "missing_string_close"]],
    ],
    ['U+2url(a")/*")', "}", [["invalid_syntax", "missing_comment_close"]]],
    ['U+2url(a")")"url(\n', "}", [["invalid_syntax", "missing_url_close"]]],
    [
      'U+2url(a")f(")',
      ";}",
      [
        ["invalid_syntax", "missing_string_close"],
        ["invalid_syntax", "missing_function_close"],
      ],
    ],
    [
      'U+2url(a")[{")',
      "}",
      [
        ["invalid_syntax", "missing_string_close"],
        ["invalid_syntax", "missing_brace"],
        ["invalid_syntax", "missing_bracket"],
      ],
    ],
    [
      'U+2url(a"x)y") !important',
      "",
      [["incomplete_syntax", "missing_string_close"]],
      '"',
      [],
    ],
    [
      'U+2url(a"x)y")',
      '/*"\n*/',
      [["incomplete_syntax", "missing_string_close"]],
      " ",
      [],
    ],
    [
      'U+2url(a"x)y")',
      '/*\\"\n*/',
      [["invalid_syntax", "missing_string_close"]],
    ],
    [
      'U+2url(a"x)(")',
      "\n",
      [["invalid_syntax", "missing_string_close"]],
      ")",
      [["invalid_syntax", "missing_string_close"]],
    ],
    [
      'U+2url(a"x)(")\n',
      "",
      [["incomplete_syntax", "missing_parenthesis"]],
      ")",
      [],
    ],
    [
      'U+2url(a")/*")\n',
      "",
      [["incomplete_syntax", "missing_comment_close"]],
      "*/",
      [],
    ],
    [
      'U+2url(a")")"url(\n',
      "",
      [["incomplete_syntax", "missing_url_close"]],
      ")",
      [],
    ],
  ]) {
    const source = prefix + value + tail;
    const end = prefix.length + value.length;
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    assert.deepEqual(issuesAt(root, end), open, source);
    if (append === undefined) continue;
    const appended = parser.parse(source + append).rootNode;
    assert.equal(appended.hasError, false, source + append);
    assert.deepEqual(issuesAt(appended, end), left, source + append);
  }
});

test("a newline in the original unicode-range value makes the preceding backslash an invalid escape", () => {
  for (const source of [
    "a{unicode-range:\\\n",
    "a{unicode-range:\\\r\n;p:1}",
  ]) {
    const root = createParser().parse(source).rootNode;
    assert.equal(root.hasError, false);
    const [value] = root.descendantsOfType("declaration_value");
    assert.equal(value.text, "\\");
    const issue = value.childForFieldName("issue");
    assert.equal(issue?.text, "\\");
    assert.equal(issue?.firstNamedChild?.type, "invalid_syntax");
    assert.equal(
      issue?.firstNamedChild?.firstNamedChild?.type,
      "invalid_escape",
    );
  }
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

test("a selector list that ends with an unexpected combinator excludes the following layout", () => {
  for (const [source, type, text] of [
    ["> {}", "selector_list", ">"],
    ["a, +/**/ {}", "selector_list", "a, +"],
    [":is(~ ){}", "forgiving_selector_list", "~"],
  ]) {
    const root = createParser().parse(source).rootNode;
    const list = root.descendantsOfType(type).at(-1);
    assert.equal(root.hasError, false, source);
    assert.equal(list?.text, text, source);
    assert.equal(
      list?.lastNamedChild?.firstNamedChild?.firstNamedChild?.type,
      "unexpected_combinator",
      source,
    );
  }
});

test("a block-required at-rule owns its zero-width issue at the terminator", () => {
  for (const { source, name, outcome, at } of [
    {
      source: "@media x; a{}",
      name: "@media",
      outcome: "invalid_syntax",
      at: 8,
    },
    {
      source: "@CoNtAiNeR (a;b)",
      name: "@CoNtAiNeR",
      outcome: "incomplete_syntax",
      at: 16,
    },
    {
      source: "a{@supports (a:b) }",
      name: "@supports",
      outcome: "invalid_syntax",
      at: 18,
    },
    {
      source: "@media {@\\73 cope/**/;}",
      name: "@\\73 cope",
      outcome: "invalid_syntax",
      at: 21,
    },
  ]) {
    const root = createParser().parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    const issues = root.descendantsOfType("syntax_issue");
    assert.equal(issues.length, 1, source);
    const [issue] = issues;
    const owner = issue.parent;
    assert.equal(owner?.type, "at_rule");
    assert.equal(owner.childForFieldName("name")?.text, name);
    assert.equal(owner.childForFieldName("issue")?.id, issue.id);
    assert.equal(issue.firstNamedChild?.type, outcome);
    assert.equal(
      issue.firstNamedChild.firstNamedChild?.type,
      "missing_rule_block",
    );
    assert.deepEqual([issue.startIndex, issue.endIndex], [at, at]);
    assert.equal(owner.endIndex, at + (source[at] === ";" ? 1 : 0));
  }
});

function issueRanges(node) {
  return node
    .descendantsOfType("syntax_issue")
    .map((issue) => [
      issue.parent?.type,
      issue.firstNamedChild?.firstNamedChild?.type,
      issue.startIndex,
      issue.endIndex,
    ]);
}

test("scope bounds keep their fields, delimiters and issue ranges around invalid components", () => {
  const parser = createParser();
  for (const { source, start, end, issues } of [
    { source: "@scope to (.b){}", start: undefined, end: "(.b)", issues: [] },
    { source: "@scope (a,b){}", start: "(a,b)", end: undefined, issues: [] },
    {
      source: "@scope (a) T\\6f  (.b){}",
      start: "(a)",
      end: "(.b)",
      issues: [],
    },
    {
      source: "@scope x (a) to (.b){}",
      start: "(a)",
      end: "(.b)",
      issues: [["at_rule_prelude", "invalid_prelude_component", 7, 8]],
    },
    {
      source: "@scope (a) (b){}",
      start: "(a)",
      end: undefined,
      issues: [["at_rule_prelude", "invalid_prelude_component", 11, 14]],
    },
    {
      source: "a{@scope to}",
      start: undefined,
      end: undefined,
      issues: [
        ["at_rule_prelude", "missing_prelude_component", 11, 11],
        ["at_rule", "missing_rule_block", 11, 11],
      ],
    },
    {
      source: "@scope (",
      start: "(",
      end: undefined,
      issues: [
        ["selector_list", "missing_selector", 8, 8],
        ["simple_block", "missing_parenthesis", 8, 8],
        ["at_rule", "missing_rule_block", 8, 8],
      ],
    },
  ]) {
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    const [prelude] = root.descendantsOfType("at_rule_prelude");
    assert.equal(prelude.childForFieldName("start")?.text, start, source);
    assert.equal(prelude.childForFieldName("end")?.text, end, source);
    assert.deepEqual(issueRanges(root), issues, source);
  }
});

test("nested has selectors retain each function name and relative selector list", () => {
  const parser = createParser();
  for (const [source, outer, inner] of [
    ["a:has(b:has(c)){}", "b:has(c)", "c"],
    [":has(::before:has(x),.ok){}", "::before:has(x),.ok", "x"],
    [":has(:has(> p)){}", ":has(> p)", "> p"],
  ]) {
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    assert.deepEqual(issueRanges(root), [], source);
    assert.deepEqual(
      root.descendantsOfType("pseudo_class_selector").map((node) => {
        const name = node.childForFieldName("name");
        const argument = node.childForFieldName("argument");
        return [name?.type, name?.text, argument?.type, argument?.text];
      }),
      [
        ["function_token", "has(", "relative_selector_list", outer],
        ["function_token", "has(", "relative_selector_list", inner],
      ],
      source,
    );
  }
});

test("the innermost selector list determines whether a pseudo-element has an issue", () => {
  const parser = createParser();
  for (const { source, start } of [
    { source: ":has(:is(::before)){}", start: 9 },
    { source: ":has(:where(::before)){}", start: 12 },
    { source: ":has(:not(::before)){}", start: 10 },
    { source: ":has(:nth-child(2n of ::before)){}", start: 22 },
    { source: ":has(:nth-last-child(n of ::before)){}", start: 26 },
    { source: ":is(:has(::before)){}", start: null },
    { source: ":not(:has(> ::before)){}", start: null },
    { source: ":has(a:first-line){}", start: null },
  ]) {
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    const [element] = root.descendantsOfType("pseudo_element_selector");
    assert.equal(element?.parent?.type, "pseudo_compound_selector", source);
    assert.deepEqual(
      issueRanges(root),
      start === null
        ? []
        : [["complex_selector", "disallowed_pseudo_element", start, start + 8]],
      source,
    );
  }
});

test("complete selector operators occupy one leaf and intervening comments remain separate", () => {
  const parser = createParser();
  for (const { source, kind, parts } of [
    { source: "a||b{}", kind: "combinator", parts: ["||"] },
    {
      source: "a/|href/b{}",
      kind: "combinator",
      parts: ["/", "|", "href", "/"],
    },
    {
      source: ":has(/f\\6fr/ b){}",
      kind: "combinator",
      parts: ["/", "f\\6fr", "/"],
    },
    { source: "a|/**/|b{}", kind: "combinator", parts: ["|", "/**/", "|"] },
    { source: "[a^=x]{}", kind: "attribute_matcher", parts: ["^="] },
    {
      source: "[a^/**/=x]{}",
      kind: "attribute_matcher",
      parts: ["^", "/**/", "="],
    },
    {
      source: "a::before{}",
      kind: "pseudo_element_selector",
      parts: ["::", "before"],
    },
    {
      source: "a:/**/:part(x){}",
      kind: "pseudo_element_selector",
      parts: [":", "/**/", ":", "part(", "x", ")"],
    },
  ]) {
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    assert.deepEqual(issueRanges(root), [], source);
    const [operator] = root.descendantsOfType(kind);
    assert.deepEqual(
      operator.children.map((node) => node.text),
      parts,
      source,
    );
  }
});

test("a missing local attribute name preserves the namespace, complete matcher and value", () => {
  const parser = createParser();
  for (const [prefix, gap, operator, value] of [
    ["a|", "", "|=", "x"],
    ["a|", "", "*=", "x"],
    ["*|", "", "~=", "x"],
    ["*|", "", "^=", "v"],
    ["|", "", "$=", '"v"'],
    ["a|", "/**/", "~=", "v"],
  ]) {
    const source = `[${prefix}${gap}${operator}${value}]{}`;
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    const [attribute] = root.descendantsOfType("attribute_selector");
    assert.equal(attribute.firstNamedChild?.text, prefix, source);
    assert.equal(attribute.firstNamedChild?.type, "namespace_prefix", source);
    assert.equal(attribute.childForFieldName("name"), null, source);
    assert.deepEqual(
      attribute
        .childForFieldName("operator")
        ?.children.map((node) => node.text),
      [operator],
      source,
    );
    assert.equal(attribute.childForFieldName("value")?.text, value, source);
    const index = 1 + prefix.length;
    assert.deepEqual(
      issueRanges(root),
      [["attribute_selector", "missing_identifier", index, index]],
      source,
    );
  }
});

test("a leading bar keeps the string value when a partial matcher needs fewer repairs than a namespace", () => {
  const parser = createParser();
  for (const gap of ["", "/**/", " "]) {
    const source = `[|${gap}"x"?a]{}`;
    const root = parser.parse(source).rootNode;
    const [attribute] = root.descendantsOfType("attribute_selector");
    assert.equal(root.hasError, false, source);
    assert.equal(
      attribute.descendantsOfType("namespace_prefix").length,
      0,
      source,
    );
    assert.equal(attribute.childForFieldName("name"), null, source);
    assert.equal(attribute.childForFieldName("operator")?.text, "|", source);
    assert.equal(attribute.childForFieldName("value")?.text, '"x"', source);
    assert.deepEqual(
      issueRanges(root),
      [
        ["attribute_selector", "missing_identifier", 1, 1],
        ["attribute_matcher", "missing_attribute_matcher_equals", 2, 2],
        [
          "attribute_selector",
          "invalid_attribute_modifier",
          5 + gap.length,
          7 + gap.length,
        ],
      ],
      source,
    );
  }
});

test("a wildcard namespace wins a tie between partial matchers and keeps all three missing positions", () => {
  const parser = createParser();
  for (const symbol of ["~", "^", "$"])
    for (const gap of ["", "/**/"])
      for (const tail of ["]{}", " ]{}", "/**/]{}", ""]) {
        const source = `[*|${gap}${symbol}${tail}`;
        const root = parser.parse(source).rootNode;
        const [attribute] = root.descendantsOfType("attribute_selector");
        assert.equal(root.hasError, false, source);
        assert.equal(
          attribute.firstNamedChild?.type,
          "namespace_prefix",
          source,
        );
        assert.equal(attribute.firstNamedChild?.text, "*|", source);
        assert.equal(attribute.childForFieldName("name"), null, source);
        assert.equal(
          attribute.childForFieldName("operator")?.text,
          symbol,
          source,
        );
        assert.equal(attribute.childForFieldName("value"), null, source);
        const matcherEnd = 4 + gap.length;
        const end = tail ? source.indexOf("]") : source.length;
        assert.deepEqual(
          issueRanges(attribute),
          [
            ["attribute_selector", "missing_identifier", 3, 3],
            [
              "attribute_matcher",
              "missing_attribute_matcher_equals",
              matcherEnd,
              matcherEnd,
            ],
            ["attribute_selector", "missing_attribute_value", end, end],
            ...(tail
              ? []
              : [["attribute_selector", "missing_bracket", end, end]]),
          ],
          source,
        );
      }
});

test("a partial matcher after a qualified attribute name keeps the namespace prefix with or without layout, a closing bracket or a value", () => {
  for (const prefix of ["a|", "*|", "|"])
    for (const symbol of ["|", "~", "*"])
      for (const tail of ["]{}", " ]{}", "/**/]{}", "c]{}", ""]) {
        const source = `[${prefix}b${symbol}${tail}`;
        const root = createParser().parse(source).rootNode;
        const [attribute] = root.descendantsOfType("attribute_selector");
        const operator = attribute.childForFieldName("operator");
        assert.equal(root.hasError, false, source);
        assert.equal(attribute.firstNamedChild?.text, prefix, source);
        assert.equal(attribute.childForFieldName("name")?.text, "b", source);
        assert.equal(operator?.text, symbol, source);
        assert.equal(
          operator.childForFieldName("issue")?.startIndex,
          2 + prefix.length + symbol.length,
          source,
        );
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

test("undecodable bytes in pseudo-class arguments preserve the direction, language ranges, formula and of-list", () => {
  const tree = parseBytes(
    Buffer.from(
      [
        ":dir(\xffltr){}",
        ":dir(\xff){}",
        ':lang(\xffen,\xff,"fr"\xff){}',
        ":nth-child(\xff2n \xff + \xff 1 of .a){}",
        ":nth-last-child(\xff of .b){}",
      ].join("\n"),
      "latin1",
    ),
  );
  assert.doesNotMatch(tree, /ERROR|MISSING|invalid_pseudo_argument|missing_/);
  assert.equal(tree.split("issue: (syntax_issue ").length - 1, 9);
  for (const expected of [
    "(invalid_encoding [0, 5] - [0, 6]",
    "argument: (identifier [0, 6] - [0, 9]",
    "(invalid_encoding [1, 5] - [1, 6]",
    "argument: (language_range_list [2, 6] - [2, 17]",
    "(invalid_encoding [2, 6] - [2, 7]",
    "(identifier [2, 7] - [2, 9]",
    "(invalid_encoding [2, 10] - [2, 11]",
    "(string [2, 12] - [2, 16]",
    "(invalid_encoding [2, 16] - [2, 17]",
    "(invalid_encoding [3, 11] - [3, 12]",
    "argument: (an_plus_b [3, 12] - [3, 22]",
    "(invalid_encoding [3, 15] - [3, 16]",
    "(invalid_encoding [3, 19] - [3, 20]",
    "of: (selector_list [3, 26] - [3, 28]",
    "(invalid_encoding [4, 16] - [4, 17]",
    "of: (selector_list [4, 21] - [4, 23]",
  ])
    assert.ok(tree.includes(expected), expected);
});

test("independent pseudo-class argument errors exclude surrounding undecodable bytes", () => {
  const tree = parseBytes(
    Buffer.from(
      [
        ":dir(\xff \xffltr rtl){}",
        ":lang(\xffen,,\xff \xff 1 a,fr){}",
        ":nth-child(\xff2n \xff 1 of ){}",
        ":nth-child(+/**/\xff",
      ].join("\n"),
      "latin1",
    ),
  );
  assert.doesNotMatch(tree, /ERROR|MISSING/);
  assert.equal(tree.split("(invalid_syntax ").length - 1, 13);
  for (const expected of [
    "(invalid_encoding [0, 5] - [0, 6]",
    "(invalid_encoding [0, 7] - [0, 8]",
    "(invalid_pseudo_argument [0, 8] - [0, 15]",
    "(missing_language_range [1, 10] - [1, 10]",
    "(invalid_encoding [1, 11] - [1, 12]",
    "(invalid_encoding [1, 13] - [1, 14]",
    "(invalid_pseudo_argument [1, 15] - [1, 18]",
    "(invalid_pseudo_argument [2, 12] - [2, 18]",
    "(invalid_encoding [2, 15] - [2, 16]",
    "(missing_selector [2, 22] - [2, 22]",
    "(incomplete_syntax [3, 11] - [3, 12]",
    "(invalid_pseudo_argument [3, 11] - [3, 12]",
    "(invalid_encoding [3, 16] - [3, 17]",
  ])
    assert.ok(tree.includes(expected), expected);
});

test("selector recovery keeps each issue on its owner at the written range or insertion point", () => {
  for (const { source, expected } of [
    {
      source: '[a|"x"~=??]{}',
      expected: [
        ["attribute_selector", "invalid_attribute_name", 3, 6],
        ["attribute_selector", "invalid_attribute_value", 8, 9],
        ["attribute_selector", "invalid_attribute_modifier", 9, 10],
      ],
    },
    {
      source: '[a|"x" i s]{}',
      expected: [
        ["attribute_selector", "invalid_attribute_name", 3, 6],
        ["attribute_selector", "missing_attribute_matcher", 7, 7],
      ],
    },
    {
      source: '[a|"x" -',
      expected: [
        ["attribute_matcher", "missing_attribute_matcher_equals", 3, 3],
        ["attribute_selector", "invalid_attribute_modifier", 7, 8],
        ["attribute_selector", "missing_bracket", 8, 8],
        ["style_rule", "missing_rule_block", 8, 8],
      ],
    },
    {
      source: "[a=b 1? 2?/**/3?]{}",
      expected: [
        ["attribute_selector", "invalid_attribute_modifier", 5, 7],
        ["attribute_selector", "invalid_attribute_modifier", 8, 10],
        ["attribute_selector", "invalid_attribute_modifier", 14, 16],
      ],
    },
    {
      source: "[a=b 1?;??(x)?]{}",
      expected: [
        ["attribute_selector", "invalid_attribute_modifier", 5, 7],
        ["attribute_selector", "invalid_attribute_modifier", 7, 8],
        ["attribute_selector", "invalid_attribute_modifier", 8, 10],
        ["attribute_selector", "invalid_attribute_modifier", 10, 13],
        ["attribute_selector", "invalid_attribute_modifier", 13, 14],
      ],
    },
    {
      source: "[x=y i s I]{}",
      expected: [
        ["attribute_selector", "extra_attribute_modifier", 7, 8],
        ["attribute_selector", "extra_attribute_modifier", 9, 10],
      ],
    },
    {
      source: "a v|b+6#<1{}",
      expected: [["complex_selector", "invalid_selector_token", 5, 10]],
    },
    {
      source: "a>1 {}",
      expected: [["complex_selector", "invalid_selector_token", 2, 3]],
    },
    {
      source: "a >> )/**/, b{}",
      expected: [
        ["complex_selector", "unexpected_combinator", 3, 4],
        ["complex_selector", "unexpected_closing_delimiter", 5, 6],
      ],
    },
    {
      source: "a{> 1 /**/ > b + {}}",
      expected: [
        ["complex_selector", "invalid_selector_token", 4, 5],
        ["complex_selector", "missing_selector", 17, 17],
      ],
    },
    {
      source: ":has(~ 1 , + ; b){}",
      expected: [
        ["complex_selector", "invalid_selector_token", 7, 8],
        ["complex_selector", "invalid_selector_token", 13, 14],
      ],
    },
    {
      source: "ns| {}",
      expected: [["type_selector", "missing_identifier", 3, 3]],
    },
    {
      source: "a|/**/ |b{}",
      expected: [["type_selector", "missing_identifier", 2, 2]],
    },
    {
      source: "[ns| /**/ ]{}",
      expected: [["attribute_selector", "missing_identifier", 4, 4]],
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
      source: ":has(:has(> )){}",
      expected: [["relative_selector", "missing_selector", 12, 12]],
    },
    {
      source: ":has(> a::before.x:hover){}",
      expected: [
        ["pseudo_compound_selector", "invalid_selector_token", 16, 18],
      ],
    },
    {
      source: ":has(b::c.d:first-line",
      expected: [
        ["pseudo_compound_selector", "invalid_selector_token", 9, 11],
        ["pseudo_class_selector", "missing_function_close", 22, 22],
        ["style_rule", "missing_rule_block", 22, 22],
      ],
    },
    {
      source: "a::before.x:hover{}",
      expected: [["pseudo_compound_selector", "invalid_selector_token", 9, 11]],
    },
    {
      source: ".a?x{}",
      expected: [["complex_selector", "invalid_selector_token", 2, 3]],
    },
    {
      source: "a?|",
      expected: [
        ["complex_selector", "invalid_selector_token", 1, 2],
        ["type_selector", "missing_identifier", 3, 3],
        ["style_rule", "missing_rule_block", 3, 3],
      ],
    },
    {
      source: 'a{?1<"x"@y .b{}}',
      expected: [["qualified_rule_prelude", "invalid_selector_token", 2, 10]],
    },
    {
      source: "a{?%-",
      expected: [
        ["qualified_rule_prelude", "invalid_selector_token", 2, 4],
        ["qualified_rule", "missing_rule_block", 5, 5],
        ["block", "missing_block_close", 5, 5],
      ],
    },
  ]) {
    const root = createParser().parse(source).rootNode;
    assert.equal(root.hasError, false);
    assert.deepEqual(issueRanges(root), expected, source);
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

test("white space after an undecodable local name separates type selectors and is namespace white space in attribute selectors", () => {
  const tree = parseBytes(Buffer.from("a|\xff b[c|\xff d]{}", "latin1"));
  assert.doesNotMatch(tree, /MISSING|ERROR/);
  for (const expected of [
    "(type_selector [0, 0] - [0, 3]",
    "(invalid_encoding [0, 2] - [0, 3]",
    "(descendant_combinator [0, 3] - [0, 4]",
    "name: (identifier [0, 4] - [0, 5]",
    "(invalid_encoding [0, 8] - [0, 9]",
    "(unexpected_namespace_whitespace [0, 9] - [0, 10]",
    "name: (identifier [0, 10] - [0, 11]",
  ])
    assert.ok(tree.includes(expected), expected);
  assert.equal(tree.split("(unexpected_namespace_whitespace").length, 2);
});

test("undecodable bytes in the place of a selector, a hash, a keyword or a property name are the only issues", () => {
  const source = [
    "\xff{}",
    "\xff , b{}",
    "\xff\xff /**/ > c{}",
    ":not(\xff + d) > \xff ~ e{}",
    "#\xff f{}",
    "@\xff g;",
    "h{\xff:i;\xff {}\xff,&{}\xff}",
    "@media j{\xff --k:l{}}",
    "@x{\xff:m;\xff;}",
    "\xff --n:o{}",
    "\xff",
  ].join("\n");
  const tree = parseBytes(Buffer.from(source, "latin1"));
  assert.doesNotMatch(tree, /MISSING|ERROR|incomplete_syntax/);
  const issues = tree.split("(syntax_issue ").length - 1;
  assert.equal(issues, 16);
  assert.equal(tree.split("(invalid_encoding ").length - 1, issues);
  for (const expected of [
    "selector: (selector_list [0, 0] - [0, 1]",
    "selector: (selector_list [1, 0] - [1, 5]",
    "(complex_selector [2, 0] - [2, 11]",
    "(complex_selector [3, 5] - [3, 10]",
    "(complex_selector [3, 0] - [3, 19]",
    "name: (hash [4, 0] - [4, 2]",
    "name: (at_keyword [5, 0] - [5, 2]",
    "(declaration [6, 2] - [6, 5]",
    "selector: (relative_selector_list [6, 6] - [6, 7]",
    "selector: (relative_selector_list [6, 10] - [6, 13]",
    "selector: (selector_list [7, 9] - [7, 16]",
    "(declaration [8, 3] - [8, 6]",
    "selector: (selector_list [9, 0] - [9, 7]",
  ])
    assert.ok(tree.includes(expected), expected);
});

test("a comment after an undecodable name belongs to the selector only when more of the name follows", () => {
  const tree = parseBytes(
    Buffer.from(".\xff/**/,:\xff/**/\xff/**/,::\xff/**/b{}", "latin1"),
  );
  assert.doesNotMatch(tree, /MISSING|ERROR/);
  for (const expected of [
    "(class_selector [0, 0] - [0, 2]",
    "(pseudo_class_selector [0, 7] - [0, 14]",
    "(pseudo_element_selector [0, 19] - [0, 27]",
    "name: (identifier [0, 26] - [0, 27]",
  ])
    assert.ok(tree.includes(expected), expected);
});

test("a name or a matcher begun after an undecodable name is unfinished at EOF", () => {
  for (const [source, expected] of [
    [".\xff-", "(missing_identifier [0, 2] - [0, 3]"],
    ["[|\xff|", "(missing_attribute_matcher_equals [0, 4] - [0, 4]"],
    ["[\xff* ", "(missing_attribute_matcher_equals [0, 3] - [0, 3]"],
  ]) {
    const tree = parseBytes(Buffer.from(source, "latin1"));
    assert.doesNotMatch(tree, /MISSING|ERROR/);
    assert.equal(tree.split("(invalid_syntax ").length - 1, 1, source);
    assert.ok(tree.includes(expected), expected);
  }
});

test("undecodable selector names keep legacy and comment-separated parts and end before a colon or vertical bar", () => {
  const tree = parseBytes(
    Buffer.from("a:\xffbefore:\xff:b.\xff/**/\xffc ns|\xff|q{}", "latin1"),
  );
  assert.doesNotMatch(tree, /MISSING|ERROR/);
  for (const expected of [
    "(pseudo_class_selector [0, 1] - [0, 9]",
    "(invalid_encoding [0, 2] - [0, 3]",
    "name: (identifier [0, 3] - [0, 9]",
    "(pseudo_class_selector [0, 9] - [0, 11]",
    "(invalid_encoding [0, 10] - [0, 11]",
    "(pseudo_class_selector [0, 11] - [0, 13]",
    "(class_selector [0, 13] - [0, 21]",
    "(invalid_encoding [0, 14] - [0, 15]",
    "(comment [0, 15] - [0, 19]",
    "(invalid_encoding [0, 19] - [0, 20]",
    "name: (identifier [0, 20] - [0, 21]",
    "(type_selector [0, 22] - [0, 26]",
    "(invalid_encoding [0, 25] - [0, 26]",
    "(invalid_selector_token [0, 26] - [0, 28]",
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
  const escapes = root.descendantsOfType("escape");
  assert.deepEqual(
    escapes.map((node) => [node.text, node.startIndex, node.endIndex]),
    [
      ["\\000078\r\n", 11, 20],
      ["\\%", 32, 34],
    ],
  );
  assert.deepEqual(
    escapes[0].children.map((child, i) => [
      escapes[0].fieldNameForChild(i),
      child.text,
      child.startIndex,
      child.endIndex,
    ]),
    [
      [undefined, "\\", 11, 12],
      ["digits", "000078", 12, 18],
      ["terminator", "\r\n", 18, 20],
    ],
  );
  assert.equal(escapes[1].childCount, 0);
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

test("unfinished CSS spellings retain the written range until an EOF append completes them", () => {
  const parser = createParser();
  for (const [prefix, fragment, suffix, reason] of [
    ["", "@-", "x;", "invalid_selector_token"],
    ["a{}", "<!-", "-", "invalid_selector_token"],
    ["a ", "#", "x{}", "invalid_selector_token"],
    ["", "#-", "x{}", "invalid_id_hash"],
    ["#a", "|", "|b{}", "invalid_selector_token"],
    ["[", "*", "|x]{}", "invalid_attribute_name"],
    ["[a=", "-", "x]{}", "invalid_attribute_value"],
    ["[a=v ", "\\6", "9]{}", "invalid_attribute_modifier"],
    [":lang(", "-", "en){}", "invalid_pseudo_argument"],
    [":nth-child(", "2n+", "1){}", "invalid_pseudo_argument"],
    [":nth-last-child(", "n-", " 3){}", "invalid_pseudo_argument"],
    [":nth-of-type(", "\\6", "5ven){}", "invalid_pseudo_argument"],
    [":nth-child(", "\\2d ", "n){}", "invalid_pseudo_argument"],
    [":nth-child(", "2\\", "6e){}", "invalid_pseudo_argument"],
    [":nth-child(2n ", "o", "f a){}", "invalid_pseudo_argument"],
    [":nth-child(", "2n/", "* */+1){}", "invalid_pseudo_argument"],
    [":is(", ":before", "x){}", "disallowed_pseudo_element"],
    [":not(a", ":first-line", "x){}", "disallowed_pseudo_element"],
  ]) {
    const source = prefix + fragment;
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    assert.equal(root.descendantsOfType("invalid_syntax").length, 0, source);
    const [detail] = root.descendantsOfType(reason);
    assert.equal(detail?.parent?.type, "incomplete_syntax", source);
    assert.deepEqual(
      [detail.startIndex, detail.endIndex],
      [prefix.length, source.length],
      source,
    );
    const complete = parser.parse(source + suffix).rootNode;
    assert.equal(complete.hasError, false, source + suffix);
    assert.deepEqual(
      complete.descendantsOfType("syntax_issue"),
      [],
      source + suffix,
    );
  }
});

test("a quote can complete a pseudo function while its url opening is followed only by whitespace at EOF", () => {
  const parser = createParser();
  for (const [prefix, url, owner, outcome, comments = ""] of [
    [":", "url(", "pseudo_class_selector", "incomplete_syntax"],
    ["::", "U\\72L( \t\r\n\f", "pseudo_element_selector", "incomplete_syntax"],
    ["::", "url(", "pseudo_element_selector", "incomplete_syntax", "/*x*//**/"],
    [":", "url(x", "pseudo_class_selector", "invalid_syntax"],
    [":", "url(x ", "pseudo_class_selector", "invalid_syntax"],
    ["::", "url(/**/", "pseudo_element_selector", "invalid_syntax"],
    [".", "url(", "class_selector", "invalid_syntax"],
  ]) {
    const source = prefix + comments + url;
    const start = prefix.length;
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    assert.deepEqual(
      root
        .descendantsOfType("syntax_issue")
        .map((node) => [
          node.parent?.type,
          node.firstNamedChild?.firstNamedChild?.type,
          node.firstNamedChild?.type,
          node.startIndex,
          node.endIndex,
        ]),
      [
        [owner, "missing_identifier", outcome, start, start],
        [
          "complex_selector",
          "invalid_selector_token",
          outcome,
          start + comments.length,
          source.length,
        ],
        [
          "url",
          "missing_url_close",
          "incomplete_syntax",
          source.length,
          source.length,
        ],
        [
          "style_rule",
          "missing_rule_block",
          "incomplete_syntax",
          source.length,
          source.length,
        ],
      ],
      source,
    );
    if (outcome === "incomplete_syntax") {
      const complete = parser.parse(`${source}"x"){}`).rootNode;
      assert.equal(complete.hasError, false, source);
      assert.deepEqual(complete.descendantsOfType("syntax_issue"), [], source);
    }
  }
});

test("a missing selector name is anchored before comments while a written name follows them", () => {
  const parser = createParser();
  for (const [marker, owner] of [
    [".", "class_selector"],
    [":", "pseudo_class_selector"],
    ["::", "pseudo_element_selector"],
  ]) {
    for (const [tail, outcome] of [
      ["{}", "invalid_syntax"],
      [" x{}", "invalid_syntax"],
      ["", "incomplete_syntax"],
      ["/*", "incomplete_syntax"],
      ["name{}", ""],
    ]) {
      const source = `${marker}/**//*x*/${tail}`;
      const root = parser.parse(source).rootNode;
      assert.equal(root.hasError, false, source);
      const [selector] = root.descendantsOfType(owner);
      const name = selector.childForFieldName("name");
      const issues = root.descendantsOfType("missing_identifier");
      assert.deepEqual(
        issues.map((node) => [
          node.parent?.type,
          node.startIndex,
          node.endIndex,
        ]),
        outcome ? [[outcome, marker.length, marker.length]] : [],
        source,
      );
      if (outcome)
        assert.equal(
          selector.childForFieldName("issue")?.startIndex,
          marker.length,
          source,
        );
      else assert.equal(name?.text, "name", source);
      assert.deepEqual(
        root.descendantsOfType("comment").map((node) => node.text),
        tail === "/*" ? ["/**/", "/*x*/", "/*"] : ["/**/", "/*x*/"],
        source,
      );
    }
  }
});

test("comments or a final slash that can still open one leave the issue before them incomplete", () => {
  const parser = createParser();
  for (const { source, reason, range, outcome, completion } of [
    {
      source: "./",
      reason: "missing_identifier",
      range: [1, 1],
      outcome: "incomplete_syntax",
      completion: "**/a{}",
    },
    {
      source: "a{b/",
      reason: "missing_colon",
      range: [3, 3],
      outcome: "incomplete_syntax",
      completion: "**/:c}",
    },
    {
      source: "a|/",
      reason: "missing_identifier",
      range: [2, 2],
      outcome: "incomplete_syntax",
      completion: "**/b{}",
    },
    {
      source: "[ns|/**/",
      reason: "missing_identifier",
      range: [4, 4],
      outcome: "incomplete_syntax",
      completion: "x]{}",
    },
    {
      source: "[ns|/",
      reason: "missing_identifier",
      range: [4, 4],
      outcome: "incomplete_syntax",
      completion: "**/x]{}",
    },
    {
      source: "[x^/",
      reason: "missing_attribute_matcher_equals",
      range: [3, 3],
      outcome: "incomplete_syntax",
      completion: "**/=v]{}",
    },
    {
      source: "#a|/",
      reason: "invalid_selector_token",
      range: [2, 3],
      outcome: "incomplete_syntax",
      completion: "**/|b{}",
    },
    {
      source: "[*/**/",
      reason: "invalid_attribute_name",
      range: [1, 2],
      outcome: "incomplete_syntax",
      completion: "|x]{}",
    },
    {
      source: "[*/",
      reason: "invalid_attribute_name",
      range: [1, 2],
      outcome: "incomplete_syntax",
      completion: "**/|x]{}",
    },
    {
      source: "[* ",
      reason: "invalid_attribute_name",
      range: [1, 2],
      outcome: "invalid_syntax",
    },
    {
      source: "./x",
      reason: "missing_identifier",
      range: [1, 1],
      outcome: "invalid_syntax",
    },
    {
      source: "#a|/x",
      reason: "invalid_selector_token",
      range: [2, 3],
      outcome: "invalid_syntax",
    },
  ]) {
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    const [detail] = root.descendantsOfType(reason);
    assert.deepEqual(
      [detail?.parent?.type, detail?.startIndex, detail?.endIndex],
      [outcome, ...range],
      source,
    );
    if (completion === undefined) continue;
    assert.deepEqual(
      parser
        .parse(source + completion)
        .rootNode.descendantsOfType("syntax_issue"),
      [],
      source + completion,
    );
  }
});

test("a legacy pseudo-element name at EOF stays incomplete behind another disallowed pseudo-element", () => {
  const parser = createParser();
  for (const { source, first, last } of [
    { source: ":is(::a:before", first: [4, 7], last: [7, 14] },
    { source: ":not(b::c.d:first-line", first: [6, 11], last: [11, 22] },
  ]) {
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    assert.deepEqual(
      root
        .descendantsOfType("disallowed_pseudo_element")
        .map((node) => [node.parent?.type, node.startIndex, node.endIndex]),
      [
        ["invalid_syntax", ...first],
        ["incomplete_syntax", ...last],
      ],
      source,
    );
  }
});

test("a closed argument, an incompatible prefix or a dash that extends an invalid token keeps its invalid outcome at EOF", () => {
  const parser = createParser();
  for (const [source, ...texts] of [
    ["a @", "@"],
    ["a @-", "@-"],
    ["a 1-", "1-"],
    ["a{1-", "1-"],
    ["[1-", "1", "", "-"],
    ["[a|@-", "@", "", "-"],
    ["a, <!", "<!"],
    ["a::before#", "#"],
    ["#a| ", "|"],
    ["#1", "#1"],
    ["[x|*", "*"],
    ["[a=v z\\6", "z\\6"],
    ["[a=v 1?\\6", "1?"],
    [":nth-child(2n+)", "2n+"],
    [":nth-child(2n++", "2n++"],
    [":nth-child(+ ", "+"],
    [":nth-child(od ", "od"],
    [":nth-child(\\2d  ", "\\2d "],
    [":nth-child(+-\\", "+-\\"],
    [":nth-child(+-1\\", "+-1\\"],
    [":nth-of-type(2n o", "2n o"],
    [":is(:before ", ":before"],
    [":is(::before", "::before"],
  ]) {
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    assert.deepEqual(
      root.descendantsOfType("invalid_syntax").map((node) => node.text),
      texts,
      source,
    );
  }
});

test("fields with a trailing escape describe one syntax node and expose its diagnostic separately", () => {
  const parser = createParser();
  for (const [ownerType, field, source, expectedText] of [
    ["at_rule", "name", "@rule\\", "@rule\\"],
    ["attribute_selector", "name", "[attr\\", "attr\\"],
    ["attribute_selector", "value", "[a=value\\", "value\\"],
    ["class_selector", "name", ".class\\", "class\\"],
    ["declaration", "name", "a{prop\\", "prop\\"],
    ["function", "reference", "a{x:var(--gap\\", "--gap\\"],
    ["function", "reference", "a{unicode-range:var(--gap\\", "--gap\\"],
    ["pseudo_class_selector", "argument", ":dir(ltr\\", "ltr\\"],
    ["pseudo_element_selector", "name", "::marker\\", "marker\\"],
    ["type_selector", "name", "ns|local\\", "local\\"],
  ]) {
    const info = css.nodeTypeInfo.find((node) => node.type === ownerType);
    assert.ok(info && "fields" in info);
    const spec = info.fields[field];
    assert.equal(spec.multiple, false);
    assert.ok(!spec.types.some((type) => type.type === "syntax_issue"));

    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false);
    const [owner] = root.descendantsOfType(ownerType);
    const values = owner.childrenForFieldName(field);
    assert.deepEqual(
      values.map((node) => node.text),
      [expectedText],
    );
    assert.ok(spec.types.some((type) => type.type === values[0].type));
    const escapedEnd = owner
      .childrenForFieldName("issue")
      .find(
        (issue) =>
          issue.firstNamedChild?.firstNamedChild?.type ===
          "missing_escaped_code_point",
      );
    assert.ok(escapedEnd);
    assert.deepEqual(
      [escapedEnd.startIndex, escapedEnd.endIndex],
      [source.length, source.length],
    );
  }
});

for (const { name, language, sources } of [
  {
    name: "css",
    language: css,
    sources: [
      "}",
      "}{",
      "{0}",
      "{{",
      "@n{",
      "@media{--:g",
      "--:",
      "(",
      ":}",
      "x]{",
      "#a|",
      ":l(",
      "::t(",
      ":is(>)",
      ":has(:t(",
      ":has(:has(",
      ":has(:not(:has(}",
      ":nth-child(2n",
      "[\\\n",
      "{unicode-range:\\",
    ],
  },
  {
    name: "inline_css",
    language: inline_css,
    sources: ["\\\n", ".}", "#\\", "@x]{", "a:{}]{}", ":", "x:{}!/"],
  },
])
  test(`a field name in ${name} resolves to the first direct child with that field or to no node`, () => {
    const fieldNames = new Set(
      language.nodeTypeInfo.flatMap((info) =>
        "fields" in info ? Object.keys(info.fields) : [],
      ),
    );
    const parser = createParser(language);
    for (const source of sources) {
      const nodes = [parser.parse(source).rootNode];
      for (const node of nodes) {
        nodes.push(...node.children);
        for (const name of fieldNames) {
          const direct = node.children.find(
            (_, index) => node.fieldNameForChild(index) === name,
          );
          assert.equal(
            node.childForFieldName(name)?.id,
            direct?.id,
            `${name} of ${node.type} in ${source}`,
          );
        }
      }
    }
  });

for (const { name, language, source } of [
  { name: "css", language: css, source: "a{width:2px!important}" },
  { name: "inline_css", language: inline_css, source: "width:2px!important" },
])
  test(`${name} uses the same declaration fields and relative leaf ranges`, () => {
    const [declaration] = createParser(language)
      .parse(source)
      .rootNode.descendantsOfType("declaration");
    const start = declaration.startIndex;
    assert.deepEqual(
      declaration.children.map((child, index) => [
        declaration.fieldNameForChild(index) ?? null,
        child.type,
      ]),
      [
        ["name", "identifier"],
        [null, ":"],
        ["value", "declaration_value"],
        ["priority", "important"],
      ],
    );
    function leaves(node) {
      if (node.childCount) return node.children.flatMap(leaves);
      return [
        [node.type, node.startIndex - start, node.endIndex - start, node.text],
      ];
    }
    assert.deepEqual(leaves(declaration), [
      ["identifier_content", 0, 5, "width"],
      [":", 5, 6, ":"],
      ["number_digits", 6, 7, "2"],
      ["identifier_content", 7, 9, "px"],
      ["!", 9, 10, "!"],
      ["identifier_content", 10, 19, "important"],
    ]);
  });

test("inline_css limits each issue to its own source range and keeps the following declaration", () => {
  const root = createParser(inline_css).parse(")]}@x;5;:red;width:0").rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(issueRanges(root), [
    ["declaration_list", "unexpected_closing_delimiter", 0, 1],
    ["declaration_list", "unexpected_closing_delimiter", 1, 2],
    ["declaration_list", "unexpected_closing_delimiter", 2, 3],
    ["declaration_list", "disallowed_rule", 3, 6],
    ["declaration_list", "invalid_declaration", 6, 7],
    ["declaration", "missing_property_name", 8, 8],
  ]);
  assert.equal(root.lastNamedChild?.type, "declaration");
  assert.equal(root.lastNamedChild?.text, "width:0");
});

test("inline_css keeps the byte range of a damaged property after the BOM", () => {
  const tree = parseBytes(
    Buffer.from("\xef\xbb\xbfc\xffx:0;y:1", "latin1"),
    "",
    "source.css.inline",
  );
  assert.ok(tree.includes("name: (identifier [0, 3] - [0, 6]"), tree);
  assert.ok(tree.includes("(invalid_encoding [0, 4] - [0, 5]"), tree);
  assert.ok(tree.includes("(declaration [0, 9] - [0, 12]"), tree);
});

test("inline_css keeps an at-rule whose name starts with a damaged byte", () => {
  const tree = parseBytes(
    Buffer.from("@\xff x;y:1", "latin1"),
    "",
    "source.css.inline",
  );
  for (const expected of [
    "(disallowed_rule [0, 0] - [0, 5]",
    "name: (at_keyword [0, 0] - [0, 2]",
    "(invalid_encoding [0, 1] - [0, 2]",
    "prelude: (at_rule_prelude [0, 3] - [0, 4]",
    "(declaration [0, 5] - [0, 8]",
  ])
    assert.ok(tree.includes(expected), tree);
});

test("inline_css preserves supplementary and isolated surrogates across UTF-16 chunks", () => {
  const parser = createParser(inline_css);
  for (const bufferSize of [2, 3, 4]) {
    const root = parser.parse("x:😀\ud800", null, { bufferSize }).rootNode;
    assert.deepEqual(root.descendantsOfType("syntax_issue"), []);
    assert.deepEqual(
      root
        .descendantsOfType("declaration_value")
        .map((node) => [node.startIndex, node.endIndex]),
      [[2, 5]],
    );
  }
});
