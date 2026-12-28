import assert from "node:assert/strict";
import { test } from "node:test";
import { css, inline_css } from "@konomanoasa/tree-sitter-css";
import { createParser, parseBytes } from "./support/parser.js";

test("isolated UTF-16 surrogates retain their positions in CSS identifiers without encoding errors", () => {
  const source = "a{q:b\ud800c; v:\udfff}";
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
    Buffer.from("a{q:2em\xff\xfed\\\xff\xfe;z:f\xff(1)}", "latin1"),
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
    Buffer.from('a{q:"\\\xff\xfey";z:url(\\\xff\xfe\xfdy)}', "latin1"),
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
    Buffer.from("@m\xffdia #a\xff; a{q:2e\xffq\\", "latin1"),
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
    Buffer.from("a{\xff q:url(c \xfe\xffd\\)\\\xff\xfe);v:1}", "latin1"),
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
    ["a{q:{} ", "{}", "!", "important}"],
    ["a{q:{p:{}; q:0} /*c*/ ", "{p:{}; q:0}", "!im", "portant}"],
    ["a{q:{}", "{}", "!/**/IM", "PORTANT}"],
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
    "a{q:{} !ix",
    "a{q:{} !im ",
    "a{q:{} !im;",
    "a{q:{} !im}",
    "a{q:{} !im/**/",
    "a{unicode-range:{} !i\\0fff",
    "a{q:q{} !im",
  ]) {
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    assert.deepEqual(root.descendantsOfType("declaration"), [], source);
    assert.deepEqual(root.descendantsOfType("incomplete_priority"), [], source);
  }
  for (const [source, value] of [
    ["a{q:red !im", "red !im"],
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

function issueRanges(node, offset = 0) {
  return node
    .descendantsOfType("syntax_issue")
    .map((issue) => [
      issue.parent?.type,
      issue.firstNamedChild?.firstNamedChild?.type,
      issue.startIndex - offset,
      issue.endIndex - offset,
    ]);
}

test("custom function signatures separate arguments, defaults and return types from calls", () => {
  const source =
    "@function --mix(--a <length>:f(1,2), --b type(<color> | auto)) returns <length>{result:var(--a)}a{x:--mix(1px)}";
  const root = createParser().parse(source).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(issueRanges(root), []);
  const prelude = root.firstNamedChild?.childForFieldName("prelude");
  const signature = prelude?.childForFieldName("signature");
  assert.equal(signature?.type, "function");
  assert.deepEqual(
    signature
      ?.childrenForFieldName("parameter")
      .map((p) => [
        p.childForFieldName("name")?.text,
        p.childForFieldName("type")?.text,
        p.childForFieldName("default")?.text,
      ]),
    [
      ["--a", "<length>", "f(1,2)"],
      ["--b", "type(<color> | auto)", undefined],
    ],
  );
  assert.equal(prelude?.childForFieldName("returns")?.text, "<length>");
  assert.equal(root.descendantsOfType("function").at(-1)?.text, "--mix(1px)");
  assert.equal(root.descendantsOfType("function_parameter").length, 2);
});

test("quoted syntax shares components and escape ranges between registrations and attr", () => {
  const type = "\\3c l\\65 ngth\\3e \\23  \\7c  auto";
  for (const { language, source } of [
    {
      language: css,
      source: `@property --x{syntax:"${type}";inherits:false;initial-value:red}a{--x:bad}`,
    },
    { language: css, source: `a{x:attr(foo '${type}')}` },
    { language: inline_css, source: `x:attr(foo '${type}')` },
  ]) {
    const root = createParser(language).parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    assert.deepEqual(issueRanges(root), [], source);
    const [string] = root.descendantsOfType("string");
    const definition = string.childForFieldName("definition");
    assert.equal(definition?.type, "syntax_definition");
    assert.equal(definition?.childForFieldName("operator")?.text, "\\7c ");
    const [data, literal] = string.descendantsOfType("syntax_component");
    assert.equal(data.childForFieldName("name")?.text, "l\\65 ngth");
    assert.equal(data.childForFieldName("multiplier")?.text, "\\23 ");
    assert.equal(literal.childForFieldName("keyword")?.text, "auto");
    assert.deepEqual(
      string.descendantsOfType("escape").map((n) => n.text),
      ["\\3c ", "\\65 ", "\\3e ", "\\23 ", "\\7c "],
    );
  }
});

test("invalid registration descriptors and malformed parameters keep the next declaration", () => {
  for (const [source, ranges] of Object.entries({
    '@property x{syntax:"<bogus>";inherits:yes}': [
      ["at_rule_prelude", "invalid_prelude_component", 10, 11],
      ["syntax_definition", "invalid_value_component", 20, 27],
      ["declaration_value", "invalid_value_component", 38, 41],
    ],
    "@function --f(bad, --x:) returns {}": [
      ["function_parameter", "invalid_value_component", 14, 17],
      ["function_parameter", "missing_value_component", 23, 23],
      ["at_rule_prelude", "missing_prelude_component", 33, 33],
    ],
    '@property --x{syntax:"<length> |"}': [
      ["syntax_definition", "missing_value_component", 32, 32],
    ],
  })) {
    const root = createParser().parse(`${source}a{z:1}`).rootNode;
    assert.equal(root.hasError, false, source);
    assert.deepEqual(issueRanges(root), ranges, source);
    assert.equal(root.descendantsOfType("declaration").at(-1)?.text, "z:1");
  }
});

test("linked parameters keep the key, a nested comma, and an omitted value", () => {
  for (const language of [css, inline_css]) {
    const body =
      "link-parameters:param(--x,f(a,b)),param(--y,);link-parameters:param(wrong,1);z:1";
    const root = createParser(language).parse(
      language === css ? `a{${body}}` : body,
    ).rootNode;
    assert.equal(root.hasError, false);
    assert.deepEqual(
      root
        .descendantsOfType("function")
        .filter((n) => n.childForFieldName("reference"))
        .map((n) => [
          n.childForFieldName("reference")?.text,
          n.childForFieldName("value")?.text,
        ]),
      [
        ["--x", "f(a,b)"],
        ["--y", undefined],
      ],
    );
    assert.deepEqual(
      root.descendantsOfType("invalid_variable_reference").map((n) => n.text),
      ["wrong"],
    );
  }
});

test("keyframe lists retain timeline offsets and recover before the next block", () => {
  const parser = createParser();
  const root = parser.parse(
    '@KEYFRAMES "none" {from,20%,entry-crossing 50%,to{width:1px}middle{left:0}}',
  ).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(
    root
      .descendantsOfType("keyframe_selector")
      .map((item) =>
        ["keyword", "range", "offset"].map(
          (field) => item.childForFieldName(field)?.text,
        ),
      ),
    [
      ["from", undefined, undefined],
      [undefined, undefined, "20%"],
      [undefined, "entry-crossing", "50%"],
      ["to", undefined, undefined],
    ],
  );
  assert.equal(root.descendantsOfType("selector_list").length, 0);
  assert.deepEqual(
    root.descendantsOfType("invalid_keyframe_selector").map((n) => n.text),
    ["middle"],
  );
  assert.deepEqual(
    issueRanges(
      parser.parse("@keyframes a{from,{}middle{}to{width:red}}").rootNode,
    ),
    [
      ["keyframe_selector_list", "missing_keyframe_selector", 18, 18],
      ["keyframe_selector_list", "invalid_keyframe_selector", 20, 26],
      ["declaration_value", "invalid_value_component", 37, 40],
    ],
  );
});

test("font names, index counts and unicode ranges follow their owning rule", () => {
  const root = createParser().parse(
    "@font-face{font-family:A;unicode-range:U+00AB;src:url(x)}" +
      '@font-feature-values Fancy Face,"Two"{@styleset{alt:1 2 3}@swash{pretty:1 2} @character-variant{more:1 2 3}}' +
      "@font-palette-values --brand{font-family:A;base-palette:light} @color-profile device-cmyk{src:url(x)}",
  ).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(
    root.descendantsOfType("family_name").map((n) => n.text),
    ["Fancy Face", '"Two"'],
  );
  assert.deepEqual(
    root.descendantsOfType("unicode_range").map((n) => n.text),
    ["U+00AB"],
  );
  assert.deepEqual(
    root.descendantsOfType("syntax_issue").map((n) => n.text),
    ["2", "3"],
  );
  assert.deepEqual(
    root
      .descendantsOfType("at_rule_prelude")
      .slice(-2)
      .map((n) => n.childForFieldName("name")?.text),
    ["--brand", "device-cmyk"],
  );
});

test("page selectors, margin rules and counter style names have distinct owners", () => {
  const root = createParser().parse(
    '@counter-style decimal{} @counter-style alpha{system:cyclic;symbols:"A"} @page report:first,:nth(2n+1 of A){@top-left{content:"T"}size:A4}@top-left{}',
  ).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(
    root.descendantsOfType("page_selector").map((n) => n.text),
    ["report:first", ":nth(2n+1 of A)"],
  );
  assert.equal(root.descendantsOfType("an_plus_b")[0].text, "2n+1");
  assert.deepEqual(
    root
      .descendantsOfType("declaration")
      .slice(-2)
      .map((n) => n.parent?.parent?.childForFieldName("name")?.text),
    ["@top-left", "@page"],
  );
  assert.deepEqual(
    root.descendantsOfType("syntax_issue").map((n) => n.text),
    ["decimal", "@top-left{}"],
  );
});

test("view transition descriptors and position-try declarations retain forbidden components", () => {
  const parser = createParser();
  const root = parser.parse(
    "@view-transition bad{navigation:stay;types:none x}",
  ).rootNode;
  assert.deepEqual(issueRanges(root), [
    ["at_rule", "unexpected_rule_prelude", 17, 20],
    ["declaration_value", "invalid_value_component", 32, 36],
    ["declaration_value", "invalid_value_component", 48, 49],
  ]);
  const blocks = parser.parse(
    "@position-try --p{width:var(--x);position-area:left;top:0!important;color:red}@keyframes f{to{opacity:1!important;animation-name:f;animation-timing-function:ease}}",
  ).rootNode;
  assert.equal(blocks.hasError, false);
  assert.deepEqual(
    blocks.descendantsOfType("disallowed_declaration").map((n) => n.text),
    ["top:0!important", "color:red", "opacity:1!important", "animation-name:f"],
  );
});

function checkValues(valid, invalid) {
  for (const language of [css, inline_css]) {
    const parser = createParser(language);
    const prefix = language === css ? "x{" : "";
    for (const [input, problem, owner = "declaration_value", before] of [
      ...valid.map((input) => [input]),
      ...invalid,
    ]) {
      const source = `${prefix + input};z:0${language === css ? "}" : ""}`;
      const root = parser.parse(source).rootNode;
      assert.equal(root.hasError, false, source);
      const expected = [];
      if (problem !== undefined) {
        const at = before
          ? input.lastIndexOf(before)
          : input.lastIndexOf(problem);
        assert.notEqual(at, -1, source);
        expected.push([
          owner,
          problem ? "invalid_value_component" : "missing_value_component",
          at,
          at + problem.length,
        ]);
      }
      assert.deepEqual(issueRanges(root, prefix.length), expected, source);
      assert.equal(
        root.descendantsOfType("declaration").at(-1)?.text,
        "z:0",
        source,
      );
    }
  }
}

test("colors, stops, layers, borders and paint keep their own separators", () => {
  checkValues(
    [
      "color:rgb(1 2 3 / 50%)",
      "color:rgba(10%,0%,20%,.5)",
      "color:rgb(from red calc(r + 1) g b)",
      "color:color-mix(in oklab, red 25%, blue)",
      "color:light-dark(#abc,oklch(40% 0.1 30deg))",
      "c\\6flor:RgB(1/**/ 2 3) !important",
      "color:rgb(1 var(--channels))",
      "--c:rgb(1 2)",
      "future:rgb(1 2)",
      "color-scheme:dark light",
      "dynamic-range-limit:dynamic-range-limit-mix(standard 40%, no-limit 60%)",
      "background:linear-gradient(red 0%,50%,blue) left top / 10px auto no-repeat,red",
      "background-image:image-set(url(x) 2x, 'x' type('image/png') 1x),paint(dots,red)",
      "background-image:url('x' param(--x, #abc))",
      "image-animation:paused",
      "border:solid 1px rgb(1 2 3)",
      "border-radius:1px 2px / 3px",
      "corner-shape:squircle",
      "row-rule:dashed red",
      "background-blend-mode:multiply,screen",
      "mask:url(x) center / cover alpha",
      "filter:blur(2px) contrast(80%)",
      "backdrop-filter:drop-shadow(1px 2px red)",
      "stroke:url(x) red",
    ],
    [
      ["color:rgb(1 2)", "", "function", ")"],
      ["color:rgb(1 2 3 /)", "", "function", ")"],
      ["color:#12345", "#12345"],
      ["color:red blue", "blue"],
      ["color:", ""],
      ["background-image:linear-gradient(red,)", "", "function", ")"],
      ["border:solid dashed", "dashed"],
      ["border-radius:1px/", ""],
      ["filter:blur(3s)", "3s", "function"],
      ["stroke-width:2s", "2s"],
    ],
  );
});

test("typography, generated content, speech and fragmentation share the declaration grammar", () => {
  checkValues(
    [
      "font:italic bold 12px/1.4 A B, serif",
      "font-size-adjust:cap-height .5",
      "font-family:'Fira Sans',sans-serif",
      "writing-mode:vertical-rl",
      "ruby-position:alternate over",
      "white-space:preserve nowrap",
      "text-decoration:red underline 1px wavy",
      "content:counter(n) / 'n'",
      "content:element(book,first)",
      "list-style:inside square url(x)",
      "voice-pitch:high +2st",
      "voice-volume:soft -3dB",
      "voice-range:absolute 1kHz",
      "float-reference:page",
      "break-before:recto",
      "page:chapter",
    ],
    [
      ["font-family:A,", ""],
      ["direction:up", "up"],
      ["letter-spacing:1s", "1s"],
      ["content:counter(2)", "2", "function"],
      ["voice-duration:2px", "2px"],
      ["break-inside:page", "page"],
    ],
  );
});

test("font, profile, counter and page descriptors only apply in their owning rules", () => {
  const source =
    "@font-face{src:url(x) format('woff2') tech(variations),local(A B);font-weight:100 700;unicode-range:U+0010}" +
    "@font-palette-values --p{override-colors:1 red,2 blue}@color-profile --p{src:local(A)}" +
    "@counter-style c{system:fixed 3;symbols:'A' 'B';range:1 2;pad:3 '0'}" +
    "@page{size:A4 landscape;@top-left{content:counter(page)}}@page{size:3s}" +
    "p::highlight(mark){src:local(1);size:3s}p::highlight(a b){}";
  const root = createParser().parse(source).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(
    root
      .descendantsOfType("syntax_issue")
      .map((n) => [n.firstNamedChild?.firstNamedChild?.type, n.text]),
    [
      ["invalid_value_component", "local(A)"],
      ["invalid_value_component", "3s"],
      ["invalid_pseudo_argument", "a b"],
    ],
  );
  assert.deepEqual(
    root.descendantsOfType("unicode_range").map((n) => n.text),
    ["U+0010"],
  );
});

test("component fields keep inner commas apart from list punctuation", () => {
  for (const language of [css, inline_css]) {
    const input =
      "background-image:linear-gradient(rgb(1 2 3 / 50%),red),url(x)";
    const root = createParser(language).parse(
      language === css ? `a{${input}}` : input,
    ).rootNode;
    const value = root.descendantsOfType("declaration_value")[0];
    const [gradient, rgb] = value.descendantsOfType("function");
    assert.equal(value.children.filter((n) => n.type === ",").length, 1);
    assert.deepEqual(
      gradient.childrenForFieldName("argument").map((n) => n.text),
      ["rgb(1 2 3 / 50%)", "red"],
    );
    assert.deepEqual(
      rgb.childrenForFieldName("argument").map((n) => n.text),
      ["1", "2", "3", "50%"],
    );
    assert.equal(rgb.childForFieldName("operator")?.text, "/");
  }
});

test("box, alignment and layout grammars share lengths without sharing permitted keywords", () => {
  checkValues(
    [
      "display:inline grid",
      "display:flow-root list-item",
      "display:inline layout(notes)",
      "display:grid-lanes",
      "reading-flow:grid-rows",
      "margin:0 auto 1rem -2px",
      "padding-inline:2em 10%",
      "min-block-size:fit-content(3ch)",
      "aspect-ratio:auto 16/9",
      "width:calc-size(auto, size + 1rem)",
      "height:calc-size(1em + 2px, size * 2)",
      "align-self:safe center",
      "position:sticky",
      "overlay:auto",
      "top:anchor(--card left,10%)",
      "height:anchor-size(--card block,1em)",
      "position-try:most-width --other flip-block, bottom",
      "spatial:portal",
      "z-align-items:safe front",
      "flex:1 0 auto",
      "grid-template-rows:subgrid [b] repeat(2,[a])",
      "grid-column:span 2 / line-name",
      "item-flow:column dense",
      "columns:12em 2",
      "border-spacing:1px 2px",
      "line-grid:create",
      "line-height-step:2em",
      "text-box:trim-both cap alphabetic",
      "vertical-align:middle",
      "flow-into:story content",
      "wrap-flow:both",
      "shape-outside:circle(20% at 50% 50%) margin-box",
      "display:var(--unknown) flex",
    ],
    [
      ["display:grid flex", "flex"],
      ["padding-inline:1px auto", "auto"],
      ["margin:1px 2px 3px 4px 5px", "5px"],
      ["height:fit-content(1s)", "1s", "function"],
      ["gap:2rem 1s", "1s"],
      ["position-area:top bottom", "bottom"],
      ["anchor-name:card", "card"],
      ["grid-template-columns:[a 1] 2fr", "1", "simple_block"],
      ["grid-template-columns:repeat(2,minmax(1fr,10px))", "1fr", "function"],
      ["grid-row:1 /", ""],
      ["column-count:2.5", "2.5"],
      ["table-layout:grid", "grid"],
      ["line-height-step:20%", "20%"],
      ["shape-outside:circle(1s)", "1s", "function"],
    ],
  );
});

test("grid lines have names and nested track functions keep argument ranges", () => {
  for (const language of [css, inline_css]) {
    const input = "grid-template-columns:[a b] repeat(2,minmax(0,1fr)) [c]";
    const root = createParser(language).parse(
      language === css ? `a{${input}}` : input,
    ).rootNode;
    assert.equal(root.hasError, false);
    assert.deepEqual(issueRanges(root), []);
    assert.deepEqual(
      root
        .descendantsOfType("simple_block")
        .map((block) => block.childrenForFieldName("name").map((n) => n.text)),
      [["a", "b"], ["c"]],
    );
    assert.deepEqual(
      root
        .descendantsOfType("function")
        .map((fn) => fn.childrenForFieldName("argument").map((n) => n.text)),
      [
        ["2", "minmax(0,1fr)"],
        ["0", "1fr"],
      ],
    );
  }
});

test("position try uses the shared anchor and margin value rules", () => {
  const input =
    "@position-try --p{position-area:left top;inset-inline-start:anchor(--x left,1px);margin:1s;align-self:safe center}";
  const root = createParser().parse(input).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(issueRanges(root), [
    ["declaration_value", "invalid_value_component", 88, 90],
  ]);
  assert.equal(
    root.descendantsOfType("declaration").at(-1)?.text,
    "align-self:safe center",
  );
});

test("motion lists, animation triggers and timing functions keep inner and outer commas distinct", () => {
  checkValues(
    [
      "transform:translate3d(0,1px,2rem) scale(2) rotate(90deg)",
      "rotate:x 90deg",
      "offset-path:ray(45deg closest-side)",
      "will-change:transform,opacity",
      "animation:slide 1s ease 300ms 2 alternate both paused",
      "animation-composition:replace,add",
      "animation-timing-function:linear(0,1),steps(4,jump-both)",
      "transition:transform 200ms ease-out,opacity 1s allow-discrete",
      "view-transition-name:card",
      "view-timeline:--reveal block 20% auto",
      "animation-timeline:scroll(root y),view(inline),pointer(self x)",
      "animation-trigger:--name play pause",
      "timeline-trigger:--t view() entry 0% exit 100%",
      "event-trigger:--open click() / keypress('Escape')",
      "timeline-trigger-range:entry 20% / auto",
      "animation-range:entry 10% cover 30%",
      "pointer-timeline:--p x",
      "animation-range-center:target 50%",
    ],
    [
      ["transform:rotate(1px)", "1px", "function"],
      ["will-change:opacity,", ""],
      ["animation-duration:3px", "3px"],
      ["animation:2s 3s 4s", "4s"],
      ["animation-timing-function:cubic-bezier(0,1,2)", "", "function", ")"],
      ["transition:opacity 1s 2s 3s", "3s"],
      ["pointer-timeline-axis:left", "left"],
      ["animation-range:entry 10s", "10s"],
    ],
  );
  for (const language of [css, inline_css]) {
    const value = "transform:translate(1px,) rotate(90deg);z:0";
    const source = language === css ? `a{${value}}` : value;
    const root = createParser(language).parse(source).rootNode;
    assert.equal(root.hasError, false);
    const close = source.indexOf(")");
    assert.deepEqual(issueRanges(root), [
      ["function", "missing_value_component", close, close],
    ]);
    assert.deepEqual(
      root.descendantsOfType("function").map((n) => n.text),
      ["translate(1px,)", "rotate(90deg)"],
    );
    assert.equal(root.descendantsOfType("declaration").at(-1)?.text, "z:0");
  }
});

test("overflow, scrolling, UI, SVG, MathML and pointer values use the same property rules", () => {
  checkValues(
    [
      "overflow:hidden auto",
      "line-clamp:3 'more'",
      "continue:fragments",
      "continue:overflow",
      "continue:paginate",
      "scroll-marker-group:after",
      "overscroll-behavior:auto contain",
      "scroll-snap-type:x mandatory",
      "scroll-snap-align:start center",
      "scroll-padding-inline:1px auto",
      "scroll-start-target:auto",
      "overflow-anchor:none",
      "scrollbar-color:red white",
      "cursor:url(x) 1 2, pointer",
      "interest-delay:0s normal",
      "slider-orientation:left-to-right",
      "appearance:base-select",
      "spatial-navigation-action:focus",
      "shape-inside:display",
      "vector-effect:non-scaling-stroke",
      "x:10%",
      "y:2px",
      "rx:auto",
      "path-length:10px",
      "d:path('M0 1L2 3')",
      "math-depth:add(2)",
      "math-style:compact",
      "touch-action:pan-x pan-y pinch-zoom",
    ],
    [
      ["overflow-x:auto hidden", "hidden"],
      ["scroll-snap-type:x both", "both"],
      ["scrollbar-color:red", ""],
      ["cursor:url(x),", ""],
      ["touch-action:pan-x pan-left", "pan-left"],
      ["math-depth:add(1.5)", "1.5", "function"],
      ["path-length:20%", "20%"],
      ["x:red", "red"],
      ["y:2s", "2s"],
    ],
  );
});

test("view transitions, form controls, WebVTT and overlay selectors preserve their arguments", () => {
  const root = createParser().parse(
    ":active-view-transition-type(slide,back)::view-transition-old(card.hero){}::view-transition-new(*.alt){}" +
      "::picker(select){}::scroll-button(up){}::cue(v[voice='A']){}::cue-region(#b){}:xr-overlay{}" +
      "@viewport{viewport-fit:cover}@media(display-state:maximized) and (resizable:true){a{view-transition-class:hero}}" +
      "@keyframes p{fill 20%, fit 50%{opacity:0}}@starting-style{a{transform:rotate(2px)}}",
  ).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(
    root
      .descendantsOfType("pseudo_element_selector")
      .map((n) => n.childrenForFieldName("argument").map((a) => a.text)),
    [
      ["card", ".hero"],
      ["*", ".alt"],
      ["select"],
      ["up"],
      ["v[voice='A']"],
      ["#b"],
    ],
  );
  assert.deepEqual(
    root
      .descendantsOfType("media_feature")
      .map((n) => [
        n.childForFieldName("name")?.text,
        n.childForFieldName("value")?.text,
      ]),
    [
      ["display-state", "maximized"],
      ["resizable", "true"],
    ],
  );
  assert.deepEqual(
    root.descendantsOfType("syntax_issue").map((i) => i.text),
    ["2px"],
  );
  const broken = createParser().parse(
    "::view-transition-old(card .x){}:active-view-transition-type(*){}::scroll-button(bad){}a{}",
  ).rootNode;
  assert.equal(broken.hasError, false);
  assert.deepEqual(
    broken.descendantsOfType("invalid_pseudo_argument").map((n) => n.text),
    [" ", "*", "bad"],
  );
  assert.equal(broken.lastNamedChild?.text, "a{}");
});

test("containment, gap rules, font variants and geometry use their own lists", () => {
  checkValues(
    [
      "all:revert-layer",
      "container:card / inline-size scroll-state anchored",
      "container-type:anchored size",
      "contain:layout size paint",
      "content-visibility:auto",
      "font-variant:small-caps tabular-nums styleset(a,b)",
      "font-synthesis:oblique-only position",
      "ruby-merge:merge",
      "word-break:manual",
      "break-before:always",
      "break-after:always",
      "text-spacing:trim-all ideograph-alpha",
      "text-emphasis-skip:spaces punctuation",
      "text-decoration-skip-spaces:start end",
      "bookmark-label:content(text)",
      "footnote-display:compact",
      "min-size:1px auto",
      "frame-sizing:content-height",
      "portal-transform:rotate(3deg) auto",
      "environment:--x 1 x 2deg",
      "baseline-source:first",
      "box-snap:block-start",
      "background-image:linear-gradient(red)",
      "background-repeat-inline:space,repeat",
      "corner:10px / 25% squircle",
      "column-rule:repeat(3,1px solid red,2px dashed blue)",
      "row-rule-color:repeat(auto,red,blue)",
      "rule-inset:overlap-join 2px / 1rem",
      "text-anchor:middle",
      "stroke-dash-justify:stretch gaps",
    ],
    [
      ["all:red", "red"],
      ["container-name:not", "not"],
      ["container-type:anchored anchored", "anchored"],
      ["contain:size inline-size", "inline-size"],
      ["font-variant-numeric:lining-nums oldstyle-nums", "oldstyle-nums"],
      ["row-rule-style:1px", "1px"],
      ["rule-inset:2px/", ""],
      ["portal-stage:1s", "1s"],
    ],
  );
  const root = createParser().parse(
    "@font-face{font-named-instance:'Bold';superscript-size-override:90%;src:local(foo)}@color-profile --p{components:r,g,b;src:url(x)}",
  ).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(issueRanges(root), []);
});

test("progress, tree counting and random functions keep their arithmetic and options", () => {
  checkValues(
    [
      "opacity:progress(2,0,3)",
      "opacity:media-progress(width,1px,2px)",
      "opacity:container-progress(width of card,1px,2px)",
      "width:calc(sibling-index() * 1px)",
      "width:random(0px,10px,by 2px)",
      "width:random(--cache per-element,0px,10px)",
    ],
    [
      ["opacity:progress(1,2)", "", "function", ")"],
      ["opacity:sibling-index(1)", "1", "function"],
      ["width:random(0px,3px,1px)", ",1px", "function"],
    ],
  );
});

test("anchored conditions keep position options and relative selectors in scope", () => {
  const root = createParser().parse(
    "@scope (.card){@container anchored(fallback: --fly flip-inline){>a{color:rgb(1 2 3);display:inline grid;transform:translate(1px,2px) rotate(30deg);z:0}}}",
  ).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(issueRanges(root), []);
  const feature = root.descendantsOfType("anchored_feature")[0];
  assert.equal(feature.childForFieldName("name")?.text, "fallback");
  assert.equal(feature.childForFieldName("value")?.text, "--fly flip-inline");
  assert.deepEqual(
    root
      .descendantsOfType("declaration")
      .map((n) => n.childForFieldName("name")?.text),
    ["color", "display", "transform", "z"],
  );
});

test("typed values retain EOF outcomes, extra braces and substitutions in an attribute", () => {
  const parser = createParser(inline_css);
  for (const [input, start] of Object.entries({
    "height:2p": 7,
    "color:rg": 6,
    "color:#a": 6,
  })) {
    const root = parser.parse(input).rootNode;
    assert.deepEqual(issueRanges(root), [
      ["declaration_value", "invalid_value_component", start, input.length],
    ]);
    assert.equal(
      root.descendantsOfType("syntax_issue")[0].firstNamedChild?.type,
      "incomplete_syntax",
    );
  }
  const broken = parser.parse("color:rgb(1 2 3)};z:0").rootNode;
  assert.deepEqual(issueRanges(broken), [
    ["declaration_value", "unexpected_closing_delimiter", 16, 17],
  ]);
  assert.equal(broken.lastNamedChild?.text, "z:0");
  const end = parser.parse("color:rgb(1 2").rootNode;
  assert.deepEqual(issueRanges(end), [
    ["function", "missing_value_component", 13, 13],
    ["function", "missing_function_close", 13, 13],
  ]);
  const deferred = parser.parse("color:var(--tone, rgb(1 2));z:0").rootNode;
  assert.deepEqual(issueRanges(deferred), []);
  assert.equal(
    deferred.descendantsOfType("function")[0].childForFieldName("reference")
      ?.text,
    "--tone",
  );
});

test("layer segments, import conditions and namespace names keep their own fields", () => {
  const source =
    '@charset "utf-8"; @layer reset, theme/**/./**/ui, default; ' +
    '@supports-condition --ok{} @i\\6d port url("a" opt f()) LaYeR(theme.ui) ' +
    "supports((--other) and selector(svg|a:hover)) screen and (width>=1px), print; " +
    '@import src("b") supports(color:red !important); @import url(c) layer; ' +
    '@namespace ""; @namespace svg url("urn:x"); @layer{}';
  const root = createParser().parse(source).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(issueRanges(root), []);
  const [, layers, , first, second, third, empty, svg, block] =
    root.namedChildren.map((rule) => rule.childForFieldName("prelude"));
  assert.deepEqual(
    layers
      ?.childrenForFieldName("name")
      .map((name) =>
        name.childrenForFieldName("segment").map((segment) => segment.text),
      ),
    [["reset"], ["theme", "ui"], ["default"]],
  );
  assert.equal(layers?.descendantsOfType("comment").length, 2);
  assert.equal(first?.childForFieldName("source")?.text, 'url("a" opt f())');
  assert.equal(
    first?.childForFieldName("layer")?.childForFieldName("argument")?.text,
    "theme.ui",
  );
  assert.equal(
    first?.childForFieldName("supports")?.childForFieldName("argument")?.type,
    "supports_condition",
  );
  assert.deepEqual(
    first?.descendantsOfType("complex_selector").map((n) => n.text),
    ["svg|a:hover"],
  );
  assert.deepEqual(
    first?.childForFieldName("media")?.namedChildren.map((n) => n.text),
    ["screen and (width>=1px)", "print"],
  );
  assert.equal(second?.childForFieldName("source")?.text, 'src("b")');
  const tested = second
    ?.childForFieldName("supports")
    ?.childForFieldName("argument");
  assert.equal(tested?.type, "declaration");
  assert.equal(tested?.childForFieldName("priority")?.text, "!important");
  assert.equal(third?.childForFieldName("source")?.type, "url");
  assert.equal(third?.childForFieldName("layer")?.type, "identifier");
  assert.equal(empty?.childForFieldName("uri")?.text, '""');
  assert.equal(svg?.childForFieldName("prefix")?.text, "svg");
  assert.equal(
    svg?.childForFieldName("uri")?.childForFieldName("argument")?.text,
    '"urn:x"',
  );
  assert.equal(block, null);
});

test("misplaced imports and namespaces keep entire rules and parsed preludes", () => {
  const parser = createParser();
  const imported = '@import "x" layer(ui);';
  const namespace = "@namespace svg url(y);";
  for (const [source, expected] of Object.entries({
    '@layer a; @layer b; <!-- @import "x"; --> @namespace "";': [],
    '@import "x"; @supports-condition --p{} @namespace "";': [],
    [`@layer a{}${imported}${namespace}`]: [imported, namespace],
    [`@import "a";@layer b;${imported}${namespace}`]: [imported, namespace],
    [`@namespace "";@layer b;${namespace}`]: [namespace],
    [`@namespace "";${imported}${namespace}`]: [imported],
    [`@supports-condition --p{} @else{}${imported}`]: [imported],
    [`p{}${imported}`]: [imported],
    [`@media print{${namespace}${imported}}`]: [namespace, imported],
    [`p{${imported}color:red}`]: [imported],
    [`@function --f(){${namespace}result:0}`]: [namespace],
  })) {
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    const issues = root.descendantsOfType("syntax_issue");
    assert.deepEqual(
      issues.map((node) => node.text),
      expected,
      source,
    );
    for (const issue of issues) {
      const reason = issue.firstNamedChild?.firstNamedChild;
      assert.equal(issue.firstNamedChild?.type, "invalid_syntax");
      assert.equal(reason?.type, "disallowed_rule");
      const rule = reason?.firstNamedChild;
      assert.equal(rule?.type, "at_rule");
      assert.equal(rule?.text, issue.text);
      const field = issue.text === imported ? "layer" : "uri";
      assert.equal(
        rule?.childForFieldName("prelude")?.childForFieldName(field)?.text,
        field === "layer" ? "layer(ui)" : "url(y)",
      );
    }
  }
});

test("layer, import and namespace failures keep local ranges and the next style rule", () => {
  const parser = createParser();
  for (const [source, expected] of Object.entries({
    "@layer;": [["at_rule", "missing_rule_prelude", 6, 6]],
    "@layer a, b.c{}": [
      ["at_rule_prelude", "invalid_prelude_component", 8, 13],
    ],
    "@layer a . b;": [
      ["layer_name", "unexpected_layer_whitespace", 8, 9],
      ["layer_name", "unexpected_layer_whitespace", 10, 11],
    ],
    "@layer .a..b.;": [
      ["layer_name", "missing_prelude_component", 7, 7],
      ["layer_name", "missing_prelude_component", 10, 10],
      ["layer_name", "missing_prelude_component", 13, 13],
    ],
    "@layer a,,b;": [["at_rule_prelude", "missing_prelude_component", 9, 9]],
    "@layer x.INITIAL;": [["layer_name", "invalid_prelude_component", 9, 16]],
    "@layer a.2;": [["at_rule_prelude", "invalid_prelude_component", 8, 10]],
    "@import x;": [["at_rule_prelude", "invalid_prelude_component", 8, 9]],
    "@import 'x' layer();": [["function", "missing_value_component", 18, 18]],
    "@import 'x' layer((x));": [
      ["function", "invalid_value_component", 18, 21],
    ],
    "@import 'x' layer(a,b);": [
      ["function", "invalid_value_component", 19, 21],
    ],
    "@import 'x' layer layer(z);": [
      ["at_rule_prelude", "invalid_prelude_component", 18, 26],
    ],
    "@import 'x' supports(x:y) layer(z);": [
      ["at_rule_prelude", "invalid_prelude_component", 26, 34],
    ],
    "@import 'x' supports(x:y) supports(a:b);": [
      ["at_rule_prelude", "invalid_prelude_component", 26, 39],
    ],
    "@import 'x' print layer(z);": [
      ["media_query", "invalid_prelude_component", 18, 26],
    ],
    "@import 'x' supports((a:b) bad());": [
      ["function", "invalid_value_component", 27, 32],
    ],
    "@import src(wrong);": [["function", "invalid_value_component", 12, 17]],
    "@import url('x' 1);": [["function", "invalid_value_component", 16, 17]],
    "@import 'x'{}": [["at_rule", "unexpected_rule_block", 11, 13]],
    "@namespace svg;": [
      ["at_rule_prelude", "missing_prelude_component", 14, 14],
    ],
    "@namespace src('x');": [
      ["at_rule_prelude", "invalid_prelude_component", 11, 19],
    ],
    "@namespace url('x' extra);": [
      ["function", "invalid_value_component", 19, 24],
    ],
    "@namespace 'x' 'y';": [
      ["at_rule_prelude", "invalid_prelude_component", 15, 18],
    ],
  })) {
    const root = parser.parse(`${source}q{}`).rootNode;
    assert.equal(root.hasError, false, source);
    assert.deepEqual(issueRanges(root), expected, source);
    assert.equal(root.lastNamedChild?.text, "q{}", source);
  }
});

test("if keeps every branch, including an empty fallback and the condition after it", () => {
  const condition =
    "(media(print) or supports(selector(a b:hover))) and style(--x:on)";
  const value = `if(${condition}:var(--x,fn(a;b));else:;supports(not:off):if(else:[a;b]);)`;
  for (const language of [css, inline_css]) {
    const input = `width:${value}!important;y:0`;
    const root = createParser(language).parse(
      language === css ? `a{${input}}` : input,
    ).rootNode;
    assert.equal(root.hasError, false);
    assert.deepEqual(issueRanges(root), []);
    const [width, property, next] = root.descendantsOfType("declaration");
    assert.equal(width.childForFieldName("priority")?.text, "!important");
    assert.equal(property.text, "not:off");
    assert.equal(next.text, "y:0");
    const fn = width.childForFieldName("value")?.firstNamedChild;
    assert.equal(fn?.text, value);
    assert.deepEqual(
      fn
        ?.childrenForFieldName("branch")
        .map((branch) => [
          branch.type,
          branch.childForFieldName("condition")?.text,
          branch.childForFieldName("keyword")?.text,
          branch.childForFieldName("value")?.text,
        ]),
      [
        ["if_branch", condition, undefined, "var(--x,fn(a;b))"],
        ["if_branch", undefined, "else", undefined],
        ["if_branch", "supports(not:off)", undefined, "if(else:[a;b])"],
      ],
    );
    assert.deepEqual(
      fn?.children
        .filter((n) => n.type === ";")
        .map((n) => n.startIndex - fn.startIndex),
      [
        value.indexOf(";else"),
        value.indexOf(";supports"),
        value.lastIndexOf(";"),
      ],
    );
    assert.deepEqual(
      fn
        ?.descendantsOfType([
          "media_query",
          "complex_selector",
          "style_feature",
          "if_branch",
        ])
        .filter((n) => n.type !== "if_branch" || n.parent?.id !== fn.id)
        .map((n) => [n.type, n.text]),
      [
        ["media_query", "print"],
        ["complex_selector", "a b:hover"],
        ["style_feature", "--x:on"],
        ["if_branch", "else:[a;b]"],
      ],
    );
  }
});

test("if tests and branch values share the enclosing unicode-range boundary without consuming the next declaration", () => {
  const value =
    "if(media((width > calc(1em * 2)))/**/and supports(selector(a b)):U+1;style(--x:fn(a;b) {x} U+2):U+3;else:U+4)";
  for (const language of [css, inline_css]) {
    const parser = createParser(language);
    for (const property of ["unicode-range", "x"]) {
      const declaration = `${property}:${value} !important`;
      const input = `${declaration};v:U+5`;
      const root = parser.parse(
        language === css ? `a{${input}}` : input,
      ).rootNode;
      assert.equal(root.hasError, false, input);
      assert.deepEqual(issueRanges(root), [], input);
      assert.deepEqual(
        root.descendantsOfType("unicode_range").map((n) => n.text),
        property === "unicode-range" ? ["U+1", "U+2", "U+3", "U+4"] : [],
        input,
      );
      assert.deepEqual(
        root.descendantsOfType("declaration").map((n) => n.text),
        [declaration, "v:U+5"],
        input,
      );
      assert.equal(root.descendantsOfType("important")[0]?.text, "!important");
    }
  }
});

test("if issues stay on the failing branch, test or separator in both languages", () => {
  for (const language of [css, inline_css]) {
    const parser = createParser(language);
    const prefix = language === css ? "a{x:" : "x:";
    for (const [value, expected] of Object.entries({
      "if()": ["function", "missing_condition", 3, 3],
      "if(:x;else:y)": ["if_branch", "missing_condition", 3, 3],
      "if(media(print) and :x;else:y)": [
        "if_condition",
        "missing_condition",
        20,
        20,
      ],
      "if(else x;else:y)": ["if_branch", "missing_colon", 8, 8],
      "if(media(screen,print):x;else:y)": [
        "function",
        "invalid_value_component",
        15,
        21,
      ],
      "if(else:x!important;else:y)": [
        "declaration_value",
        "invalid_value_component",
        9,
        10,
      ],
      "if(style(--x):x;;else:y)": ["function", "missing_condition", 16, 16],
      "if(bad:x;else:y)": ["if_branch", "invalid_value_component", 3, 6],
      "if(supports(selector(a), selector(b)):x;else:y)": [
        "function",
        "invalid_value_component",
        23,
        36,
      ],
      "if(supports((a:b) bad()):x;else:y)": [
        "function",
        "invalid_value_component",
        18,
        23,
      ],
      "if(supports(x:):x;else:y)": [
        "declaration",
        "missing_value_component",
        14,
        14,
      ],
      "if(media(only):x;else:y)": [
        "media_query",
        "missing_value_component",
        13,
        13,
      ],
    })) {
      const root = parser.parse(
        `${prefix}${value};z:1${language === css ? "}" : ""}`,
      ).rootNode;
      assert.equal(root.hasError, false, value);
      assert.deepEqual(issueRanges(root, prefix.length), [expected], value);
      assert.equal(root.descendantsOfType("invalid_syntax").length, 1, value);
      assert.equal(
        root.descendantsOfType("declaration").at(-1)?.text,
        "z:1",
        value,
      );
      if (value !== "if()")
        assert.equal(
          root.descendantsOfType("if_branch").at(-1)?.text,
          "else:y",
          value,
        );
    }
    const input = `${prefix}if(else`;
    const root = parser.parse(input).rootNode;
    assert.deepEqual(issueRanges(root), [
      ["if_branch", "missing_colon", input.length, input.length],
      ["function", "missing_function_close", input.length, input.length],
      ...(language === css
        ? [["block", "missing_block_close", input.length, input.length]]
        : []),
    ]);
    assert.equal(
      root.descendantsOfType("incomplete_syntax").length,
      language === css ? 3 : 2,
    );
  }
});

test("media queries distinguish type modifiers, nested conditions, ranges and opaque extensions", () => {
  const source =
    "@M\\65 DIA only screen AND (20em <= width < 60em), not print, not ((color) or (aspect-ratio:16/9)), future(a,b), (x y){}";
  const root = createParser().parse(source).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(issueRanges(root), []);
  const queries = root.descendantsOfType("media_query");
  assert.deepEqual(
    queries.map((q) =>
      ["modifier", "type", "operator", "condition"].map(
        (field) => q.childForFieldName(field)?.text,
      ),
    ),
    [
      ["only", "screen", "AND", "(20em <= width < 60em)"],
      ["not", "print", undefined, undefined],
      [undefined, undefined, undefined, "not ((color) or (aspect-ratio:16/9))"],
      [undefined, undefined, undefined, "future(a,b)"],
      [undefined, undefined, undefined, "(x y)"],
    ],
  );
  const [feature] = root.descendantsOfType("media_feature");
  assert.equal(feature.childForFieldName("name")?.text, "width");
  assert.deepEqual(
    feature.childrenForFieldName("value").map((v) => v.text),
    ["20em", "60em"],
  );
  assert.deepEqual(
    feature
      .childrenForFieldName("operator")
      .map((op) => [op.text, op.isNamed, op.endIndex - op.startIndex]),
    [
      ["<=", false, 2],
      ["<", false, 1],
    ],
  );
  const [ratio] = root.descendantsOfType("ratio");
  assert.equal(ratio.childForFieldName("numerator")?.text, "16");
  assert.equal(ratio.childForFieldName("denominator")?.text, "9");
  assert.deepEqual(
    root.descendantsOfType("general_enclosed").map((n) => n.text),
    ["future(a,b)", "(x y)"],
  );
  assert.deepEqual(
    root
      .descendantsOfType("media_condition")
      .flatMap((n) => n.childrenForFieldName("operator").map((op) => op.text)),
    ["not", "or"],
  );
});

test("container names, size, style and scroll state tests preserve their own fields", () => {
  const source =
    "@CoNtAiNeR card, panel (width >= 10em) and StYle((--color: red) or (1 < --n <= 6)), not scroll-state((stuck: top) and (snapped: y)) {p{}}";
  const root = createParser().parse(source).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(issueRanges(root), []);
  const items = root.descendantsOfType("container_condition");
  assert.deepEqual(
    items.map((n) => [
      n.childForFieldName("name")?.text,
      n.childForFieldName("query")?.text,
    ]),
    [
      ["card", undefined],
      ["panel", "(width >= 10em) and StYle((--color: red) or (1 < --n <= 6))"],
      [undefined, "not scroll-state((stuck: top) and (snapped: y))"],
    ],
  );
  const features = root.descendantsOfType([
    "size_feature",
    "style_feature",
    "scroll_state_feature",
  ]);
  assert.deepEqual(
    features.map((n) => [
      n.type,
      n.childForFieldName("name")?.text,
      n.childrenForFieldName("value").map((v) => v.text),
      n.childrenForFieldName("operator").map((v) => v.text),
    ]),
    [
      ["size_feature", "width", ["10em"], [">="]],
      ["style_feature", "--color", ["red"], []],
      ["style_feature", undefined, ["1", "--n", "6"], ["<", "<="]],
      ["scroll_state_feature", "stuck", ["top"], []],
      ["scroll_state_feature", "snapped", ["y"], []],
    ],
  );
  assert.deepEqual(
    root
      .descendantsOfType(["style_query", "scroll_state_query"])
      .flatMap((n) => n.childrenForFieldName("operator").map((op) => op.text)),
    ["or", "and"],
  );
});

test("custom media definitions keep extension names, literals and lists without resolving references", () => {
  const root = createParser().parse(
    "@custom-media --x true;@custom-media --y FaLsE;@custom-media --empty;@custom-media --a (--a), print;@media (--unknown){}",
  ).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(issueRanges(root), []);
  const preludes = root.descendantsOfType("at_rule_prelude");
  assert.deepEqual(
    preludes.map((n) => [
      n.childForFieldName("name")?.text,
      n.childForFieldName("value")?.text,
      n.descendantsOfType("media_query").map((q) => q.text),
    ]),
    [
      ["--x", "true", []],
      ["--y", "FaLsE", []],
      ["--empty", undefined, []],
      ["--a", undefined, ["(--a)", "print"]],
      [undefined, undefined, ["(--unknown)"]],
    ],
  );
});

test("malformed container and custom media conditions retain the next rule and exact issue ranges", () => {
  const parser = createParser();
  for (const [source, expected] of Object.entries({
    "@container {}": [["at_rule", "missing_rule_prelude", 11, 11]],
    "@container (x),, aside{}": [
      ["at_rule_prelude", "missing_prelude_component", 15, 15],
    ],
    "@container none (x), aside{}": [
      ["container_condition", "invalid_prelude_component", 11, 15],
    ],
    "@container style(1 < --n >= 4){}": [
      ["style_feature", "invalid_prelude_component", 25, 27],
    ],
    "@container style(--x >){}": [["style_feature", "missing_operand", 22, 22]],
    "@container scroll-state(a b){}": [
      ["function", "invalid_value_component", 24, 27],
    ],
    "@custom-media not-dashed false;": [
      ["at_rule_prelude", "invalid_prelude_component", 14, 24],
    ],
    "@custom-media --x true {}": [["at_rule", "unexpected_rule_block", 23, 25]],
    "@media (--x: 1), (2 < --x < 3), print{}": [
      ["media_feature", "invalid_prelude_component", 8, 11],
      ["media_feature", "invalid_prelude_component", 22, 25],
    ],
  })) {
    const root = parser.parse(`${source}q{}`).rootNode;
    assert.equal(root.hasError, false, source);
    assert.deepEqual(issueRanges(root), expected, source);
    assert.ok(
      root
        .descendantsOfType("syntax_issue")
        .every((n) => n.firstNamedChild?.type === "invalid_syntax"),
    );
    assert.equal(root.lastNamedChild?.text, "q{}");
  }
  const end = parser.parse("@container style(--x: red) and").rootNode;
  assert.deepEqual(issueRanges(end), [
    ["container_query", "missing_condition", 30, 30],
    ["at_rule", "missing_rule_block", 30, 30],
  ]);
  assert.equal(end.descendantsOfType("incomplete_syntax").length, 2);
});

test("named support conditions preserve their mixed bodies independently of declaration and selector tests", () => {
  const root = createParser().parse(
    "@supports-condition --test {display:grid; &{} @container card{}} @supports (--unresolved) and (color:var(--x, red) !IMPORTANT) and SeL\\65 ctor(svg|a:hover > b::before) {p{}}",
  ).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(issueRanges(root), []);
  const [definition, rule] = root.namedChildren;
  assert.equal(
    definition.childForFieldName("prelude")?.childForFieldName("name")?.text,
    "--test",
  );
  assert.deepEqual(
    definition
      .childForFieldName("body")
      ?.namedChildren.map((n) => [n.type, n.text]),
    [
      ["declaration", "display:grid"],
      ["style_rule", "&{}"],
      ["at_rule", "@container card{}"],
    ],
  );
  const [condition] = rule.descendantsOfType("supports_condition");
  const [ref, decl, selector] = condition.childrenForFieldName("operand");
  assert.equal(ref.childForFieldName("reference")?.text, "--unresolved");
  assert.equal(decl.firstNamedChild?.type, "declaration");
  assert.equal(
    decl.firstNamedChild?.childForFieldName("value")?.text,
    "var(--x, red)",
  );
  assert.equal(
    decl.firstNamedChild?.childForFieldName("priority")?.text,
    "!IMPORTANT",
  );
  assert.equal(
    selector.childForFieldName("argument")?.type,
    "complex_selector",
  );
  assert.equal(
    selector.childForFieldName("argument")?.text,
    "svg|a:hover > b::before",
  );
  assert.deepEqual(
    rule.descendantsOfType("selector_list").map((n) => n.text),
    ["p"],
  );
});

test("support feature functions keep their argument types and leave future syntax enclosed", () => {
  const root = createParser().parse(
    "@supports font-tech(color-COLRv1) or font-format(WOFF2) or font-format('Future') or at-rule(@custom) or future(x) or (x:y z;) or (x: y !bad) or (x:y z!important a){}",
  ).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(issueRanges(root), []);
  const [condition] = root.descendantsOfType("supports_condition");
  assert.deepEqual(
    condition.childrenForFieldName("operand").map((n) => {
      const arg = n.childForFieldName("argument");
      return [n.type, arg?.type, arg?.text ?? n.text];
    }),
    [
      ["function", "identifier", "color-COLRv1"],
      ["function", "identifier", "WOFF2"],
      ["function", "string", "'Future'"],
      ["function", "at_keyword", "@custom"],
      ["general_enclosed", undefined, "future(x)"],
      ["general_enclosed", undefined, "(x:y z;)"],
      ["general_enclosed", undefined, "(x: y !bad)"],
      ["general_enclosed", undefined, "(x:y z!important a)"],
    ],
  );
});

test("supports errors distinguish missing conditions, extra selectors and incomplete input", () => {
  const parser = createParser();
  for (const [source, expected] of Object.entries({
    "@supports {}": [["at_rule", "missing_rule_prelude", 10, 10]],
    "@supports-condition xx {}": [
      ["at_rule_prelude", "invalid_prelude_component", 20, 22],
    ],
    "@supports (display:grid) and {}": [
      ["supports_condition", "missing_condition", 29, 29],
    ],
    "@supports selector(){}": [["function", "missing_selector", 19, 19]],
    "@supports selector(a:hover, .b){}": [
      ["function", "invalid_value_component", 26, 30],
    ],
    "@supports (x:y), (a:b){}": [
      ["at_rule_prelude", "invalid_prelude_component", 15, 16],
    ],
    "@supports font-tech(variations, x){}": [
      ["function", "invalid_value_component", 30, 33],
    ],
  })) {
    const root = parser.parse(`${source}q{}`).rootNode;
    assert.equal(root.hasError, false, source);
    assert.deepEqual(issueRanges(root), expected, source);
    assert.ok(
      root
        .descendantsOfType("syntax_issue")
        .every((n) => n.firstNamedChild?.type === "invalid_syntax"),
    );
    assert.equal(root.lastNamedChild?.text, "q{}");
  }
  const end = parser.parse("@supports selector(a:").rootNode;
  assert.deepEqual(issueRanges(end), [
    ["pseudo_class_selector", "missing_identifier", 21, 21],
    ["function", "missing_function_close", 21, 21],
    ["at_rule", "missing_rule_block", 21, 21],
  ]);
  assert.equal(end.descendantsOfType("incomplete_syntax").length, 3);
});

test("conditional chains preserve each at-rule, comment, feature and declaration test", () => {
  const root = createParser().parse(
    "@WhEn media(1em < width <= 20em) and supports(display:grid) {a{}} /**/ @El\\73 e not media(color) {b{}} @else {c{}}",
  ).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(issueRanges(root), []);
  assert.deepEqual(
    root.namedChildren.map((n) => n.type),
    ["at_rule", "comment", "at_rule", "at_rule"],
  );
  const [when, , alternative, last] = root.namedChildren;
  const [condition] = when.descendantsOfType("when_condition");
  assert.equal(condition.childForFieldName("operator")?.text, "and");
  assert.deepEqual(
    condition.childrenForFieldName("operand").map((fn) => {
      const arg = fn.childForFieldName("argument");
      return [arg?.type, arg?.text, arg?.childForFieldName("name")?.text];
    }),
    [
      ["media_feature", "1em < width <= 20em", "width"],
      ["declaration", "display:grid", "display"],
    ],
  );
  assert.equal(
    alternative.childForFieldName("prelude")?.text,
    "not media(color)",
  );
  assert.equal(last.childForFieldName("prelude"), null);
  assert.deepEqual(
    root.descendantsOfType("selector_list").map((s) => s.text),
    ["a", "b", "c"],
  );
});

test("only consecutive conditional rules admit else and preserve the surrounding body grammar", () => {
  const parser = createParser();
  for (const input of [
    "@media print{} /*a*/ @else{} @else media(color){}",
    "@scope{@supports (x:y){} @else{>a{}}}",
    "a{@container layout{}@else{q:y}}",
    "@function --f(){@when media(color){}@else{result:2}}",
    "@supports-condition --p{color:red} @else{}",
  ]) {
    const root = parser.parse(input).rootNode;
    assert.equal(root.hasError, false, input);
    assert.deepEqual(issueRanges(root), [], input);
    assert.ok(
      root
        .descendantsOfType("at_rule")
        .some((r) => r.childForFieldName("name")?.text === "@else"),
      input,
    );
  }
  for (const [source, expected] of Object.entries({
    "@else{}": [["stylesheet", "disallowed_rule", 0, 7]],
    "@media print{} x{} @else {b{}}": [
      ["stylesheet", "disallowed_rule", 19, 30],
    ],
    "a{@media{};@else{q:y}}": [["block", "disallowed_rule", 11, 21]],
    "a{@media{}q:y;@else{z:0}}": [["block", "disallowed_rule", 14, 24]],
    "@when media(x); @else{}": [
      ["at_rule", "missing_rule_block", 14, 14],
      ["stylesheet", "disallowed_rule", 16, 23],
    ],
    "@when {}": [["at_rule", "missing_rule_prelude", 6, 6]],
    "@when media((x)) {}": [["function", "invalid_value_component", 12, 15]],
    "@when media(10px < width <= 20px) and {}": [
      ["when_condition", "missing_condition", 38, 38],
    ],
  })) {
    const root = parser.parse(`${source}q{}`).rootNode;
    assert.equal(root.hasError, false, source);
    assert.deepEqual(issueRanges(root), expected, source);
    for (const issue of root.descendantsOfType("disallowed_rule")) {
      assert.equal(issue.firstNamedChild?.type, "at_rule");
      assert.equal(issue.firstNamedChild?.text, issue.text);
    }
    assert.equal(root.lastNamedChild?.text, "q{}");
  }
  const end = parser.parse("@when media(x){}@else supports(a:b) and").rootNode;
  assert.deepEqual(issueRanges(end), [
    ["when_condition", "missing_condition", 39, 39],
    ["at_rule", "missing_rule_block", 39, 39],
  ]);
  assert.equal(end.descendantsOfType("incomplete_syntax").length, 2);
});

test("a feature prefix with a nonmatching suffix keeps the full extension and subsequent comparisons", () => {
  const source =
    "@media (width < = 2em), (1/2 < width > 3), (x: 16/foo), (x:calc(1px) extra), (1/2 < aspect-ratio <= 4/3), (width >= 10em) {p{}}";
  const root = createParser().parse(source).rootNode;
  assert.equal(root.hasError, false);
  assert.deepEqual(issueRanges(root), []);
  assert.deepEqual(
    root.descendantsOfType("general_enclosed").map((n) => n.text),
    [
      "(width < = 2em)",
      "(1/2 < width > 3)",
      "(x: 16/foo)",
      "(x:calc(1px) extra)",
    ],
  );
  assert.deepEqual(
    root
      .descendantsOfType("media_feature")
      .map((n) => n.childForFieldName("name")?.text),
    ["aspect-ratio", "width"],
  );
  assert.deepEqual(
    root.descendantsOfType("ratio").map((n) => n.text),
    ["1/2", "4/3"],
  );
});

test("media condition errors keep their own location and the following query and rule", () => {
  const parser = createParser();
  for (const { query, owner, reason, part } of [
    {
      query: "(a) and (b) o\\72  (c)",
      owner: "media_condition",
      reason: "unexpected_logical_operator",
      part: "o\\72 ",
    },
    {
      query: "(a) or (b) and (c)",
      owner: "media_condition",
      reason: "unexpected_logical_operator",
      part: "and",
    },
    {
      query: "screen and (a) or (b)",
      owner: "media_condition",
      reason: "unexpected_logical_operator",
      part: "or",
    },
    {
      query: "screen or (b)",
      owner: "media_query",
      reason: "unexpected_logical_operator",
      part: "or",
    },
    {
      query: "(height > )",
      owner: "media_feature",
      reason: "missing_operand",
      part: "",
    },
    {
      query: "(hover) and",
      owner: "media_condition",
      reason: "missing_condition",
      part: "",
    },
    {
      query: "only",
      owner: "media_query",
      reason: "missing_prelude_component",
      part: "",
    },
    {
      query: "only]",
      owner: "media_query",
      reason: "unexpected_closing_delimiter",
      part: "]",
    },
    {
      query: "layer",
      owner: "media_query",
      reason: "invalid_prelude_component",
      part: "layer",
    },
    {
      query: "",
      owner: "media_query_list",
      reason: "missing_prelude_component",
      part: "",
    },
  ]) {
    const source = `@media ${query}, print {p{}} q{}`;
    const root = parser.parse(source).rootNode;
    assert.equal(root.hasError, false, source);
    const start = part
      ? source.indexOf(part)
      : source.indexOf(reason === "missing_operand" ? ")" : ",");
    assert.deepEqual(
      issueRanges(root),
      [[owner, reason, start, start + part.length]],
      source,
    );
    assert.equal(
      root.descendantsOfType("syntax_issue")[0].firstNamedChild?.type,
      "invalid_syntax",
    );
    assert.equal(root.descendantsOfType("media_query").at(-1)?.text, "print");
    assert.deepEqual(
      root.descendantsOfType("style_rule").map((n) => n.text),
      ["p{}", "q{}"],
    );
  }
  const end = parser.parse("@media (a) and").rootNode;
  assert.deepEqual(issueRanges(end), [
    ["media_condition", "missing_condition", 14, 14],
    ["at_rule", "missing_rule_block", 14, 14],
  ]);
  assert.equal(end.descendantsOfType("invalid_syntax").length, 0);
});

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
    "a{q:-.5e+2p\\000078\r\ny 1e+ 2E2% 3\\%}",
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
      source: "a{x:var(--);y:var(color --x);z:var(,--fallback);w:f(--x)}",
      expected: [],
    },
    { source: "a{x:var(--x/**/y);y:var(--a --b)}", expected: ["--x", "--a"] },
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

test("var keeps each reference and localizes missing and invalid first arguments across both languages", () => {
  for (const language of [css, inline_css]) {
    const parser = createParser(language);
    for (const property of ["color", "--theme", "unicode-range"]) {
      for (const { value, references, issues } of [
        {
          value: "var()",
          references: [],
          issues: [["missing_variable_reference", 4, 4]],
        },
        {
          value: "var(,red)",
          references: [],
          issues: [["missing_variable_reference", 4, 4]],
        },
        {
          value: "var(color)",
          references: [],
          issues: [["invalid_variable_reference", 4, 9]],
        },
        { value: "var(--a,)", references: ["--a"], issues: [] },
        {
          value: "var(--a --b, var(--c, blue, red))",
          references: ["--a", "--c"],
          issues: [["invalid_variable_reference", 8, 11]],
        },
        {
          value: "var(--a/**/y)",
          references: ["--a"],
          issues: [["invalid_variable_reference", 11, 12]],
        },
        {
          value: "var(--x(), --y)",
          references: [],
          issues: [["invalid_variable_reference", 4, 9]],
        },
        {
          value: "var([a,b], var(--fallback))",
          references: ["--fallback"],
          issues: [["invalid_variable_reference", 4, 9]],
        },
      ]) {
        const prefix = `${language === css ? "a{" : ""}${property}:`;
        const source = `${prefix}${value};z:1${language === css ? "}" : ""}`;
        const root = parser.parse(source).rootNode;
        assert.equal(root.hasError, false, source);
        assert.deepEqual(
          root.descendantsOfType("declaration").map((node) => node.text),
          [`${property}:${value}`, "z:1"],
          source,
        );
        assert.deepEqual(
          root
            .descendantsOfType("function")
            .flatMap((fn) =>
              fn.childrenForFieldName("reference").map((node) => node.text),
            ),
          references,
          source,
        );
        assert.deepEqual(
          root.descendantsOfType("syntax_issue").map((issue) => {
            assert.equal(issue.parent?.type, "function", source);
            assert.equal(issue.firstNamedChild?.type, "invalid_syntax", source);
            return [
              issue.firstNamedChild.firstNamedChild?.type,
              issue.startIndex - prefix.length,
              issue.endIndex - prefix.length,
            ];
          }),
          issues,
          source,
        );
      }
    }
  }
});

test("attr keeps the written attribute, syntax and fallback without consulting a document", () => {
  for (const language of [css, inline_css]) {
    const parser = createParser(language);
    for (const property of ["width", "--x", "unicode-range"]) {
      const value = "attr(svg|x <length>+ | <percentage># | auto, var(--gap))";
      const source = `${language === css ? "a{" : ""}${property}:${value};z:1${language === css ? "}" : ""}`;
      const root = parser.parse(source).rootNode;
      assert.equal(root.hasError, false, source);
      assert.deepEqual(root.descendantsOfType("syntax_issue"), [], source);
      const [attr, fallback] = root.descendantsOfType("function");
      assert.equal(attr.text, value, source);
      assert.equal(attr.descendantsOfType("namespace_prefix")[0].text, "svg|");
      assert.equal(attr.childForFieldName("attribute")?.text, "x");
      const type = attr.childForFieldName("type");
      assert.equal(type?.type, "syntax_definition");
      assert.equal(type.text, "<length>+ | <percentage># | auto");
      assert.deepEqual(
        type.childrenForFieldName("operator").map((n) => n.text),
        ["|", "|"],
      );
      assert.deepEqual(
        type.namedChildren.map((n) => [
          n.type,
          n.childForFieldName("name")?.text,
          n.childForFieldName("keyword")?.text,
          n.childForFieldName("multiplier")?.text,
        ]),
        [
          ["syntax_component", "length", undefined, "+"],
          ["syntax_component", "percentage", undefined, "#"],
          ["syntax_component", undefined, "auto", undefined],
        ],
      );
      assert.equal(fallback.childForFieldName("reference")?.text, "--gap");
      assert.equal(root.descendantsOfType("declaration")[1].text, "z:1");
    }
  }
});

test("attr and random-item localize malformed arguments and retain options in source order", () => {
  for (const language of [css, inline_css]) {
    const parser = createParser(language);
    for (const { value, options = [], issues = [] } of [
      { value: "attr(x)" },
      { value: "attr(x *,)" },
      { value: "attr(x <l\\65 ngth>, auto)" },
      { value: "attr(x <length>/**/#)" },
      { value: "attr(x '<length>')" },
      { value: "attr(, blue)", issues: [["missing_value_component", ""]] },
      { value: "attr(svg|)", issues: [["missing_value_component", ""]] },
      {
        value: "attr(x <length> |)",
        issues: [["missing_value_component", ""]],
      },
      {
        value: "attr(x <length> | 2px)",
        issues: [["invalid_value_component", "2px"]],
      },
      {
        value: "attr(x <length> #)",
        issues: [["invalid_value_component", "#"]],
      },
      {
        value: "attr(x <length >)",
        issues: [["invalid_value_component", "<length >"]],
      },
      {
        value: "attr(x <transform-list>+)",
        issues: [["invalid_value_component", "+"]],
      },
      {
        value: "random-item(--x per-element,red,blue)",
        options: ["--x", "per-element"],
      },
      {
        value: "random-item(PER-ELEMENT --x,,)",
        options: ["PER-ELEMENT", "--x"],
      },
      { value: "random-item(--x,)", options: ["--x"] },
      { value: "random-item()", issues: [["missing_value_component", ""]] },
      {
        value: "random-item(--x)",
        options: ["--x"],
        issues: [["missing_value_component", ""]],
      },
      {
        value: "random-item(--x --y,red)",
        options: ["--x"],
        issues: [["invalid_value_component", "--y"]],
      },
    ]) {
      const source = `${language === css ? "a{" : ""}margin:${value}!important;z:1${language === css ? "}" : ""}`;
      const root = parser.parse(source).rootNode;
      assert.equal(root.hasError, false, source);
      const [first, next] = root.descendantsOfType("declaration");
      assert.equal(first.childForFieldName("priority")?.text, "!important");
      assert.equal(next.text, "z:1");
      const fn = first.descendantsOfType("function")[0];
      assert.equal(fn.text, value, source);
      assert.deepEqual(
        fn.childrenForFieldName("option").map((n) => n.text),
        options,
        source,
      );
      assert.deepEqual(
        root.descendantsOfType("syntax_issue").map((n) => {
          assert.equal(n.firstNamedChild?.type, "invalid_syntax", source);
          return [n.firstNamedChild.firstNamedChild?.type, n.text];
        }),
        issues,
        source,
      );
    }
  }
});

test("environment names, integer indices and inherited references stop at the first comma", () => {
  for (const language of [css, inline_css]) {
    const parser = createParser(language);
    for (const property of ["margin", "unicode-range", "--x"]) {
      for (const { value, ref, indices = [], issues = [] } of [
        {
          value: "env(viewport-segment-width 0 +1, var(--gap, red, blue))",
          ref: "viewport-segment-width",
          indices: ["0", "+1"],
        },
        { value: "E\\6e V(custom -1,)", ref: "custom", indices: ["-1"] },
        {
          value: "env(foo 1.5 2)",
          ref: "foo",
          indices: ["2"],
          issues: [["invalid_value_component", "1.5"]],
        },
        {
          value: "env(, 0)",
          ref: undefined,
          issues: [["missing_variable_reference", ""]],
        },
        {
          value: "env(default)",
          ref: undefined,
          issues: [["invalid_variable_reference", "default"]],
        },
        {
          value: "env(i\\6e herit)",
          ref: undefined,
          issues: [["invalid_variable_reference", "i\\6e herit"]],
        },
        { value: "inherit(--x,)", ref: "--x" },
        {
          value: "inherit(--x --y)",
          ref: "--x",
          issues: [["invalid_variable_reference", "--y"]],
        },
      ]) {
        const source = `${language === css ? "a{" : ""}${property}:${value}!important;--empty:;z:1${language === css ? "}" : ""}`;
        const root = parser.parse(source).rootNode;
        assert.equal(root.hasError, false, source);
        const [first, empty, next] = root.descendantsOfType("declaration");
        assert.equal(
          first.childForFieldName("priority")?.text,
          "!important",
          source,
        );
        assert.equal(empty.text, "--empty:", source);
        assert.equal(empty.childForFieldName("value"), null, source);
        assert.equal(next.text, "z:1", source);
        const fn = first.descendantsOfType("function")[0];
        assert.equal(fn.text, value, source);
        assert.equal(fn.childForFieldName("reference")?.text, ref, source);
        assert.deepEqual(
          fn.childrenForFieldName("index").map((n) => [n.type, n.text]),
          indices.map((n) => ["number", n]),
          source,
        );
        assert.deepEqual(
          root.descendantsOfType("syntax_issue").map((n) => {
            assert.equal(n.parent?.type, "function", source);
            assert.equal(n.firstNamedChild?.type, "invalid_syntax", source);
            return [n.firstNamedChild.firstNamedChild?.type, n.text];
          }),
          issues,
          source,
        );
      }
    }
  }
});

test("math functions preserve precedence, nested sums and operator fields without evaluating values", () => {
  for (const language of [css, inline_css]) {
    const parser = createParser(language);
    for (const [value, sums, products] of [
      ["calc(1px + -2% * 3 / +4 - 1em)", ["+", "-"], ["*", "/"]],
      ["C\\61 LC((1px + 2%) * max(1, 2))", ["+"], ["*"]],
      ["calc(1px /**/+/**/ 2s)", ["+"], []],
      ["calc(1px / 0)", [], ["/"]],
      ["calc(1e-4 * pi * -infinity)", [], ["*", "*"]],
      ["min(1px, 2px, 3em + 2%)", ["+"], []],
      ["clamp(none, 4px, none)", [], []],
      ["round(to-zero, 1px, 2px)", [], []],
      ["pow(2, 3)", [], []],
      ["log(2)", [], []],
    ]) {
      const source = `${language === css ? "a{" : ""}width:${value}${language === css ? "}" : ""}`;
      const root = parser.parse(source).rootNode;
      assert.equal(root.hasError, false, source);
      assert.deepEqual(root.descendantsOfType("syntax_issue"), [], source);
      assert.equal(root.descendantsOfType("function")[0].text, value, source);
      for (const [type, expected] of [
        ["calc_sum", sums],
        ["calc_product", products],
      ]) {
        const nodes = root.descendantsOfType(type);
        assert.ok(nodes.length, source);
        assert.deepEqual(
          nodes.flatMap((node) =>
            node.childrenForFieldName("operator").map((op) => op.text),
          ),
          expected,
          source,
        );
      }
    }
    for (const declaration of [
      "--x:calc(1px + )",
      "unknown:calc(1px + )",
      "width:calc(1px + var(--x))",
      "width:var(--x, calc(1px + ))",
    ]) {
      const source = language === css ? `a{${declaration}}` : declaration;
      const root = parser.parse(source).rootNode;
      assert.equal(root.hasError, false, source);
      assert.deepEqual(
        root.descendantsOfType(["calc_sum", "calc_product", "syntax_issue"]),
        [],
        source,
      );
      assert.equal(
        root.descendantsOfType("declaration")[0].text,
        declaration,
        source,
      );
    }
  }
});

test("math diagnostics identify the absent operand, spacing or extra component and preserve the next declaration", () => {
  for (const language of [css, inline_css]) {
    const parser = createParser(language);
    const prefix = language === css ? "a{width:" : "width:";
    for (const [value, issues] of [
      ["calc(1px + )", [["calc_product", "missing_operand", 11, ""]]],
      ["calc(1px /)", [["calc_product", "missing_operand", 10, ""]]],
      ["calc(2 + + 2)", [["calc_sum", "missing_operand", 9, ""]]],
      ["calc(1 * + 2)", [["calc_product", "missing_operand", 8, ""]]],
      ["calc(1px+ 2%)", [["calc_sum", "missing_operator_whitespace", 8, ""]]],
      [
        "calc(1px +(2%))",
        [["calc_sum", "missing_operator_whitespace", 10, ""]],
      ],
      [
        "calc(1px/**/+/**/2px)",
        [
          ["calc_sum", "missing_operator_whitespace", 12, ""],
          ["calc_sum", "missing_operator_whitespace", 13, ""],
        ],
      ],
      [
        "calc(1px +2%)",
        [["calc_product", "invalid_value_component", 9, "+2%"]],
      ],
      ["calc(1px, 2px)", [["function", "invalid_value_component", 8, ", 2px"]]],
      ["min(1px,)", [["calc_product", "missing_operand", 8, ""]]],
      ["clamp(1px, 2px)", [["function", "missing_value_component", 14, ""]]],
      ["round(up)", [["function", "missing_value_component", 8, ""]]],
      ["pow(1px)", [["function", "missing_value_component", 7, ""]]],
    ]) {
      const source = `${prefix}${value};z:1${language === css ? "}" : ""}`;
      const root = parser.parse(source).rootNode;
      assert.equal(root.hasError, false, source);
      assert.deepEqual(
        root.descendantsOfType("declaration").map((n) => n.text),
        [`width:${value}`, "z:1"],
        source,
      );
      assert.deepEqual(
        root.descendantsOfType("syntax_issue").map((node) => {
          assert.equal(node.firstNamedChild?.type, "invalid_syntax", source);
          return [
            node.parent?.type,
            node.firstNamedChild.firstNamedChild?.type,
            node.startIndex - prefix.length,
            node.text,
          ];
        }),
        issues,
        source,
      );
    }
    const root = parser.parse(`${prefix}calc(1px + `).rootNode;
    assert.equal(root.hasError, false);
    assert.deepEqual(root.descendantsOfType("invalid_syntax"), []);
    const operand = root.descendantsOfType("missing_operand")[0];
    assert.equal(operand.startIndex, root.endIndex);
    assert.equal(operand.endIndex, root.endIndex);
  }
});

test("width validates one size component only in property declarations", () => {
  for (const language of [css, inline_css]) {
    const parser = createParser(language);
    for (const { value, invalid = [] } of [
      { value: "auto" },
      { value: "stretc\\68" },
      { value: "min-content" },
      { value: "max-content" },
      { value: "contain" },
      { value: "FIT-CONTENT" },
      { value: "initial" },
      { value: "inherit" },
      { value: "unset" },
      { value: "revert" },
      { value: "revert-layer" },
      { value: "0" },
      { value: "-0.00E+1" },
      { value: "+.000" },
      { value: "-.5%" },
      { value: "1.2em" },
      { value: "3e+2Q" },
      { value: "4RcAp" },
      { value: "2dVi" },
      { value: "5cqmax" },
      { value: "1p\\78" },
      { value: "-2px" },
      { value: "fit-content(3em)" },
      { value: "3", invalid: ["3"] },
      { value: "0.1", invalid: ["0.1"] },
      { value: "2s", invalid: ["2s"] },
      { value: "2p", invalid: ["2p"] },
      { value: "red", invalid: ["red"] },
      { value: "'auto'", invalid: ["'auto'"] },
      { value: "1px 2%", invalid: ["2%"] },
      { value: "initial/**/,auto", invalid: [",", "auto"] },
      { value: "1px /*var(--a)*/ red", invalid: ["red"] },
      { value: "1px 'var(--a)'", invalid: ["'var(--a)'"] },
      { value: "1px f(--name)", invalid: ["f(--name)"] },
      { value: "1px v\\61 r(--x)" },
      { value: "1px f(var(--x))" },
      { value: "1px env(x)" },
      { value: "1px attr(x)" },
      { value: "1px --f()" },
      { value: "1px inherit(--x)" },
      { value: "1px if(else:2px)" },
      { value: "1px random-item(--x, 2px, 3px)" },
    ]) {
      const prefix = language === css ? "a{" : "";
      const name = "W\\69 DTH";
      const source = `${prefix}${name}:${value}!important;z:1${language === css ? "}" : ""}`;
      const root = parser.parse(source).rootNode;
      assert.equal(root.hasError, false, source);
      const [width, next] = root.descendantsOfType("declaration");
      assert.equal(next.text, "z:1", source);
      assert.equal(width.childForFieldName("name")?.text, name, source);
      assert.equal(width.childForFieldName("value")?.text, value, source);
      assert.equal(
        width.childForFieldName("priority")?.text,
        "!important",
        source,
      );
      assert.deepEqual(
        root.descendantsOfType("syntax_issue").map((issue) => {
          assert.equal(issue.parent?.type, "declaration_value", source);
          assert.equal(issue.firstNamedChild?.type, "invalid_syntax", source);
          assert.equal(
            issue.firstNamedChild.firstNamedChild?.type,
            "invalid_value_component",
            source,
          );
          return issue.text;
        }),
        invalid,
        source,
      );
    }
    for (const end of [";", "!important;", ""]) {
      const source = `${language === css ? "a{" : ""}width:${end}`;
      const issue = parser
        .parse(source)
        .rootNode.descendantsOfType("missing_value_component")[0];
      assert.equal(
        issue.parent?.type,
        end ? "invalid_syntax" : "incomplete_syntax",
        source,
      );
      assert.equal(
        issue.parent?.parent?.parent?.type,
        "declaration_value",
        source,
      );
      assert.equal(issue.startIndex, source.indexOf(":") + 1, source);
      assert.equal(issue.endIndex, issue.startIndex, source);
    }
  }
  const source =
    "@font-face{width:red} @function --f(){width:red} a{width:hover{} --width:red; width:red}";
  const tree = createParser().parse(source).rootNode;
  assert.equal(tree.hasError, false);
  assert.deepEqual(
    tree.descendantsOfType("syntax_issue").map((n) => n.startIndex),
    [source.lastIndexOf("red")],
  );
  assert.equal(
    tree.descendantsOfType("relative_selector_list")[0].text,
    "width:hover",
  );
});

test("width retains substitution syntax independently of the variable definition", () => {
  for (const language of [css, inline_css]) {
    const parser = createParser(language);
    const value = "red var(--x, 2px)";
    for (const definition of ["", "--x:10px;", "--x:red;", "--x:var(--x);"]) {
      const source = `${language === css ? "a{" : ""}${definition}width:${value}${language === css ? "}" : ""}`;
      const root = parser.parse(source).rootNode;
      assert.equal(root.hasError, false, source);
      assert.deepEqual(root.descendantsOfType("syntax_issue"), [], source);
      const width = root
        .descendantsOfType("declaration")
        .at(-1)
        ?.childForFieldName("value");
      assert.equal(width?.text, value, source);
      assert.deepEqual(
        width.namedChildren.map((node) => [
          node.type,
          node.childForFieldName("reference")?.text,
        ]),
        [
          ["identifier", undefined],
          ["function", "--x"],
        ],
        source,
      );
    }
  }
});

test("unfinished CSS spellings retain the written range until an EOF append completes them", () => {
  const parser = createParser();
  for (const [prefix, fragment, suffix, reason] of [
    ["a{width:attr(data-size ", "<leng", "th>)}", "invalid_value_component"],
    ["a{width:", "2p", "x}", "invalid_value_component"],
    ["a{width:", "2", "%}", "invalid_value_component"],
    ["a{width:", "au", "to}", "invalid_value_component"],
    ["a{x:var(", "-", "-x)}", "invalid_variable_reference"],
    ["a{x:var(", "--", "x)}", "invalid_variable_reference"],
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
    const root = parser.parse("q:😀\ud800", null, { bufferSize }).rootNode;
    assert.deepEqual(root.descendantsOfType("syntax_issue"), []);
    assert.deepEqual(
      root
        .descendantsOfType("declaration_value")
        .map((node) => [node.startIndex, node.endIndex]),
      [[2, 5]],
    );
  }
});
