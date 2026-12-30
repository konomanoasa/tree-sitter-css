import assert from "node:assert/strict";
import { test } from "node:test";
import { css, inline_css } from "@konomanoasa/tree-sitter-css";
import { publicTree } from "./support/cst.js";
import { createParser, parseBytes } from "./support/parser.js";

function point(source, index) {
  const lines = source.slice(0, index).split("\n");
  return { row: lines.length - 1, column: lines.at(-1).length };
}

const pseudoUrlReasons = [
  "missing_identifier",
  "invalid_selector_token",
  "missing_url_close",
  "missing_rule_block",
];

for (const { name, language = css, initial, edits } of [
  {
    name: "scoped anchored queries retain relative selectors and later declarations through edits",
    initial:
      "@scope (.card){@container anchored(fallback: --fly flip-inline){>a{color:rgb(1 2 3);display:inline grid;transform:translate(1px,2px) rotate(30deg);z:0}}}",
    edits: [
      {
        startIndex: 80,
        remove: " 3",
        insert: "",
        reasons: ["missing_value_component"],
      },
      { startIndex: 80, remove: "", insert: " 3", reasons: [] },
      {
        startIndex: 128,
        remove: "2px",
        insert: "2s",
        reasons: ["invalid_value_component"],
      },
      { startIndex: 128, remove: "2s", insert: "2px", reasons: [] },
    ],
  },
  {
    name: "an attribute switches from generic to typed color syntax and back without sharing previous state",
    language: inline_css,
    initial: "other:rgb(1 2);display:inline grid;z:0",
    edits: [
      {
        startIndex: 0,
        remove: "other",
        insert: "color",
        reasons: ["missing_value_component"],
      },
      { startIndex: 13, remove: "", insert: " 3", reasons: [] },
      { startIndex: 0, remove: "color", insert: "other", reasons: [] },
      { startIndex: 13, remove: " 3", insert: "", reasons: [] },
    ],
  },
  ...[css, inline_css].map((language) => {
    const input = "transform:translate(1px,2px) rotate(90deg);z:0";
    const initial = language === css ? `a{${input}}` : input;
    const startIndex = initial.indexOf("2px");
    return {
      name: `${language === css ? "css" : "inline_css"} repairs the second translate argument without losing rotate`,
      language,
      initial,
      edits: [
        {
          startIndex,
          remove: "2px",
          insert: "",
          reasons: ["missing_value_component"],
        },
        { startIndex, remove: "", insert: "2px", reasons: [] },
      ],
    };
  }),
  ...[css, inline_css].map((language) => {
    const input = "animation:slide 200ms ease;z:0";
    const initial = language === css ? `a{${input}}` : input;
    const startIndex = initial.indexOf("200ms");
    return {
      name: `${language === css ? "css" : "inline_css"} repairs the duration of an animation`,
      language,
      initial,
      edits: [
        {
          startIndex,
          remove: "200ms",
          insert: "2px",
          reasons: ["invalid_value_component"],
        },
        { startIndex, remove: "2px", insert: "200ms", reasons: [] },
      ],
    };
  }),
  ...[css, inline_css].map((language) => {
    const input = "cursor:url(x), pointer;z:0";
    const initial = language === css ? `a{${input}}` : input;
    const startIndex = initial.indexOf("pointer");
    return {
      name: `${language === css ? "css" : "inline_css"} repairs a cursor fallback`,
      language,
      initial,
      edits: [
        {
          startIndex,
          remove: "pointer",
          insert: "",
          reasons: ["missing_value_component"],
        },
        { startIndex, remove: "", insert: "pointer", reasons: [] },
      ],
    };
  }),
  ...[css, inline_css].map((language) => {
    const input = "grid-template-columns:[a] repeat(2,minmax(0,1fr)) [b];z:0";
    const initial = language === css ? `a{${input}}` : input;
    const startIndex = initial.indexOf("1fr");
    return {
      name: `${language === css ? "css" : "inline_css"} repairs a missing maximum in a repeated track`,
      language,
      initial,
      edits: [
        {
          startIndex,
          remove: "1fr",
          insert: "",
          reasons: ["missing_value_component"],
        },
        { startIndex, remove: "", insert: "1fr", reasons: [] },
      ],
    };
  }),
  ...[css, inline_css].map((language) => {
    const input = "display:inline grid;z:0";
    const initial = language === css ? `a{${input}}` : input;
    const startIndex = initial.indexOf("inline");
    return {
      name: `${language === css ? "css" : "inline_css"} replaces the inner display keyword`,
      language,
      initial,
      edits: [
        {
          startIndex,
          remove: "inline",
          insert: "flex",
          reasons: ["invalid_value_component"],
        },
        { startIndex, remove: "flex", insert: "inline", reasons: [] },
      ],
    };
  }),
  ...[css, inline_css].map((language) => {
    const input = "height:anchor-size(--a width,2px);z:0";
    const initial = language === css ? `a{${input}}` : input;
    const startIndex = initial.indexOf("width");
    return {
      name: `${language === css ? "css" : "inline_css"} repairs the axis in anchor-size`,
      language,
      initial,
      edits: [
        {
          startIndex,
          remove: "width",
          insert: "inline-size",
          reasons: ["invalid_value_component"],
        },
        { startIndex, remove: "inline-size", insert: "width", reasons: [] },
      ],
    };
  }),
  ...[css, inline_css].map((language) => {
    const input = "background:linear-gradient(rgb(1 2 3),red);z:0";
    const initial = language === css ? `a{${input}}` : input;
    const startIndex = initial.indexOf(" 3");
    return {
      name: `${language === css ? "css" : "inline_css"} repairs RGB components between color stops`,
      language,
      initial,
      edits: [
        {
          startIndex,
          remove: " 3",
          insert: "",
          reasons: ["missing_value_component"],
        },
        { startIndex, remove: "", insert: " 3", reasons: [] },
      ],
    };
  }),
  ...[css, inline_css].map((language) => {
    const input = "font:14px/1.5 serif;z:0";
    const initial = language === css ? `a{${input}}` : input;
    const startIndex = initial.indexOf("1.5");
    return {
      name: `${language === css ? "css" : "inline_css"} repairs the unit after font size`,
      language,
      initial,
      edits: [
        {
          startIndex,
          remove: "1.5",
          insert: "1s",
          reasons: ["invalid_value_component"],
        },
        { startIndex, remove: "1s", insert: "1.5", reasons: [] },
      ],
    };
  }),
  {
    name: "keyframe edits replace a range endpoint and repair a missing offset",
    initial: "@keyframes k{from,entry 50%{opacity:0}to{opacity:1}}",
    edits: [
      {
        startIndex: 13,
        remove: "from",
        insert: "nope",
        reasons: ["invalid_keyframe_selector"],
      },
      { startIndex: 13, remove: "nope", insert: "from", reasons: [] },
      {
        startIndex: 24,
        remove: "50%",
        insert: "",
        reasons: ["missing_keyframe_selector"],
      },
      { startIndex: 24, remove: "", insert: "50%", reasons: [] },
    ],
  },
  {
    name: "changing a feature block switches between one and many feature indices",
    initial: "@font-feature-values A{@swash{v:1 2}}",
    edits: [
      { startIndex: 24, remove: "swash", insert: "styleset", reasons: [] },
      {
        startIndex: 24,
        remove: "styleset",
        insert: "swash",
        reasons: ["invalid_value_component"],
      },
    ],
  },
  {
    name: "changing escaped type text reclassifies a registration without changing later custom declarations",
    initial: '@property --x{syntax:"<l\\65 ngth>+"}a{--x:red}',
    edits: [
      {
        startIndex: 26,
        remove: "5",
        insert: "6",
        reasons: [
          "invalid_value_component",
          "invalid_value_component",
          "invalid_value_component",
        ],
      },
      { startIndex: 26, remove: "6", insert: "5", reasons: [] },
    ],
  },
  {
    name: "deleting a signature colon and restoring it preserves subsequent parameters",
    initial: "@function --f(--x:2px,--y){result:var(--x)}",
    edits: [
      {
        startIndex: 17,
        remove: ":",
        insert: " ",
        reasons: ["invalid_value_component"],
      },
      { startIndex: 17, remove: " ", insert: ":", reasons: [] },
    ],
  },
  {
    name: "turning a leading layer statement into a block changes the placement of later imports and namespaces",
    initial: '@layer reset; @import "x"; @namespace url(y);p{}',
    edits: [
      {
        startIndex: 12,
        remove: ";",
        insert: "{}",
        reasons: ["disallowed_rule", "disallowed_rule"],
        rules: ["p{}"],
      },
      {
        startIndex: 12,
        remove: "{}",
        insert: ";",
        reasons: [],
        rules: ["p{}"],
      },
      {
        startIndex: 27,
        remove: "",
        insert: "@layer x;",
        reasons: ["disallowed_rule"],
      },
      { startIndex: 27, remove: "@layer x;", insert: "", reasons: [] },
    ],
  },
  {
    name: "the token after layer whitespace decides whether it separates segments or ends the name",
    initial: "@layer a /**/ ;",
    edits: [
      {
        startIndex: 14,
        remove: "",
        insert: ".b",
        reasons: ["unexpected_layer_whitespace", "unexpected_layer_whitespace"],
      },
      {
        startIndex: 15,
        remove: "b",
        insert: "2",
        reasons: ["invalid_prelude_component"],
      },
      {
        startIndex: 15,
        remove: "2",
        insert: "",
        reasons: [
          "unexpected_layer_whitespace",
          "unexpected_layer_whitespace",
          "missing_prelude_component",
        ],
      },
      { startIndex: 14, remove: ".", insert: "", reasons: [] },
    ],
  },
  {
    name: "import modifier edits preserve media queries and the following namespace",
    initial: '@import "x" layer(a.b) supports(x:y) screen;@namespace svg "y";',
    edits: [
      {
        startIndex: 20,
        remove: "b",
        insert: "",
        reasons: ["missing_prelude_component"],
      },
      { startIndex: 20, remove: "", insert: "b", reasons: [] },
      { startIndex: 32, remove: "x:y", insert: "(x:y) and (z:w)", reasons: [] },
      { startIndex: 32, remove: "(x:y) and (z:w)", insert: "x:y", reasons: [] },
      {
        startIndex: 37,
        remove: "",
        insert: "layer ",
        reasons: ["invalid_prelude_component"],
      },
      { startIndex: 37, remove: "layer ", insert: "", reasons: [] },
    ],
  },
  ...[css, inline_css].map((language) => {
    const input =
      "unicode-range:if(media(print) and supports(selector(a b)):U+1;else:U+2);y:0";
    const initial = language === css ? `a{${input}}` : input;
    const colon = initial.indexOf(":U");
    const semi = initial.indexOf(";else");
    const property = initial.indexOf("unicode-range");
    return {
      name: `${language === css ? "css" : "inline_css"} restores if branches after delimiter edits and changes range tokenization with the property`,
      language,
      initial,
      edits: [
        {
          startIndex: colon,
          remove: ":",
          insert: "",
          reasons: ["missing_colon"],
          ranges: ["U+1", "U+2"],
        },
        { startIndex: colon, remove: "", insert: ":", reasons: [] },
        {
          startIndex: semi,
          remove: "",
          insert: ";",
          reasons: ["missing_condition"],
        },
        { startIndex: semi, remove: ";", insert: "", reasons: [] },
        {
          startIndex: property,
          remove: "unicode-range",
          insert: "x",
          reasons: [],
          ranges: [],
        },
        {
          startIndex: property,
          remove: "x",
          insert: "unicode-range",
          reasons: [],
          ranges: ["U+1", "U+2"],
        },
      ],
    };
  }),
  {
    name: "the end of a supports declaration decides whether important is a priority",
    initial: "@supports (x:y z !important) {p{}}",
    edits: [
      { startIndex: 27, remove: "", insert: " extra", reasons: [] },
      { startIndex: 27, remove: " extra", insert: "", reasons: [] },
    ],
  },
  {
    name: "changing the second comparator switches between an extension and a range",
    initial: "@media (1/2 < aspect-ratio <= 4/3),print {p{}}",
    edits: [
      { startIndex: 27, remove: "<=", insert: ">", reasons: [] },
      { startIndex: 27, remove: ">", insert: "<=", reasons: [] },
    ],
  },
  {
    name: "a cut else at EOF keeps its reading behind reused rules",
    initial: "@function --f(){@media x{}@media x{}@e",
    edits: [
      {
        startIndex: 16,
        remove: "",
        insert: ";",
        reasons: ["disallowed_rule", "missing_block_close"],
      },
      {
        startIndex: 39,
        remove: "",
        insert: "l",
        reasons: ["disallowed_rule", "missing_block_close"],
      },
    ],
  },
  {
    name: "inserting an intervening rule detaches the following else chain until the rule is removed",
    initial: "@when media(x){}/*a*/@else{}@else{p{}}q{}",
    edits: [
      {
        startIndex: 16,
        remove: "",
        insert: "a{}",
        reasons: ["disallowed_rule", "disallowed_rule"],
      },
      { startIndex: 16, remove: "a{}", insert: "", reasons: [] },
      {
        startIndex: 1,
        remove: "when",
        insert: "unknown",
        reasons: ["disallowed_rule", "disallowed_rule"],
      },
      { startIndex: 1, remove: "unknown", insert: "when", reasons: [] },
    ],
  },
  {
    name: "changing a support reference to a declaration and editing a selector argument restores the same condition",
    initial: "@supports (--a) and selector(a:hover){p{}}",
    edits: [
      { startIndex: 14, remove: "", insert: ":1", reasons: [] },
      { startIndex: 14, remove: ":1", insert: "", reasons: [] },
      {
        startIndex: 36,
        remove: "",
        insert: ", b",
        reasons: ["invalid_value_component"],
      },
      { startIndex: 36, remove: ", b", insert: "", reasons: [] },
      {
        startIndex: 20,
        remove: "selector(a:hover)",
        insert: "",
        reasons: ["missing_condition"],
      },
      { startIndex: 20, remove: "", insert: "selector(a:hover)", reasons: [] },
    ],
  },
  {
    name: "editing a container name and a style range retains a following named condition",
    initial: "@container card style(3 < --n <= 7),aside{p{}}",
    edits: [
      {
        startIndex: 11,
        remove: "card",
        insert: "none",
        reasons: ["invalid_prelude_component"],
      },
      { startIndex: 11, remove: "none", insert: "card", reasons: [] },
      {
        startIndex: 30,
        remove: "<=",
        insert: ">",
        reasons: ["invalid_prelude_component"],
      },
      { startIndex: 30, remove: ">", insert: "<=", reasons: [] },
    ],
  },
  {
    name: "switching a custom media definition between a literal and a query preserves its reference",
    initial: "@custom-media --x true;@media (--x){}",
    edits: [
      {
        startIndex: 18,
        remove: "true",
        insert: "(width > )",
        reasons: ["missing_operand"],
      },
      {
        startIndex: 18,
        remove: "(width > )",
        insert: "(width > 1em)",
        reasons: [],
      },
      { startIndex: 18, remove: "(width > 1em)", insert: "true", reasons: [] },
    ],
  },
  {
    name: "changing a media comparison and logical operator retains the second query",
    initial: "@media (width>=1px) and (a) and (b),print {p{}}",
    edits: [
      { startIndex: 14, remove: "=", insert: "", reasons: [] },
      { startIndex: 14, remove: "", insert: "=", reasons: [] },
      {
        startIndex: 28,
        remove: "and",
        insert: "or",
        reasons: ["unexpected_logical_operator"],
      },
      { startIndex: 28, remove: "or", insert: "and", reasons: [] },
      {
        startIndex: 32,
        remove: "(b)",
        insert: "",
        reasons: ["missing_condition"],
      },
      { startIndex: 32, remove: "", insert: "(b)", reasons: [] },
    ],
  },
  ...[css, inline_css].map((language) => {
    const startIndex = language === css ? 2 : 0;
    return {
      name: `${language === css ? "css" : "inline_css"} edits a type multiplier and changes the attribute function name`,
      language,
      initial: `${language === css ? "a{" : ""}q:attr(a <length>#);z:1${language === css ? "}" : ""}`,
      edits: [
        {
          startIndex: startIndex + 17,
          remove: "",
          insert: " ",
          reasons: ["invalid_value_component"],
        },
        {
          startIndex: startIndex + 2,
          remove: "attr",
          insert: "f",
          reasons: [],
        },
        {
          startIndex: startIndex + 2,
          remove: "f",
          insert: "attr",
          reasons: ["invalid_value_component"],
        },
        { startIndex: startIndex + 17, remove: " ", insert: "", reasons: [] },
        {
          startIndex: startIndex + 16,
          remove: ">",
          insert: "",
          reasons: ["invalid_value_component"],
        },
        { startIndex: startIndex + 16, remove: "", insert: ">", reasons: [] },
      ],
    };
  }),
  ...[css, inline_css].map((language) => {
    const startIndex = language === css ? 4 : 2;
    return {
      name: `${language === css ? "css" : "inline_css"} reclassifies an index when switching between env and inherit`,
      language,
      initial: `${language === css ? "a{" : ""}x:env(--x 2,0);z:1${language === css ? "}" : ""}`,
      edits: [
        {
          startIndex: startIndex + 9,
          remove: "",
          insert: ".5",
          reasons: ["invalid_value_component"],
          references: ["--x"],
        },
        {
          startIndex: startIndex + 9,
          remove: ".5",
          insert: "",
          reasons: [],
          references: ["--x"],
        },
        {
          startIndex,
          remove: "env",
          insert: "inherit",
          reasons: ["invalid_variable_reference"],
          references: ["--x"],
        },
        {
          startIndex,
          remove: "inherit",
          insert: "env",
          reasons: [],
          references: ["--x"],
        },
      ],
    };
  }),
  ...[css, inline_css].map((language) => {
    const startIndex = language === css ? 2 : 0;
    const term = startIndex + 17;
    return {
      name: `${language === css ? "css" : "inline_css"} switches between a calculation and an arbitrary component list`,
      language,
      initial: `${language === css ? "a{" : ""}width:calc(1px + 2%);z:1${language === css ? "}" : ""}`,
      edits: [
        {
          startIndex: term,
          remove: "2%",
          insert: "",
          reasons: ["missing_operand"],
        },
        { startIndex, remove: "width", insert: "--x", reasons: [] },
        {
          startIndex,
          remove: "--x",
          insert: "width",
          reasons: ["missing_operand"],
        },
        {
          startIndex: term,
          remove: "",
          insert: "var(--x)",
          reasons: [],
          references: ["--x"],
        },
        { startIndex: term, remove: "var(--x)", insert: "2%", reasons: [] },
        {
          startIndex: term - 1,
          remove: " ",
          insert: "",
          reasons: ["invalid_value_component"],
        },
        { startIndex: term - 1, remove: "", insert: " ", reasons: [] },
        {
          startIndex: term - 3,
          remove: " ",
          insert: "",
          reasons: ["missing_operator_whitespace"],
        },
        { startIndex: term - 3, remove: "", insert: " ", reasons: [] },
      ],
    };
  }),
  ...[css, inline_css].map((language) => {
    const prefix = language === css ? "a{" : "";
    const startIndex = prefix.length + 6;
    return {
      name: `${language === css ? "css" : "inline_css"} updates width diagnostics when a substitution enters or leaves the value`,
      language,
      initial: `${prefix}width:1s;z:1${language === css ? "}" : ""}`,
      edits: [
        {
          startIndex: startIndex + 2,
          remove: "",
          insert: " var(--x)",
          reasons: [],
          references: ["--x"],
        },
        {
          startIndex: startIndex + 3,
          remove: "var",
          insert: "fn",
          reasons: ["invalid_value_component", "invalid_value_component"],
          references: [],
        },
        {
          startIndex: startIndex + 2,
          remove: " fn(--x)",
          insert: "",
          reasons: ["invalid_value_component"],
        },
        {
          startIndex,
          remove: "1s",
          insert: "",
          reasons: ["missing_value_component"],
        },
        { startIndex, remove: "", insert: "1px", reasons: [] },
      ],
    };
  }),
  {
    name: "inline_css repairs a stray brace and reclassifies a rule when its body is removed",
    language: inline_css,
    initial: "a:x;color:red",
    edits: [
      {
        startIndex: 3,
        remove: "",
        insert: "}",
        reasons: ["unexpected_closing_delimiter"],
      },
      {
        startIndex: 3,
        remove: "}",
        insert: "{}",
        reasons: ["disallowed_rule"],
      },
      { startIndex: 3, remove: "{}", insert: "", reasons: [] },
      {
        startIndex: 0,
        remove: "a",
        insert: "",
        reasons: ["missing_property_name"],
      },
      { startIndex: 0, remove: "", insert: "a", reasons: [] },
    ],
  },
  {
    name: "inline_css recovers following declarations after closing a string and a comment",
    language: inline_css,
    initial: 'q:"a";v:0',
    edits: [
      {
        startIndex: 4,
        remove: '"',
        insert: "",
        reasons: ["missing_string_close"],
      },
      {
        startIndex: 4,
        remove: "",
        insert: '"/*',
        reasons: ["missing_comment_close"],
      },
      { startIndex: 7, remove: "", insert: "*/", reasons: [] },
    ],
  },
  {
    name: "inline_css completes a final hyphen into a declaration and a final slash into a comment",
    language: inline_css,
    initial: "-",
    edits: [
      { startIndex: 1, remove: "", insert: "a:b;", reasons: [] },
      {
        startIndex: 5,
        remove: "",
        insert: "/",
        reasons: ["invalid_declaration"],
      },
      { startIndex: 6, remove: "", insert: "**/", reasons: [] },
    ],
  },
  {
    name: "inline_css keeps a block value while a comment after its priority is unfinished",
    language: inline_css,
    initial: "q:{}!important",
    edits: [
      {
        startIndex: 14,
        remove: "",
        insert: "/",
        reasons: ["incomplete_priority"],
      },
      {
        startIndex: 15,
        remove: "",
        insert: ";",
        reasons: ["disallowed_rule", "invalid_declaration"],
      },
      { startIndex: 15, remove: ";", insert: "**/", reasons: [] },
    ],
  },
  {
    name: "editing comments keeps the missing class name at the dot until a name follows",
    initial: "./**/{}",
    edits: [
      {
        startIndex: 3,
        remove: "",
        insert: "long",
        reasons: ["missing_identifier"],
      },
      { startIndex: 9, remove: "", insert: "foo", reasons: [] },
      {
        startIndex: 9,
        remove: "foo",
        insert: "",
        reasons: ["missing_identifier"],
      },
      {
        startIndex: 9,
        remove: "{}",
        insert: "",
        reasons: ["missing_identifier", "missing_rule_block"],
      },
    ],
  },
  {
    name: "a number sign after a missing local name and a comment starts an ID selector when its name appears",
    initial: "|/**/#{}",
    edits: [
      {
        startIndex: 6,
        remove: "",
        insert: "a",
        reasons: ["missing_identifier"],
      },
      {
        startIndex: 6,
        remove: "a",
        insert: "",
        reasons: ["missing_identifier", "invalid_selector_token"],
      },
    ],
  },
  {
    name: "editing a URL after pseudo name comments retains separate diagnostic ranges",
    initial: "::/*x*//**/url(",
    edits: [
      { startIndex: 15, remove: "", insert: '"x"){}', reasons: [] },
      {
        startIndex: 15,
        remove: '"x"){}',
        insert: "",
        reasons: pseudoUrlReasons,
      },
      { startIndex: 4, remove: "x", insert: "", reasons: pseudoUrlReasons },
    ],
  },
  {
    name: "editing bars and the local name distinguishes a namespace prefix from a complete attribute matcher",
    initial: "[a|=x]{}",
    edits: [
      {
        startIndex: 3,
        remove: "",
        insert: "|",
        reasons: ["missing_identifier"],
      },
      {
        startIndex: 3,
        remove: "|",
        insert: "*",
        reasons: ["missing_identifier"],
      },
      { startIndex: 3, remove: "", insert: "b", reasons: [] },
      {
        startIndex: 3,
        remove: "b",
        insert: "",
        reasons: ["missing_identifier"],
      },
      { startIndex: 3, remove: "*", insert: "", reasons: [] },
    ],
  },
  {
    name: "editing a modifier switches a leading bar between a partial matcher and a namespace on a tie",
    initial: '[|"x"?]{}',
    edits: [
      {
        startIndex: 6,
        remove: "",
        insert: "a",
        reasons: [
          "missing_identifier",
          "missing_attribute_matcher_equals",
          "invalid_attribute_modifier",
        ],
      },
      {
        startIndex: 6,
        remove: "a",
        insert: "",
        reasons: [
          "invalid_attribute_name",
          "missing_attribute_matcher",
          "invalid_attribute_value",
        ],
      },
    ],
  },
  {
    name: "a wildcard prefix survives a partial matcher until the bar belongs to a complete matcher",
    initial: "[*|=x]{}",
    edits: [
      {
        startIndex: 3,
        remove: "=x",
        insert: "~",
        reasons: [
          "missing_identifier",
          "missing_attribute_matcher_equals",
          "missing_attribute_value",
        ],
      },
      {
        startIndex: 4,
        remove: "",
        insert: "=x",
        reasons: ["missing_identifier"],
      },
      {
        startIndex: 3,
        remove: "~",
        insert: "",
        reasons: ["invalid_attribute_name"],
      },
      {
        startIndex: 3,
        remove: "",
        insert: "/**/",
        reasons: ["invalid_attribute_name"],
      },
    ],
  },
  {
    name: "editing the pseudo prefix or appending a quote reclassifies an unfinished url",
    initial: ".url( ",
    edits: [
      { startIndex: 0, remove: ".", insert: ":", reasons: pseudoUrlReasons },
      { startIndex: 6, remove: "", insert: "x", reasons: pseudoUrlReasons },
      { startIndex: 6, remove: "x", insert: '"x"){}', reasons: [] },
      {
        startIndex: 6,
        remove: '"x"){}',
        insert: "",
        reasons: pseudoUrlReasons,
      },
      { startIndex: 0, remove: ":", insert: ".", reasons: pseudoUrlReasons },
    ],
  },
  {
    name: "edits beyond comments reclassify an nth sign and coefficient",
    initial: ":nth-child(+/**/nx",
    edits: [
      {
        startIndex: 17,
        remove: "x",
        insert: "",
        reasons: ["missing_function_close", "missing_rule_block"],
      },
      {
        startIndex: 17,
        remove: "",
        insert: "/**/+",
        reasons: [
          "invalid_pseudo_argument",
          "missing_function_close",
          "missing_rule_block",
        ],
      },
      {
        startIndex: 22,
        remove: "",
        insert: "){}",
        reasons: ["invalid_pseudo_argument"],
      },
      { startIndex: 22, remove: "", insert: "1", reasons: [] },
    ],
  },
  {
    name: "appending and removing an nth offset reclassifies the written prefix at EOF",
    initial: ":nth-child(2n+",
    edits: [
      {
        startIndex: 14,
        remove: "",
        insert: "){}",
        reasons: ["invalid_pseudo_argument"],
      },
      {
        startIndex: 14,
        remove: "){}",
        insert: "",
        reasons: [
          "invalid_pseudo_argument",
          "missing_function_close",
          "missing_rule_block",
        ],
      },
      { startIndex: 14, remove: "", insert: "1){}", reasons: [] },
    ],
  },
  {
    name: "editing an invalid hash after a namespaced type keeps the namespace and the recovery range",
    initial: "a v|b+6#1{}",
    edits: [
      {
        startIndex: 8,
        remove: "",
        insert: "<",
        reasons: ["invalid_selector_token"],
      },
      {
        startIndex: 8,
        remove: "<",
        insert: "",
        reasons: ["invalid_selector_token", "invalid_id_hash"],
      },
    ],
  },
  {
    name: "removing the source after a hash leaves an unfinished ID after a closing bracket and a position argument",
    initial: ":nth-of-type(n)]#,b{}",
    edits: [
      {
        startIndex: 17,
        remove: ",b{}",
        insert: "",
        reasons: [
          "unexpected_closing_delimiter",
          "invalid_selector_token",
          "missing_rule_block",
        ],
      },
    ],
  },
  {
    name: "editing language ranges distinguishes a quoted empty range, an empty item and an absent argument",
    initial: ':lang(en,""){}',
    edits: [
      {
        startIndex: 9,
        remove: '""',
        insert: "",
        reasons: ["missing_language_range"],
      },
      {
        startIndex: 6,
        remove: "en,",
        insert: "",
        reasons: ["missing_pseudo_argument"],
      },
      {
        startIndex: 6,
        remove: "",
        insert: ",fr",
        reasons: ["missing_language_range"],
      },
      {
        startIndex: 7,
        remove: "",
        insert: "42,",
        reasons: ["missing_language_range", "invalid_pseudo_argument"],
      },
      {
        startIndex: 7,
        remove: "42",
        insert: "de",
        reasons: ["missing_language_range"],
      },
      { startIndex: 6, remove: "", insert: "en", reasons: [] },
    ],
  },
  {
    name: "editing the only token of an argument without its own grammar adds and removes its absence",
    initial: "::a(b):c(){}",
    edits: [
      {
        startIndex: 4,
        remove: "b",
        insert: "",
        reasons: ["missing_pseudo_argument", "missing_pseudo_argument"],
      },
      {
        startIndex: 4,
        remove: "",
        insert: "/**/",
        reasons: ["missing_pseudo_argument", "missing_pseudo_argument"],
      },
      {
        startIndex: 8,
        remove: "",
        insert: " ",
        reasons: ["missing_pseudo_argument"],
      },
      { startIndex: 13, remove: "", insert: ";", reasons: [] },
    ],
  },
  {
    name: "An+B edits switch between a dimension suffix, a separate offset and an ordinary unit",
    initial: ":nth-child(2n-1 of .n-1){}",
    edits: [
      { startIndex: 13, remove: "-", insert: "+", reasons: [] },
      { startIndex: 13, remove: "+", insert: "-/**/", reasons: [] },
      { startIndex: 13, remove: "-/**/", insert: "\\2d ", reasons: [] },
      {
        startIndex: 13,
        remove: "\\2d ",
        insert: "-x",
        reasons: ["invalid_pseudo_argument"],
      },
      { startIndex: 12, remove: "n-x", insert: "n-", reasons: [] },
    ],
  },
  {
    name: "editing an nth-child formula distinguishes a leading of keyword from an ordinary identifier",
    initial: ":nth-child(2n of .x){}",
    edits: [
      {
        startIndex: 11,
        remove: "2n ",
        insert: "",
        reasons: ["missing_pseudo_argument"],
      },
      {
        startIndex: 13,
        remove: "",
        insert: "f",
        reasons: ["invalid_pseudo_argument"],
      },
      {
        startIndex: 13,
        remove: "f",
        insert: "",
        reasons: ["missing_pseudo_argument"],
      },
      { startIndex: 11, remove: "", insert: "odd ", reasons: [] },
    ],
  },
  {
    name: "switching between is and has preserves a nested has in the nth-child of-list",
    initial: ":is(:dir(ltr):nth-child(2n of :has(.x))){}",
    edits: [
      { startIndex: 1, remove: "is", insert: "has", reasons: [] },
      { startIndex: 1, remove: "has", insert: "is", reasons: [] },
    ],
  },
  {
    name: "changing the inner selector list adds and removes only its pseudo-element issue",
    initial: ":has(:has(::before:hover),.ok){}",
    edits: [
      {
        startIndex: 6,
        remove: "has",
        insert: "is",
        reasons: ["disallowed_pseudo_element"],
      },
      { startIndex: 6, remove: "is", insert: "has", reasons: [] },
    ],
  },
  {
    name: "editing an exponent switches between a number and a dimension",
    initial: "a{q:-1e+2px}",
    edits: [
      { startIndex: 8, remove: "2", insert: "", reasons: [] },
      { startIndex: 8, remove: "", insert: "2", reasons: [] },
      { startIndex: 6, remove: "", insert: ".", reasons: [] },
      { startIndex: 7, remove: "", insert: "5", reasons: [] },
    ],
  },
  {
    name: "inline_css grows a var reference and moves a nested function into its fallback",
    language: inline_css,
    initial: "x:var(",
    edits: [
      {
        startIndex: 6,
        remove: "",
        insert: "--",
        reasons: ["invalid_variable_reference", "missing_function_close"],
        references: [],
      },
      {
        startIndex: 8,
        remove: "",
        insert: "a)",
        reasons: [],
        references: ["--a"],
      },
      {
        startIndex: 9,
        remove: "",
        insert: " var(--b)",
        reasons: ["invalid_variable_reference"],
        references: ["--a", "--b"],
      },
      {
        startIndex: 9,
        remove: "",
        insert: ",",
        reasons: [],
        references: ["--a", "--b"],
      },
      {
        startIndex: 6,
        remove: "--a",
        insert: "",
        reasons: ["missing_variable_reference"],
        references: ["--b"],
      },
      {
        startIndex: 6,
        remove: "",
        insert: "--a",
        reasons: [],
        references: ["--a", "--b"],
      },
    ],
  },
  {
    name: "renaming var and editing its first argument reclassifies the reference",
    initial: "a{q:var(--gap, --other)}",
    edits: [
      {
        startIndex: 4,
        remove: "var",
        insert: "foo",
        reasons: [],
        references: [],
      },
      {
        startIndex: 4,
        remove: "foo",
        insert: "VAR",
        reasons: [],
        references: ["--gap"],
      },
      {
        startIndex: 13,
        remove: ",",
        insert: "",
        reasons: ["invalid_variable_reference"],
        references: ["--gap"],
      },
      {
        startIndex: 13,
        remove: "",
        insert: ",",
        reasons: [],
        references: ["--gap"],
      },
      {
        startIndex: 10,
        remove: "g",
        insert: "\\67 ",
        reasons: [],
        references: ["--\\67 ap"],
      },
    ],
  },
  {
    name: "joining a function name to its parenthesis and replacing its unit revise token boundaries",
    initial: "a{q:calc (10px)}",
    edits: [
      { startIndex: 8, remove: " ", insert: "", reasons: [] },
      { startIndex: 11, remove: "px", insert: "%", reasons: [] },
      { startIndex: 11, remove: "%", insert: "\\70 x", reasons: [] },
      { startIndex: 8, remove: "", insert: " ", reasons: [] },
    ],
  },
  {
    name: "quoting a URL after a pseudo colon turns its selector issue into a function",
    initial: 'a{q:url("q"){}v:1}',
    edits: [
      {
        startIndex: 8,
        remove: '"q"',
        insert: "q",
        reasons: ["missing_identifier", "invalid_selector_token"],
        rules: ["a{q:url(q){}v:1}", "q:url(q){}"],
      },
      {
        startIndex: 8,
        remove: "q",
        insert: '"q"',
        reasons: [],
        rules: ['a{q:url("q"){}v:1}', 'q:url("q"){}'],
      },
    ],
  },
  {
    name: "a block after a hash switches a declaration to a nested rule unless the name is custom",
    initial: "a{p:#x;y:0}",
    edits: [
      {
        startIndex: 6,
        remove: ";",
        insert: "{}",
        reasons: ["missing_identifier"],
        rules: ["a{p:#x{}y:0}", "p:#x{}"],
      },
      {
        startIndex: 2,
        remove: "",
        insert: "--",
        reasons: [],
        rules: ["a{--p:#x{}y:0}"],
      },
      {
        startIndex: 2,
        remove: "--",
        insert: "",
        reasons: ["missing_identifier"],
        rules: ["a{p:#x{}y:0}", "p:#x{}"],
      },
      {
        startIndex: 6,
        remove: "{}",
        insert: ";",
        reasons: [],
        rules: ["a{p:#x;y:0}"],
      },
    ],
  },
  {
    name: "restoring a comment between classes rejoins both names in the same compound",
    initial: ".a/**/.b{}",
    edits: [
      {
        startIndex: 5,
        remove: "",
        insert: "/*",
        reasons: ["invalid_selector_token", "invalid_selector_token"],
      },
      {
        startIndex: 5,
        remove: "/*",
        insert: "",
        reasons: [],
        rules: [".a/**/.b{}"],
      },
    ],
  },
  {
    name: "replacing an item terminator with a body changes a colonless declaration into a nested rule",
    initial: "a{ns|p.x;w:0}",
    edits: [
      {
        startIndex: 8,
        remove: ";",
        insert: "{v:1}",
        reasons: [],
        rules: ["a{ns|p.x{v:1}w:0}", "ns|p.x{v:1}"],
      },
      {
        startIndex: 8,
        remove: "{v:1}",
        insert: ";",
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
        startIndex: 7,
        remove: "*/",
        insert: "",
        reasons: ["missing_comment_close"],
        rules: ["a{}"],
      },
      {
        startIndex: 7,
        remove: "",
        insert: "*/",
        reasons: [],
        rules: ["a{}", "b{}"],
      },
    ],
  },
  {
    name: "a missing colon and its repair preserve the next declaration",
    initial: "a{color: red; width:1px}",
    edits: [
      { startIndex: 7, remove: ":", insert: "", reasons: ["missing_colon"] },
      { startIndex: 7, remove: "", insert: ":", reasons: [] },
    ],
  },
  {
    name: "changing URL quotes and inserting a newline reclassifies the same value",
    initial: "a{q:url(x)}",
    edits: [
      { startIndex: 8, remove: "x", insert: '"x"', reasons: [] },
      {
        startIndex: 10,
        remove: '"',
        insert: "\n",
        reasons: ["missing_string_close"],
      },
      { startIndex: 8, remove: '"x\n', insert: "x", reasons: [] },
    ],
  },
  {
    name: "editing a priority prefix after a curly value switches between a declaration and nested rules",
    initial: "a{q:{} !im",
    edits: [
      { startIndex: 10, remove: "", insert: "portant}", reasons: [] },
      {
        startIndex: 10,
        remove: "portant}",
        insert: "",
        reasons: ["incomplete_priority", "missing_block_close"],
      },
      {
        startIndex: 9,
        remove: "m",
        insert: "x",
        reasons: [
          "missing_identifier",
          "invalid_selector_token",
          "missing_rule_block",
          "missing_block_close",
        ],
      },
      {
        startIndex: 9,
        remove: "x",
        insert: "m",
        reasons: ["incomplete_priority", "missing_block_close"],
      },
    ],
  },
  {
    name: "appending after an important word revises priority and repairs the outer block",
    initial: "a{q:red !important",
    edits: [
      { startIndex: 18, remove: "", insert: " x}", reasons: [] },
      { startIndex: 18, remove: " x", insert: "", reasons: [] },
    ],
  },
  {
    name: "editing after a lone curly unicode-range value switches between a nested rule and a declaration",
    initial: "a{unicode-range :{} of}",
    edits: [
      { startIndex: 20, remove: "of", insert: "", reasons: [] },
      {
        startIndex: 20,
        remove: "",
        insert: "x",
        reasons: ["missing_identifier", "missing_colon"],
      },
    ],
  },
  {
    name: "edits after a retokenized URL move layout into and out of the declaration value",
    initial: "a{unicode-range:U+1url(() /**/ ",
    edits: [
      {
        startIndex: 31,
        remove: "",
        insert: "x",
        reasons: ["invalid_url_character", "missing_block_close"],
      },
      {
        startIndex: 31,
        remove: "x",
        insert: "",
        reasons: ["invalid_url_character", "missing_block_close"],
      },
      {
        startIndex: 24,
        remove: ")",
        insert: "",
        reasons: [
          "invalid_url_character",
          "missing_url_close",
          "missing_block_close",
        ],
      },
      {
        startIndex: 24,
        remove: "",
        insert: ")",
        reasons: ["invalid_url_character", "missing_block_close"],
      },
    ],
  },
  {
    name: "repairing the ordinary parenthesis moves the closing brace out of the retokenized descriptor",
    initial: "a{unicode-range:U+2url(())}",
    edits: [
      {
        startIndex: 25,
        remove: ")",
        insert: "",
        reasons: [
          "invalid_url_character",
          "unexpected_closing_delimiter",
          "missing_block_close",
        ],
        ranges: ["U+2"],
      },
      {
        startIndex: 25,
        remove: "",
        insert: ")",
        reasons: ["invalid_url_character", "unexpected_closing_delimiter"],
        ranges: ["U+2"],
      },
    ],
  },
  {
    name: "editing after a retokenized descriptor value revises whether its open string can still close",
    initial: 'a{unicode-range:U+2url(a"x)y") }',
    edits: [
      {
        startIndex: 31,
        remove: "}",
        insert: "",
        reasons: [
          "invalid_url_character",
          "missing_string_close",
          "missing_block_close",
        ],
      },
      {
        startIndex: 30,
        remove: " ",
        insert: "\n",
        reasons: [
          "invalid_url_character",
          "missing_string_close",
          "missing_block_close",
        ],
      },
      {
        startIndex: 31,
        remove: "",
        insert: "}",
        reasons: ["invalid_url_character", "missing_string_close"],
      },
    ],
  },
  {
    name: "a trailing comment stays outside the declaration as its end moves between EOF and a semicolon",
    initial: 'a{unicode-range:U+2url(a")/*")',
    edits: [
      {
        startIndex: 30,
        remove: "",
        insert: ";q:y}",
        reasons: ["invalid_url_character", "missing_comment_close"],
      },
      {
        startIndex: 30,
        remove: "",
        insert: "*/",
        reasons: ["invalid_url_character"],
      },
      {
        startIndex: 30,
        remove: "*/",
        insert: "",
        reasons: ["invalid_url_character", "missing_comment_close"],
      },
      {
        startIndex: 30,
        remove: ";q:y}",
        insert: "",
        reasons: [
          "invalid_url_character",
          "missing_comment_close",
          "missing_block_close",
        ],
      },
    ],
  },
  {
    name: "a kept unicode-range value still ends before its trailing comment when the enclosing rule changes",
    initial: "a{unicode-range:U+1/**/ ;}",
    edits: [
      { startIndex: 0, remove: "a", insert: "@x", reasons: [] },
      { startIndex: 0, remove: "@x", insert: "a", reasons: [] },
    ],
  },
  {
    name: "a newline moves the unicode-range priority out of an open string and a space moves it back",
    initial: 'a{unicode-range:U+2url(a"x)y") !important;p:1}',
    edits: [
      {
        startIndex: 30,
        remove: " ",
        insert: "\n",
        reasons: ["invalid_url_character", "missing_string_close"],
      },
      {
        startIndex: 30,
        remove: "\n",
        insert: " ",
        reasons: ["invalid_url_character", "missing_string_close"],
      },
    ],
  },
  {
    name: "editing a Unicode range switches forms at the shared six-character limit",
    initial: "a{unicode-range:U+00A0-00FF}",
    edits: [
      {
        startIndex: 23,
        remove: "00FF",
        insert: "",
        reasons: [],
        ranges: ["U+00A0"],
      },
      {
        startIndex: 22,
        remove: "-",
        insert: "???",
        reasons: [],
        ranges: ["U+00A0??"],
      },
      {
        startIndex: 18,
        remove: "00A0",
        insert: "",
        reasons: [],
        ranges: ["U+???"],
      },
      { startIndex: 18, remove: "???", insert: "", reasons: [], ranges: [] },
      {
        startIndex: 18,
        remove: "",
        insert: "0000A0-0000FF1",
        reasons: [],
        ranges: ["U+0000A0-0000FF"],
      },
    ],
  },
  {
    name: "renaming a descriptor retokenizes its existing ranges in both directions",
    initial: "a{unicode-range:U+4??}",
    edits: [
      {
        startIndex: 2,
        remove: "unicode-range",
        insert: "q",
        reasons: [],
        ranges: [],
      },
      {
        startIndex: 2,
        remove: "q",
        insert: "UnIcOdE-RaNgE",
        reasons: [],
        ranges: ["U+4??"],
      },
    ],
  },
  {
    name: "edits at the hex escape limit transfer whitespace between the escape and the following text",
    initial: "a{q:\\000041  b}",
    edits: [
      { startIndex: 11, remove: "", insert: "F", reasons: [] },
      { startIndex: 11, remove: "F ", insert: "\r\n", reasons: [] },
      { startIndex: 5, remove: "000041", insert: "#", reasons: [] },
      { startIndex: 5, remove: "#\r\n", insert: "000041 ", reasons: [] },
    ],
  },
  {
    name: "appending an escaped code point repairs the existing CSS name and block",
    initial: "a{q:foo\\",
    edits: [
      { startIndex: 8, remove: "", insert: "61}", reasons: [] },
      {
        startIndex: 8,
        remove: "61}",
        insert: "",
        reasons: ["missing_escaped_code_point", "missing_block_close"],
      },
    ],
  },
  {
    name: "repairing a matcher and removing the first modifier transfers the field to the next one",
    initial: "[x^=y i s]{}",
    edits: [
      {
        startIndex: 3,
        remove: "=",
        insert: "",
        reasons: [
          "missing_attribute_matcher_equals",
          "extra_attribute_modifier",
        ],
      },
      {
        startIndex: 4,
        remove: " i",
        insert: "",
        reasons: ["missing_attribute_matcher_equals"],
      },
      { startIndex: 3, remove: "", insert: "=", reasons: [] },
    ],
  },
  {
    name: "inserting and removing layout splits and rejoins invalid attribute modifiers",
    initial: "[a=b 1?]{}",
    edits: [
      {
        startIndex: 6,
        remove: "",
        insert: " ",
        reasons: ["invalid_attribute_modifier", "invalid_attribute_modifier"],
      },
      {
        startIndex: 6,
        remove: " ",
        insert: "",
        reasons: ["invalid_attribute_modifier"],
      },
      {
        startIndex: 6,
        remove: "",
        insert: "/**/",
        reasons: ["invalid_attribute_modifier", "invalid_attribute_modifier"],
      },
      {
        startIndex: 6,
        remove: "/**/",
        insert: "",
        reasons: ["invalid_attribute_modifier"],
      },
    ],
  },
  {
    name: "a function after an ambiguous attribute name rejoins the preceding invalid modifier when it becomes an identifier",
    initial: "[a|?b:.c()]{}",
    edits: [
      {
        startIndex: 8,
        remove: "()",
        insert: "",
        reasons: [
          "invalid_attribute_name",
          "missing_attribute_matcher",
          "invalid_attribute_modifier",
          "invalid_attribute_modifier",
        ],
      },
      {
        startIndex: 8,
        remove: "",
        insert: "()",
        reasons: [
          "invalid_attribute_name",
          "missing_attribute_matcher",
          "invalid_attribute_modifier",
          "invalid_attribute_modifier",
          "invalid_attribute_modifier",
        ],
      },
    ],
  },
  {
    name: "editing an attribute operand changes only its confirmed fields and issues",
    initial: "a[lang=en i]{}",
    edits: [
      {
        startIndex: 10,
        remove: "i",
        insert: "z",
        reasons: ["invalid_attribute_modifier"],
      },
      {
        startIndex: 7,
        remove: "en z",
        insert: "",
        reasons: ["missing_attribute_value"],
      },
      { startIndex: 7, remove: "", insert: "fr S", reasons: [] },
    ],
  },
  {
    name: "a class inserted between a pseudo-element and its pseudo-class stays inside the forbidden argument",
    initial: ":is(::before:hover,.ok){}",
    edits: [
      {
        startIndex: 12,
        remove: "",
        insert: ".x",
        reasons: ["disallowed_pseudo_element", "invalid_selector_token"],
      },
      {
        startIndex: 12,
        remove: ".x",
        insert: "",
        reasons: ["disallowed_pseudo_element"],
      },
    ],
  },
  {
    name: "editing after a single colon and a comment switches between a pseudo-element, a pseudo-class and a missing name",
    initial: ":is(:/**/after){}",
    edits: [
      { startIndex: 14, remove: "", insert: "(x)", reasons: [] },
      {
        startIndex: 14,
        remove: "(x)",
        insert: "",
        reasons: ["disallowed_pseudo_element"],
      },
      { startIndex: 13, remove: "r", insert: "x", reasons: [] },
      {
        startIndex: 9,
        remove: "",
        insert: ":",
        reasons: ["disallowed_pseudo_element"],
      },
      {
        startIndex: 9,
        remove: "",
        insert: " ",
        reasons: ["missing_identifier"],
      },
    ],
  },
  {
    name: "editing a qualified type name distinguishes a missing local name from a column combinator",
    initial: "ns|p{}",
    edits: [
      {
        startIndex: 3,
        remove: "p",
        insert: "",
        reasons: ["missing_identifier"],
      },
      { startIndex: 3, remove: "", insert: "|p", reasons: [] },
      { startIndex: 3, remove: "", insert: "/**/", reasons: [] },
      { startIndex: 7, remove: "|", insert: "", reasons: [] },
      { startIndex: 7, remove: "", insert: "|", reasons: [] },
      { startIndex: 3, remove: "/**/|", insert: "", reasons: [] },
    ],
  },
  {
    name: "editing a custom property colon and terminator changes which rules survive in a rules-only group",
    initial: "@media x{--a{} b{};c{}}",
    edits: [
      {
        startIndex: 12,
        remove: "",
        insert: ":",
        reasons: ["disallowed_declaration"],
        rules: ["c{}"],
      },
      {
        startIndex: 15,
        remove: "",
        insert: ";",
        reasons: ["disallowed_declaration"],
        rules: ["b{}", "c{}"],
      },
      {
        startIndex: 15,
        remove: ";",
        insert: "",
        reasons: ["disallowed_declaration"],
        rules: ["c{}"],
      },
      {
        startIndex: 12,
        remove: ":",
        insert: "",
        reasons: [],
        rules: ["--a{}", "b{}", "c{}"],
      },
    ],
  },
  {
    name: "editing the terminator and at-keyword switches between a required block and a layer statement",
    initial: "@media x{}",
    edits: [
      {
        startIndex: 8,
        remove: "{}",
        insert: ";",
        reasons: ["missing_rule_block"],
      },
      { startIndex: 1, remove: "media", insert: "layer", reasons: [] },
      { startIndex: 1, remove: "layer", insert: "other", reasons: [] },
      {
        startIndex: 1,
        remove: "other x",
        insert: "scope (.x)",
        reasons: ["missing_rule_block"],
      },
      {
        startIndex: 11,
        remove: ";",
        insert: "",
        reasons: ["missing_rule_block"],
      },
      { startIndex: 11, remove: "", insert: "{}", reasons: [] },
    ],
  },
  {
    name: "inserting and removing a function around a condition leaves the next rule outside",
    initial: "@media print{--x:1}b{}",
    edits: [
      {
        startIndex: 0,
        remove: "",
        insert: "@function --f(){",
        reasons: ["disallowed_rule", "missing_block_close"],
        rules: [],
      },
      {
        startIndex: 35,
        remove: "",
        insert: "}",
        reasons: [],
        rules: ["b{}"],
      },
      {
        startIndex: 35,
        remove: "}",
        insert: "",
        reasons: ["disallowed_rule", "missing_block_close"],
        rules: [],
      },
      {
        startIndex: 0,
        remove: "@function --f(){",
        insert: "",
        reasons: ["disallowed_declaration"],
        rules: ["b{}"],
      },
    ],
  },
  {
    name: "switching the pseudo name changes how commas and integer exponents are parsed",
    initial: ":current(a,b){}",
    edits: [
      {
        startIndex: 1,
        remove: "current",
        insert: "host",
        reasons: ["invalid_pseudo_argument"],
      },
      {
        startIndex: 1,
        remove: "host",
        insert: "heading",
        reasons: ["invalid_pseudo_argument", "invalid_pseudo_argument"],
      },
      { startIndex: 9, remove: "a,b", insert: "1,2", reasons: [] },
      {
        startIndex: 12,
        remove: "",
        insert: "e2",
        reasons: ["invalid_pseudo_argument"],
      },
      { startIndex: 12, remove: "e2", insert: "", reasons: [] },
    ],
  },
  {
    name: "editing a slotted compound into a complex selector and back retains the next rule",
    initial: "::slotted(a.b){}p{}",
    edits: [
      {
        startIndex: 11,
        remove: "",
        insert: " > ",
        reasons: ["invalid_pseudo_argument"],
        rules: ["::slotted(a > .b){}", "p{}"],
      },
      {
        startIndex: 11,
        remove: " >",
        insert: "",
        reasons: ["invalid_pseudo_argument"],
      },
      { startIndex: 11, remove: " ", insert: "", reasons: [] },
      {
        startIndex: 2,
        remove: "slotted",
        insert: "part",
        reasons: ["invalid_pseudo_argument"],
      },
      { startIndex: 8, remove: ".", insert: " ", reasons: [] },
    ],
  },
  {
    name: "editing a scope limit retains the scoped body through missing and empty bounds",
    initial: "@scope (.a) to (.b){>x{}}y{}",
    edits: [
      {
        startIndex: 16,
        remove: ".b",
        insert: "",
        reasons: ["missing_selector"],
      },
      {
        startIndex: 15,
        remove: "()",
        insert: "",
        reasons: ["missing_prelude_component"],
        rules: [">x{}", "y{}"],
      },
      { startIndex: 12, remove: "to ", insert: "", reasons: [] },
      { startIndex: 12, remove: "", insert: "to (.b)", reasons: [] },
      { startIndex: 7, remove: "(.a) ", insert: "", reasons: [] },
      { startIndex: 7, remove: "", insert: "(.a) ", reasons: [] },
    ],
  },
  {
    name: "changing scope to media and back changes which selector owns the leading combinator",
    initial: "@scope{>a{}}b{}",
    edits: [
      {
        startIndex: 1,
        remove: "scope",
        insert: "media print",
        reasons: ["unexpected_combinator"],
        rules: [">a{}", "b{}"],
      },
      {
        startIndex: 1,
        remove: "media print",
        insert: "scope",
        reasons: [],
        rules: [">a{}", "b{}"],
      },
    ],
  },
  {
    name: "an unknown wrapper interrupts scope only until its closing brace",
    initial: "@scope{@starting-style{@media print{>a{}}}>b{}}c{}",
    edits: [
      {
        startIndex: 8,
        remove: "starting-style",
        insert: "unknown",
        reasons: ["unexpected_combinator"],
        rules: [">a{}", ">b{}", "c{}"],
      },
      {
        startIndex: 8,
        remove: "unknown",
        insert: "starting-style",
        reasons: [],
        rules: [">a{}", ">b{}", "c{}"],
      },
    ],
  },
  {
    name: "changing a group rule to an unknown rule resets nesting only inside its block",
    initial: "a{@media{@media{q:y}}z:0}",
    edits: [
      {
        startIndex: 3,
        remove: "media",
        insert: "unknown",
        reasons: ["missing_rule_block"],
        rules: ["a{@unknown{@media{q:y}}z:0}", "q:y"],
      },
      {
        startIndex: 3,
        remove: "unknown",
        insert: "media",
        reasons: [],
        rules: ["a{@media{@media{q:y}}z:0}"],
      },
    ],
  },
  {
    name: "removing and restoring a nested rule body preserves the following outer rule",
    initial: "a{.bad{}} p{}",
    edits: [
      {
        startIndex: 6,
        remove: "{}",
        insert: "",
        reasons: ["missing_rule_block"],
        rules: ["a{.bad}", ".bad", "p{}"],
      },
      {
        startIndex: 6,
        remove: "",
        insert: "{}",
        reasons: [],
        rules: ["a{.bad{}}", ".bad{}", "p{}"],
      },
    ],
  },
  {
    name: "breaking a CDO keeps adjacent invalid selector delimiters in one issue",
    initial: "<!--a{}-->",
    edits: [
      {
        startIndex: 2,
        remove: "-",
        insert: "",
        reasons: ["invalid_selector_token"],
      },
      { startIndex: 2, remove: "", insert: "-", reasons: [] },
    ],
  },
  {
    name: "finishing a selector list creates its style block",
    initial: "a,",
    edits: [
      {
        startIndex: 2,
        remove: "",
        insert: " .b",
        reasons: ["missing_rule_block"],
      },
      { startIndex: 5, remove: "", insert: "{}", reasons: [] },
    ],
  },
  {
    name: "editing the name after a comment switches the preceding type or universal selector between a misplaced type and a namespace prefix",
    initial: "a/**/b|c, */**/b|c{}",
    edits: [
      {
        startIndex: 5,
        remove: "b",
        insert: "",
        reasons: ["invalid_selector_token"],
      },
      { startIndex: 14, remove: "b", insert: "", reasons: [] },
      {
        startIndex: 14,
        remove: "",
        insert: "b",
        reasons: ["invalid_selector_token"],
      },
      {
        startIndex: 5,
        remove: "",
        insert: "b",
        reasons: ["invalid_selector_token", "invalid_selector_token"],
      },
    ],
  },
  {
    name: "inserting a delimiter after a comment reparses the attribute selector or at sign before the comment",
    initial: "[a]/*x*/b{} @/*x*/media{}",
    edits: [
      {
        startIndex: 8,
        remove: "",
        insert: "#",
        reasons: ["invalid_selector_token"],
      },
      {
        startIndex: 19,
        remove: "",
        insert: "(",
        reasons: [
          "invalid_selector_token",
          "missing_parenthesis",
          "missing_rule_block",
        ],
      },
      {
        startIndex: 19,
        remove: "(",
        insert: "",
        reasons: ["invalid_selector_token"],
      },
      {
        startIndex: 8,
        remove: "#",
        insert: "",
        reasons: ["invalid_selector_token", "invalid_selector_token"],
      },
    ],
  },
  {
    name: "editing past the first character of the token after a comment reclassifies the preceding nth formula",
    initial:
      ":nth-of-type(n-/**/2x){} :nth-child(odd/**/ofx a){} :nth-of-type(2n/**/+1x){}",
    edits: [
      {
        startIndex: 20,
        remove: "x",
        insert: "",
        reasons: ["invalid_pseudo_argument", "invalid_pseudo_argument"],
      },
      {
        startIndex: 44,
        remove: "x",
        insert: "",
        reasons: ["invalid_pseudo_argument"],
      },
      { startIndex: 71, remove: "x", insert: "", reasons: [] },
      {
        startIndex: 20,
        remove: "",
        insert: ".5",
        reasons: ["invalid_pseudo_argument"],
      },
    ],
  },
  {
    name: "editing past the first character of the token after a comment extends or ends the preceding invalid selector tokens",
    initial: "a{-/**/-x:{} y} @/**/supports{}",
    edits: [
      {
        startIndex: 8,
        remove: "",
        insert: "1",
        reasons: [
          "invalid_selector_token",
          "missing_colon",
          "invalid_selector_token",
        ],
      },
      {
        startIndex: 23,
        remove: "",
        insert: "(",
        reasons: [
          "invalid_selector_token",
          "missing_colon",
          "invalid_selector_token",
          "missing_function_close",
          "missing_rule_block",
        ],
      },
      {
        startIndex: 23,
        remove: "(",
        insert: "",
        reasons: [
          "invalid_selector_token",
          "missing_colon",
          "invalid_selector_token",
        ],
      },
    ],
  },
  {
    name: "replacing the terminator after a comment that follows a string or URL extends the value or prelude",
    initial: 'a{b:"x"/**/;c:d} @vendor url(x)/**/;@a{}',
    edits: [
      { startIndex: 11, remove: ";", insert: " ", reasons: [] },
      { startIndex: 35, remove: ";", insert: " ", reasons: [] },
      { startIndex: 35, remove: " ", insert: ";", reasons: [] },
      { startIndex: 11, remove: " ", insert: ";", reasons: [] },
    ],
  },
  {
    name: "editing a priority after a comment and whitespace moves it into and out of the preceding value",
    initial: "a{q:y/**/ !important;z:<!--/**/\n!important;w:!/**/ !important}",
    edits: [
      { startIndex: 19, remove: "t", insert: "", reasons: [] },
      { startIndex: 40, remove: "t", insert: "", reasons: [] },
      { startIndex: 58, remove: "t", insert: "", reasons: [] },
      { startIndex: 58, remove: "", insert: "t", reasons: [] },
      { startIndex: 40, remove: "", insert: "t", reasons: [] },
      { startIndex: 19, remove: "", insert: "t", reasons: [] },
    ],
  },
  ...[css, inline_css].map((language) => {
    const input = "margin:1px/**/ /**/ 2px;";
    const initial = language === css ? `a{${input}}` : input;
    const startIndex = initial.indexOf("2px");
    const container = language === css ? "block" : "declaration_list";
    return {
      name: `${language === css ? "css" : "inline_css"} updates comment ownership when a value continues, takes priority or ends`,
      language,
      initial,
      edits: [
        {
          startIndex,
          remove: "2px",
          insert: "!important",
          reasons: [],
          commentParents: ["declaration", "declaration"],
        },
        {
          startIndex,
          remove: "!important",
          insert: "",
          reasons: [],
          commentParents: [container, container],
        },
        {
          startIndex,
          remove: "",
          insert: "2px",
          reasons: [],
          commentParents: ["declaration_value", "declaration_value"],
        },
      ],
    };
  }),
  {
    name: "editing layout before comments keeps the newline after an invalid escape outside the declaration",
    initial: "a{animation:x 2s\n\t/*1*/ /*2*/\r\n\\\n}",
    edits: [
      {
        startIndex: 16,
        remove: "\n",
        insert: "",
        reasons: ["invalid_value_component", "invalid_escape"],
      },
      {
        startIndex: 16,
        remove: "",
        insert: "\n",
        reasons: ["invalid_value_component", "invalid_escape"],
      },
    ],
  },
  {
    name: "edits to the closing slash of a reference combinator reclassify the opening slash",
    initial: "a /for/ b{}",
    edits: [
      {
        startIndex: 6,
        remove: "/",
        insert: "",
        reasons: ["invalid_selector_token"],
      },
      { startIndex: 6, remove: "", insert: "/", reasons: [] },
      {
        startIndex: 7,
        remove: "",
        insert: "*x*/",
        reasons: ["invalid_selector_token"],
      },
      { startIndex: 7, remove: "*x*/", insert: "", reasons: [] },
      { startIndex: 3, remove: "for", insert: "**", reasons: [] },
      { startIndex: 3, remove: "**", insert: "ns|for", reasons: [] },
    ],
  },
  {
    name: "removing the second bar after comments turns a column combinator into a namespace prefix",
    initial: "a/**/|/**/|b{}",
    edits: [
      { startIndex: 10, remove: "|", insert: "", reasons: [] },
      { startIndex: 10, remove: "", insert: "|", reasons: [] },
    ],
  },
]) {
  test(name, () => {
    const parser = createParser(language);
    const reference = createParser(language);
    let source = initial;
    let tree = parser.parse(source);
    for (const {
      startIndex,
      remove,
      insert,
      reasons,
      commentParents,
      rules,
      ranges,
      references,
    } of edits) {
      assert.equal(
        source.slice(startIndex, startIndex + remove.length),
        remove,
      );
      const next =
        source.slice(0, startIndex) +
        insert +
        source.slice(startIndex + remove.length);
      tree.edit({
        startIndex,
        oldEndIndex: startIndex + remove.length,
        newEndIndex: startIndex + insert.length,
        startPosition: point(source, startIndex),
        oldEndPosition: point(source, startIndex + remove.length),
        newEndPosition: point(next, startIndex + insert.length),
      });
      tree = parser.parse(next, tree);
      const actualReasons = [];
      assert.deepEqual(
        publicTree(tree.rootNode, actualReasons),
        publicTree(reference.parse(next).rootNode),
        next,
      );
      assert.deepEqual(actualReasons, reasons, next);
      if (commentParents)
        assert.deepEqual(
          tree.rootNode
            .descendantsOfType("comment")
            .map((node) => node.parent?.type),
          commentParents,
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

test("editing a UTF-8 continuation byte invalidates tokens decided by that code point", () => {
  for (const [source, edit, editedBytes, detail] of [
    [
      "a{x:a\\qé}",
      "8 1 z",
      "a{x:a\\q\xc3z}",
      "(invalid_encoding [0, 7] - [0, 8]",
    ],
    [
      "a{color:×}",
      "9 1 z",
      "a{color:\xc3z}",
      "issue: (syntax_issue [0, 8] - [0, 9]\n",
    ],
    [
      "a{color:rgb(×)}",
      "13 1 z",
      "a{color:rgb(\xc3z)}",
      "issue: (syntax_issue [0, 12] - [0, 13]\n",
    ],
    [
      "a{unicode-range:url(\\é)}",
      "22 1 z",
      "a{unicode-range:url(\\\xc3z)}",
      "(escape [0, 20] - [0, 22]\n",
    ],
    ["[aéb]{}", "3 1 x", "[a\xc3xb]{}", "name: (identifier [0, 1] - [0, 5]"],
    [
      ":dir(éltr){}",
      "6 1 ",
      ":dir(\xc3ltr){}",
      "argument: (identifier [0, 6] - [0, 9]",
    ],
    [
      ":nth-of-type(+én){}",
      "15 1 ",
      ":nth-of-type(+\xc3n){}",
      "argument: (an_plus_b [0, 13] - [0, 16]",
    ],
    ["a .\u00a0{}", "4 1 z", "a .\xc2z{}", "name: (identifier [0, 4] - [0, 5]"],
    [
      "[x^ é=v]{}",
      "5 1 ",
      "[x^ \xc3=v]{}",
      "operator: (attribute_matcher [0, 2] - [0, 6]",
    ],
    ["[a é]{}", "4 1 ", "[a \xc3]{}", "issue: (syntax_issue [0, 3] - [0, 4]"],
    [
      "[href/**/é|/**/=en]{}",
      "10 1 ",
      "[href/**/\xc3|/**/=en]{}",
      "operator: (attribute_matcher [0, 10] - [0, 16]",
    ],
    ["x v|b #é{}", "8 1 ", "x v|b #\xc3{}", "name: (hash [0, 6] - [0, 8]"],
    [
      "a | ×b{}",
      "5 1 ",
      "a | \xc3b{}",
      "(unexpected_namespace_whitespace [0, 3] - [0, 4]",
    ],
    [
      "a| b×(x){}",
      "5 1 ",
      "a| b\xc3(x){}",
      "(missing_identifier [0, 2] - [0, 2]",
    ],
    [
      "a::b -×{}",
      "7 1 ",
      "a::b -\xc3{}",
      "(descendant_combinator [0, 4] - [0, 5]",
    ],
  ]) {
    const tree = parseBytes(Buffer.from(source), edit);
    assert.equal(tree, parseBytes(Buffer.from(editedBytes, "latin1")));
    assert.ok(tree.includes(detail), source);
  }
});

for (const { language, kind, item } of [
  {
    language: css,
    kind: "stylesheet",
    item: ".card > p { width: calc(1px + 2%); &:hover { color: red } }\n",
  },
  {
    language: css,
    kind: "stylesheet of range queries",
    item: "@media (20em < width <= 50em) { .x { width: 1px; } }\n",
  },
  {
    language: inline_css,
    kind: "declaration list",
    item: "width: calc(1px + 2%);\n",
  },
]) {
  test(`editing a declaration in a long ${kind} preserves its neighbors`, () => {
    const itemCount = 4096;
    const middle = Math.floor(itemCount / 2);
    const column = item.indexOf("1px");
    const offset = middle * item.length + column;
    const source = item.repeat(itemCount);
    const next = `${source.slice(0, offset)}2${source.slice(offset + 1)}`;
    const parser = createParser(language);
    const tree = parser.parse(source);
    const position = { row: middle, column };
    const end = { row: middle, column: column + 1 };

    const check = (root, value) => {
      assert.equal(root.endIndex, source.length);
      assert.equal(root.hasError, false);
      assert.equal(root.namedChildCount, itemCount);
      assert.equal(root.descendantsOfType("syntax_issue").length, 0);
      for (const [row, expected] of [
        [middle - 1, "1px"],
        [middle, value],
        [middle + 1, "1px"],
      ]) {
        const start = row * item.length + column;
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
    check(createParser(language).parse(next).rootNode, "2px");
  });
}

test("resuming a parse after any stop keeps its nodes and the fields of repeated items", () => {
  // Each empty comment shifts the 100-step callback cycle by three steps.
  for (const { language = css, open = "", item, close = "" } of [
    { item: ",", close: "a{}" },
    { open: ":lang(", item: "a,,1", close: "){}" },
    { item: "]a", close: "{}" },
    { open: '@property --a{syntax:"', item: "a+|", close: '"}' },
    { open: "a{b:x(", item: "c]", close: ")}" },
    { open: "a{unicode-range:", item: "U+2", close: 'url(a")/*")}' },
    { open: "a{unicode-range:", item: "U+2", close: 'url(a")")/*\n*/' },
    { language: inline_css, item: ";{}" },
  ]) {
    const parser = createParser(language);
    const reference = createParser(language);
    for (let shift = 0; shift < 100; shift += 1) {
      const source = "/**/".repeat(shift) + open + item.repeat(12) + close;
      const expected = publicTree(reference.parse(source).rootNode);
      for (let stop = 0; ; stop += 1) {
        let reports = 0;
        const progressCallback = () => reports++ === stop;
        if (parser.parse(source, null, { progressCallback })) break;
        assert.deepEqual(
          publicTree(parser.parse(source).rootNode),
          expected,
          `${source} after ${stop} reports`,
        );
      }
    }
  }
});

test("inline_css parses each included attribute range at its own source position", () => {
  const parser = createParser(inline_css);
  const source = '<a style="color:red"><b style="width:0">';
  for (const value of ["color:red", "width:0"]) {
    const startIndex = source.indexOf(value);
    const endIndex = startIndex + value.length;
    const { rootNode } = parser.parse(source, undefined, {
      includedRanges: [
        {
          startIndex,
          endIndex,
          startPosition: point(source, startIndex),
          endPosition: point(source, endIndex),
        },
      ],
    });
    assert.equal(rootNode.type, "declaration_list");
    assert.deepEqual(
      rootNode
        .descendantsOfType("declaration")
        .map((node) => [node.text, node.startIndex, node.endIndex]),
      [[value, startIndex, endIndex]],
    );
  }
});
