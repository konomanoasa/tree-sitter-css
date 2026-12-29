import assert from "node:assert/strict";
import { test } from "node:test";
import { css, inline_css } from "@konomanoasa/tree-sitter-css";
import { createParser } from "./support/parser.js";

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
