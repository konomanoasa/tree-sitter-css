import assert from "node:assert/strict";
import { test } from "node:test";
import { inline_css } from "@konomanoasa/tree-sitter-css";
import { publicTree } from "./support/cst.js";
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
  const expectedTree = publicTree(parser.parse(source).rootNode);
  for (let bufferSize = 2; bufferSize <= source.length + 1; bufferSize++) {
    const root = parser.parse(source, null, { bufferSize }).rootNode;
    assert.deepEqual(
      publicTree(root),
      expectedTree,
      JSON.stringify({ source, bufferSize }),
    );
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
    "(invalid_pseudo_argument [0, 12] - [0, 15]",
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
