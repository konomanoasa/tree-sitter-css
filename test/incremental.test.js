import assert from "node:assert/strict";
import test from "node:test";
import { createParser, parseBytes } from "./support/parser.js";

function point(text, index) {
  const prefix = text.slice(0, index);
  return {
    row: prefix.split("\n").length - 1,
    column: index - prefix.lastIndexOf("\n") - 1,
  };
}

function publicTree(node) {
  if (node.isMissing) return [];
  const children = node.children.flatMap((child, index) =>
    publicTree(child).map((tree) => [node.fieldNameForChild(index), tree]),
  );
  if (node.isError) return children.map(([, tree]) => tree);
  return [
    [
      node.type,
      node.startIndex,
      node.endIndex,
      node.startPosition,
      node.endPosition,
      children,
    ],
  ];
}

for (const { name, initial, edits } of [
  {
    name: "editing language ranges distinguishes a quoted empty range, an empty item and an absent argument",
    initial: ':lang(en,""){}',
    edits: [
      { at: 9, from: '""', to: "", reasons: ["missing_language_range"] },
      { at: 6, from: "en,", to: "", reasons: ["missing_pseudo_argument"] },
      { at: 6, from: "", to: ",fr", reasons: ["missing_language_range"] },
      {
        at: 7,
        from: "",
        to: "42,",
        reasons: ["missing_language_range", "invalid_pseudo_argument"],
      },
      { at: 7, from: "42", to: "de", reasons: ["missing_language_range"] },
      { at: 6, from: "", to: "en", reasons: [] },
    ],
  },
  {
    name: "editing an nth-child formula distinguishes a leading of keyword from an ordinary identifier",
    initial: ":nth-child(2n of .x){}",
    edits: [
      { at: 11, from: "2n ", to: "", reasons: ["missing_pseudo_argument"] },
      { at: 13, from: "", to: "f", reasons: ["invalid_pseudo_argument"] },
      { at: 13, from: "f", to: "", reasons: ["missing_pseudo_argument"] },
      { at: 11, from: "", to: "odd ", reasons: [] },
    ],
  },
  {
    name: "editing an exponent switches between a number and a dimension",
    initial: "a{x:-1e+2px}",
    edits: [
      { at: 8, from: "2", to: "", reasons: [] },
      { at: 8, from: "", to: "2", reasons: [] },
      { at: 6, from: "", to: ".", reasons: [] },
      { at: 7, from: "", to: "5", reasons: [] },
    ],
  },
  {
    name: "renaming var and editing its first argument reclassifies the reference",
    initial: "a{x:var(--gap, --other)}",
    edits: [
      { at: 4, from: "var", to: "foo", reasons: [], references: [] },
      { at: 4, from: "foo", to: "VAR", reasons: [], references: ["--gap"] },
      { at: 13, from: ",", to: "", reasons: [], references: [] },
      { at: 13, from: "", to: ",", reasons: [], references: ["--gap"] },
      {
        at: 10,
        from: "g",
        to: "\\67 ",
        reasons: [],
        references: ["--\\67 ap"],
      },
    ],
  },
  {
    name: "joining a function name to its parenthesis and replacing its unit revise token boundaries",
    initial: "a{x:calc (10px)}",
    edits: [
      { at: 8, from: " ", to: "", reasons: [] },
      { at: 11, from: "px", to: "%", reasons: [] },
      { at: 11, from: "%", to: "\\70 x", reasons: [] },
      { at: 8, from: "", to: " ", reasons: [] },
    ],
  },
  {
    name: "quoting a URL after a pseudo colon turns its selector issue into a function",
    initial: 'a{x:url("q"){}y:1}',
    edits: [
      {
        at: 8,
        from: '"q"',
        to: "q",
        reasons: ["missing_identifier", "invalid_selector_token"],
        rules: ["a{x:url(q){}y:1}", "x:url(q){}"],
      },
      {
        at: 8,
        from: "q",
        to: '"q"',
        reasons: [],
        rules: ['a{x:url("q"){}y:1}', 'x:url("q"){}'],
      },
    ],
  },
  {
    name: "a block after a hash switches a declaration to a nested rule unless the name is custom",
    initial: "a{p:#x;y:0}",
    edits: [
      {
        at: 6,
        from: ";",
        to: "{}",
        reasons: ["missing_identifier"],
        rules: ["a{p:#x{}y:0}", "p:#x{}"],
      },
      { at: 2, from: "", to: "--", reasons: [], rules: ["a{--p:#x{}y:0}"] },
      {
        at: 2,
        from: "--",
        to: "",
        reasons: ["missing_identifier"],
        rules: ["a{p:#x{}y:0}", "p:#x{}"],
      },
      { at: 6, from: "{}", to: ";", reasons: [], rules: ["a{p:#x;y:0}"] },
    ],
  },
  {
    name: "restoring a comment between classes rejoins both names in the same compound",
    initial: ".a/**/.b{}",
    edits: [
      {
        at: 5,
        from: "",
        to: "/*",
        reasons: ["invalid_selector_token", "invalid_selector_token"],
      },
      { at: 5, from: "/*", to: "", reasons: [], rules: [".a/**/.b{}"] },
    ],
  },
  {
    name: "replacing an item terminator with a body changes a colonless declaration into a nested rule",
    initial: "a{ns|p.x;w:0}",
    edits: [
      {
        at: 8,
        from: ";",
        to: "{v:1}",
        reasons: [],
        rules: ["a{ns|p.x{v:1}w:0}", "ns|p.x{v:1}"],
      },
      {
        at: 8,
        from: "{v:1}",
        to: ";",
        reasons: ["missing_colon"],
        rules: ["a{ns|p.x;w:0}"],
      },
    ],
  },
  {
    name: "deleting and restoring a comment terminator changes ownership of the following rule",
    initial: "a{} /*x*/ b{}",
    edits: [
      {
        at: 7,
        from: "*/",
        to: "",
        reasons: ["missing_comment_close"],
        rules: ["a{}"],
      },
      { at: 7, from: "", to: "*/", reasons: [], rules: ["a{}", "b{}"] },
    ],
  },
  {
    name: "a missing colon and its repair preserve the next declaration",
    initial: "a{color: red; width:1px}",
    edits: [
      { at: 7, from: ":", to: "", reasons: ["missing_colon"] },
      { at: 7, from: "", to: ":", reasons: [] },
    ],
  },
  {
    name: "changing URL quotes and inserting a newline reclassifies the same value",
    initial: "a{x:url(x)}",
    edits: [
      { at: 8, from: "x", to: '"x"', reasons: [] },
      { at: 10, from: '"', to: "\n", reasons: ["missing_string_close"] },
      { at: 8, from: '"x\n', to: "x", reasons: [] },
    ],
  },
  {
    name: "appending after an important word revises priority and repairs the outer block",
    initial: "a{x:red !important",
    edits: [
      { at: 18, from: "", to: " x}", reasons: [] },
      { at: 18, from: " x", to: "", reasons: [] },
    ],
  },
  {
    name: "renaming a descriptor retokenizes its existing ranges in both directions",
    initial: "a{unicode-range:U+4??}",
    edits: [
      { at: 2, from: "unicode-range", to: "x", reasons: [], ranges: [] },
      { at: 2, from: "x", to: "UnIcOdE-RaNgE", reasons: [], ranges: ["U+4??"] },
    ],
  },
  {
    name: "appending an escaped code point repairs the existing CSS name and block",
    initial: "a{x:foo\\",
    edits: [
      { at: 8, from: "", to: "61}", reasons: [] },
      {
        at: 8,
        from: "61}",
        to: "",
        reasons: ["missing_escaped_code_point", "missing_block_close"],
      },
    ],
  },
  {
    name: "repairing a matcher and removing the first modifier transfers the field to the next one",
    initial: "[x^=y i s]{}",
    edits: [
      {
        at: 3,
        from: "=",
        to: "",
        reasons: [
          "missing_attribute_matcher_equals",
          "extra_attribute_modifier",
        ],
      },
      {
        at: 4,
        from: " i",
        to: "",
        reasons: ["missing_attribute_matcher_equals"],
      },
      { at: 3, from: "", to: "=", reasons: [] },
    ],
  },
  {
    name: "editing an attribute operand changes only its confirmed fields and issues",
    initial: "a[lang=en i]{}",
    edits: [
      { at: 10, from: "i", to: "z", reasons: ["invalid_attribute_modifier"] },
      { at: 7, from: "en z", to: "", reasons: ["missing_attribute_value"] },
      { at: 7, from: "", to: "fr S", reasons: [] },
    ],
  },
  {
    name: "a class inserted between a pseudo-element and its pseudo-class stays inside the forbidden argument",
    initial: ":is(::before:hover,.ok){}",
    edits: [
      {
        at: 12,
        from: "",
        to: ".x",
        reasons: ["disallowed_pseudo_element", "invalid_selector_token"],
      },
      { at: 12, from: ".x", to: "", reasons: ["disallowed_pseudo_element"] },
    ],
  },
  {
    name: "editing a qualified type name distinguishes a missing local name from a column combinator",
    initial: "ns|p{}",
    edits: [
      { at: 3, from: "p", to: "", reasons: ["missing_identifier"] },
      { at: 3, from: "", to: "|p", reasons: [] },
      { at: 3, from: "|", to: "", reasons: [] },
    ],
  },
  {
    name: "changing a group rule to an unknown rule resets nesting only inside its block",
    initial: "a{@media{@media{x:y}}z:0}",
    edits: [
      {
        at: 3,
        from: "media",
        to: "unknown",
        reasons: ["missing_rule_block"],
        rules: ["a{@unknown{@media{x:y}}z:0}", "x:y"],
      },
      {
        at: 3,
        from: "unknown",
        to: "media",
        reasons: [],
        rules: ["a{@media{@media{x:y}}z:0}"],
      },
    ],
  },
  {
    name: "removing and restoring a nested rule body preserves the following outer rule",
    initial: "a{.bad{}} p{}",
    edits: [
      {
        at: 6,
        from: "{}",
        to: "",
        reasons: ["missing_rule_block"],
        rules: ["a{.bad}", ".bad", "p{}"],
      },
      {
        at: 6,
        from: "",
        to: "{}",
        reasons: [],
        rules: ["a{.bad{}}", ".bad{}", "p{}"],
      },
    ],
  },
  {
    name: "breaking a CDO keeps adjacent invalid selector delimiters in one issue",
    initial: "<!--a{}-->",
    edits: [
      { at: 2, from: "-", to: "", reasons: ["invalid_selector_token"] },
      { at: 2, from: "", to: "-", reasons: [] },
    ],
  },
  {
    name: "finishing a selector list creates its style block",
    initial: "a,",
    edits: [
      { at: 2, from: "", to: " .b", reasons: ["missing_rule_block"] },
      { at: 5, from: "", to: "{}", reasons: [] },
    ],
  },
]) {
  test(name, () => {
    const parser = createParser();
    const reference = createParser();
    let source = initial;
    let tree = parser.parse(source);
    for (const { at, from, to, reasons, rules, ranges, references } of edits) {
      assert.equal(source.slice(at, at + from.length), from);
      const next = source.slice(0, at) + to + source.slice(at + from.length);
      tree.edit({
        startIndex: at,
        oldEndIndex: at + from.length,
        newEndIndex: at + to.length,
        startPosition: point(source, at),
        oldEndPosition: point(source, at + from.length),
        newEndPosition: point(next, at + to.length),
      });
      tree = parser.parse(next, tree);
      assert.deepEqual(
        publicTree(tree.rootNode),
        publicTree(reference.parse(next).rootNode),
        next,
      );
      assert.deepEqual(
        tree.rootNode
          .descendantsOfType("syntax_issue")
          .map((issue) => issue.firstNamedChild?.firstNamedChild?.type),
        reasons,
        next,
      );
      if (references)
        assert.deepEqual(
          tree.rootNode.descendantsOfType("function").flatMap((fn) => {
            const reference = fn.childForFieldName("reference");
            return reference ? [reference.text] : [];
          }),
          references,
        );
      if (ranges)
        assert.deepEqual(
          tree.rootNode
            .descendantsOfType("unicode_range")
            .map((node) => node.text),
          ranges,
        );
      if (rules)
        assert.deepEqual(
          tree.rootNode
            .descendantsOfType("style_rule")
            .map((rule) => rule.text),
          rules,
        );
      source = next;
    }
  });
}

test("editing a UTF-8 continuation byte updates name boundaries and matcher lookahead", () => {
  for (const [source, edit, editedBytes, detail] of [
    [
      "a{x:a\\qé}",
      "8 1 z",
      "a{x:a\\q\xc3z}",
      "(invalid_encoding [0, 7] - [0, 8]",
    ],
    ["a .\u00a0{}", "4 1 z", "a .\xc2z{}", "name: (identifier [0, 4] - [0, 5]"],
    [
      "[x^ é=v]{}",
      "5 1 ",
      "[x^ \xc3=v]{}",
      "operator: (attribute_matcher [0, 2] - [0, 6]",
    ],
  ]) {
    const tree = parseBytes(Buffer.from(source), edit);
    assert.equal(tree, parseBytes(Buffer.from(editedBytes, "latin1")));
    assert.ok(tree.includes(detail), source);
  }
});

test("editing a declaration in the middle of a long stylesheet preserves the neighboring rules", () => {
  const rule = ".card > p { width: calc(1px + 2%); &:hover { color: red } }\n";
  const ruleCount = 4096;
  const middle = Math.floor(ruleCount / 2);
  const column = rule.indexOf("1px");
  const offset = middle * rule.length + column;
  const source = rule.repeat(ruleCount);
  const next = `${source.slice(0, offset)}2${source.slice(offset + 1)}`;
  const parser = createParser();
  const tree = parser.parse(source);
  const position = { row: middle, column };
  const end = { row: middle, column: column + 1 };

  const check = (root, value) => {
    assert.equal(root.endIndex, source.length);
    assert.equal(root.hasError, false);
    assert.equal(root.namedChildCount, ruleCount);
    assert.equal(root.descendantsOfType("syntax_issue").length, 0);
    for (const [row, expected] of [
      [middle - 1, "1px"],
      [middle, value],
      [middle + 1, "1px"],
    ]) {
      const start = row * rule.length + column;
      const number = root.namedDescendantForIndex(start, start + 1).parent;
      assert.ok(number);
      assert.equal(number.type, "number");
      assert.equal(number.parent?.type, "dimension");
      assert.equal(number.parent.text, expected);
      assert.equal(number.parent.childForFieldName("unit")?.text, "px");
    }
  };

  check(tree.rootNode, "1px");
  tree.edit({
    startIndex: offset,
    oldEndIndex: offset + 1,
    newEndIndex: offset + 1,
    startPosition: position,
    oldEndPosition: end,
    newEndPosition: end,
  });
  check(parser.parse(next, tree).rootNode, "2px");
  check(createParser().parse(next).rootNode, "2px");
});
