import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { css, inline_css } from "@konomanoasa/tree-sitter-css";
import Parser from "tree-sitter";
import { createTreeSitter, root } from "../scripts/tree-sitter.js";
import { createParser } from "./support/parser.js";

const queries = new Map(
  [css, inline_css].map((language) => [
    language,
    new Parser.Query(language, language.HIGHLIGHTS_QUERY),
  ]),
);

function captures(source, language = css) {
  const query = queries.get(language);
  assert.ok(query);
  const capturesByStart = new Map();
  for (const { name, node } of query.captures(
    createParser(language).parse(source).rootNode,
  )) {
    assert.equal(node.childCount, 0);
    assert.ok(node.startIndex < node.endIndex);
    capturesByStart.set(node.startIndex, [node.text, name]);
  }
  return [...capturesByStart.values()];
}

test("if conditions use the same selector, comparison and keyword captures inside either declaration list", () => {
  const input =
    "x:if(media((width>=20em)) and supports(selector(a:hover)):ok;else:no)";
  for (const language of [css, inline_css]) {
    const source = language === css ? `p{${input}}` : input;
    assert.deepEqual(
      captures(source, language).filter(([text]) =>
        ["if", "width", ">=", "and", "selector", "a", "hover", "else"].includes(
          text,
        ),
      ),
      [
        ["if", "function.call"],
        ["width", "property"],
        [">=", "operator"],
        ["and", "keyword.operator"],
        ["selector", "function.call"],
        ["a", "tag"],
        ["hover", "attribute"],
        ["else", "keyword"],
      ],
    );
  }
});

test("attribute references and type choices distinguish a namespace bar from an operator", () => {
  for (const language of [css, inline_css]) {
    const declaration = "x:attr(svg|size <length># | auto)";
    const source = language === css ? `a{${declaration}}` : declaration;
    assert.deepEqual(
      captures(source, language).filter(([text]) =>
        ["svg", "|", "size", "<", "length", ">", "#", "auto"].includes(text),
      ),
      [
        ["svg", "module"],
        ["|", "punctuation.delimiter"],
        ["size", "tag.attribute"],
        ["<", "punctuation.delimiter"],
        ["length", "type"],
        [">", "punctuation.delimiter"],
        ["#", "operator"],
        ["|", "operator"],
        ["auto", "string.special.symbol"],
      ],
    );
  }
});

test("environment and inherited references retain their variable and index captures", () => {
  for (const language of [css, inline_css]) {
    const declaration = "x:env(viewport-segment-width 1 0,inherit(--x))";
    const source = language === css ? `a{${declaration}}` : declaration;
    assert.deepEqual(
      captures(source, language).filter(
        ([, name]) => name === "variable" || name === "number",
      ),
      [
        ["viewport-segment-width", "variable"],
        ["1", "number"],
        ["0", "number"],
        ["--x", "variable"],
      ],
    );
  }
});

test("math operators and signs have distinct captures in both languages", () => {
  for (const language of [css, inline_css]) {
    const declaration = "width:calc(1px + -2% * 3 / +4 - 1em)";
    const source = language === css ? `a{${declaration}}` : declaration;
    assert.deepEqual(
      captures(source, language).filter(([text]) =>
        ["+", "-", "*", "/"].includes(text),
      ),
      [
        ["+", "operator"],
        ["-", "number"],
        ["*", "operator"],
        ["/", "operator"],
        ["+", "number"],
        ["-", "operator"],
      ],
    );
  }
});

test("media feature operators are distinct from query modifiers and logical operators", () => {
  assert.deepEqual(
    captures(
      "@media only screen and (10em <= width < 20em) or (color){}",
    ).filter(([text]) =>
      ["only", "and", "<=", "width", "<", "or", "color"].includes(text),
    ),
    [
      ["only", "keyword.modifier"],
      ["and", "keyword.operator"],
      ["<=", "operator"],
      ["width", "property"],
      ["<", "operator"],
      ["or", "keyword.operator"],
      ["color", "property"],
    ],
  );
});

test("container features retain name, comparison and logical operator captures", () => {
  assert.deepEqual(
    captures(
      "@container card (width >= 1em) and style((--a: red) or (2 < --n)) and scroll-state(not (stuck: top)){}",
    ).filter(([text]) =>
      ["width", ">=", "and", "--a", "or", "<", "not", "stuck"].includes(text),
    ),
    [
      ["width", "property"],
      [">=", "operator"],
      ["and", "keyword.operator"],
      ["--a", "property"],
      ["or", "keyword.operator"],
      ["<", "operator"],
      ["and", "keyword.operator"],
      ["not", "keyword.operator"],
      ["stuck", "property"],
    ],
  );
});

test("custom function declarations and calls have distinct name captures", () => {
  assert.deepEqual(
    captures(
      "@function --f(--x <length>) returns <length>{result:var(--x)}a{x:--f(0)}",
    ).filter(([text]) => ["--f", "--x", "length", "returns"].includes(text)),
    [
      ["--f", "function"],
      ["--x", "variable.parameter"],
      ["length", "type"],
      ["returns", "keyword"],
      ["length", "type"],
      ["--x", "variable"],
      ["--f", "function.call"],
    ],
  );
});

test("keyframe keywords and named page selectors use their own captures", () => {
  assert.deepEqual(
    captures("@keyframes x{from,entry 20%{}} @page report:left{}").filter(
      ([text]) => ["from", "entry", "report", "left"].includes(text),
    ),
    [
      ["from", "keyword"],
      ["entry", "keyword"],
      ["report", "type"],
      ["left", "attribute"],
    ],
  );
});

test("slashes in colors and shorthand values are operators in both languages", () => {
  const input = "color:rgb(1 2 3 / 50%);border-radius:1px / 2px";
  for (const language of [css, inline_css]) {
    assert.deepEqual(
      captures(language === css ? `a{${input}}` : input, language).filter(
        ([text]) => text === "/",
      ),
      [
        ["/", "operator"],
        ["/", "operator"],
      ],
    );
  }
});

test("view transition classes and WebVTT selectors use the regular selector captures", () => {
  const matches = captures("::view-transition-old(card.hero){}::cue(.song){}");
  assert.deepEqual(
    matches.filter(([text]) =>
      ["view-transition-old", "hero", "cue", "song"].includes(text),
    ),
    [
      ["view-transition-old", "attribute"],
      ["hero", "type"],
      ["cue", "attribute"],
      ["song", "type"],
    ],
  );
});

test("anchored and progress features keep property captures through nested rules", () => {
  const input =
    "opacity:container-progress(width of card,1px,2px);height:random(1px,3px,by 1px)";
  for (const language of [css, inline_css]) {
    const source =
      language === css
        ? `@scope (.card){@container anchored(fallback:bottom){>a{${input}}}}`
        : input;
    assert.deepEqual(
      captures(source, language).filter(([text]) =>
        ["fallback", "width", "of", "by"].includes(text),
      ),
      [
        ...(language === css ? [["fallback", "property"]] : []),
        ["width", "property"],
        ["of", "keyword"],
        ["by", "keyword"],
      ],
    );
  }
});

test("layer segments and namespace prefixes have module captures distinct from the layer modifier", () => {
  assert.deepEqual(
    captures(
      '@layer theme.ui; @import "a" layer; @import "b" layer(print); @namespace svg url(x); svg|a{}',
    ).filter(([text]) =>
      ["layer", "theme", ".", "ui", "print", "svg"].includes(text),
    ),
    [
      ["layer", "keyword.directive"],
      ["theme", "module"],
      [".", "punctuation.delimiter"],
      ["ui", "module"],
      ["layer", "keyword"],
      ["layer", "function.call"],
      ["print", "module"],
      ["svg", "module"],
      ["svg", "module"],
    ],
  );
});

test("supports conditions capture references, selectors and tested at-keywords", () => {
  assert.deepEqual(
    captures(
      "@supports (--test) and selector(a:hover) and at-rule(@media) and (display:grid){}",
    ).filter(([text]) =>
      ["--test", "and", "selector", "a", "hover", "media", "display"].includes(
        text,
      ),
    ),
    [
      ["--test", "variable"],
      ["and", "keyword.operator"],
      ["selector", "function.call"],
      ["a", "tag"],
      ["hover", "attribute"],
      ["and", "keyword.operator"],
      ["media", "keyword.directive"],
      ["and", "keyword.operator"],
      ["display", "property"],
    ],
  );
});

test("when tests use feature names and declaration names inside condition functions", () => {
  assert.deepEqual(
    captures(
      "@when media(width >= 20em) and supports(display:grid) {} @else {}",
    ).filter(([text]) =>
      ["width", ">=", "and", "display", "else"].includes(text),
    ),
    [
      ["width", "property"],
      [">=", "operator"],
      ["and", "keyword.operator"],
      ["display", "property"],
      ["else", "keyword.directive"],
    ],
  );
});

test("selector and declaration owners override the default identifier capture", () => {
  assert.deepEqual(captures("a:hover { color: red }"), [
    ["a", "tag"],
    [":", "punctuation.delimiter"],
    ["hover", "attribute"],
    ["{", "punctuation.bracket"],
    ["color", "property"],
    [":", "punctuation.delimiter"],
    ["red", "string.special.symbol"],
    ["}", "punctuation.bracket"],
  ]);
});

test("only the scope limit keyword has a keyword capture, including its unescaped letters", () => {
  assert.deepEqual(
    captures("@scope (to) t\\6f  (.to){}@other to{}").filter(
      ([text]) => text === "to" || text === "t",
    ),
    [
      ["to", "tag"],
      ["t", "keyword"],
      ["to", "type"],
      ["to", "string.special.symbol"],
    ],
  );
});

test("scoped starting styles retain combinators, classes and pseudo-classes", () => {
  assert.deepEqual(
    captures("@scope{@starting-style{>.card:hover{}}}").filter(([, capture]) =>
      ["operator", "type", "attribute"].includes(capture),
    ),
    [
      [">", "operator"],
      ["card", "type"],
      ["hover", "attribute"],
    ],
  );
});

test("shadow pseudo names and their selector arguments use distinct captures", () => {
  assert.deepEqual(
    captures(":host(.card)::slotted(span){}").filter(([, name]) =>
      ["attribute", "tag", "type", "function.call"].includes(name),
    ),
    [
      ["host", "attribute"],
      ["card", "type"],
      ["slotted", "attribute"],
      ["span", "tag"],
    ],
  );
});

test("reference combinator slashes and attribute names have separate captures", () => {
  assert.deepEqual(captures("a /ns|for/ b{}"), [
    ["a", "tag"],
    ["/", "operator"],
    ["ns", "module"],
    ["|", "punctuation.delimiter"],
    ["for", "tag.attribute"],
    ["/", "operator"],
    ["b", "tag"],
    ["{", "punctuation.bracket"],
    ["}", "punctuation.bracket"],
  ]);
});

test("only the reference in a malformed var first argument receives a variable capture", () => {
  for (const language of [css, inline_css]) {
    const declaration = "color:var(--x --y,var(--z))";
    const source = language === css ? `a{${declaration}}` : declaration;
    assert.deepEqual(
      captures(source, language).filter(([text]) => text.startsWith("--")),
      [
        ["--x", "variable"],
        ["--y", "string.special.symbol"],
        ["--z", "variable"],
      ],
    );
  }
});

test("an open comment keeps its written delimiters and content highlighted", () => {
  assert.deepEqual(captures(".card { /*x"), [
    [".", "punctuation.delimiter"],
    ["card", "type"],
    ["{", "punctuation.bracket"],
    ["/*", "comment"],
    ["x", "comment"],
  ]);
});

test("a partial attribute matcher highlights the written operator and value", () => {
  assert.deepEqual(captures("[href^'x'i]{}"), [
    ["[", "punctuation.bracket"],
    ["href", "tag.attribute"],
    ["^", "operator"],
    ["'", "punctuation.delimiter"],
    ["x", "string"],
    ["'", "punctuation.delimiter"],
    ["i", "keyword.modifier"],
    ["]", "punctuation.bracket"],
    ["{", "punctuation.bracket"],
    ["}", "punctuation.bracket"],
  ]);
});

test("both has names and the pseudo-element inside a relative selector use attribute captures", () => {
  assert.deepEqual(
    captures(":has(:has(::before)){}").filter(
      ([, name]) => name === "attribute",
    ),
    [
      ["has", "attribute"],
      ["has", "attribute"],
      ["before", "attribute"],
    ],
  );
});

test("range and functional pseudo-selector captures follow their owning contexts", () => {
  assert.deepEqual(
    captures("<!-- :state(x)::part(y){unicode-range:U+4??,u+00A0-00FF} -->"),
    [
      ["<!--", "punctuation.special"],
      [":", "punctuation.delimiter"],
      ["state", "attribute"],
      ["(", "punctuation.bracket"],
      ["x", "string.special.symbol"],
      [")", "punctuation.bracket"],
      ["::", "punctuation.delimiter"],
      ["part", "attribute"],
      ["(", "punctuation.bracket"],
      ["y", "string.special.symbol"],
      [")", "punctuation.bracket"],
      ["{", "punctuation.bracket"],
      ["unicode-range", "property"],
      [":", "punctuation.delimiter"],
      ["U+", "punctuation.special"],
      ["4", "number"],
      ["??", "character.special"],
      [",", "punctuation.delimiter"],
      ["u+", "punctuation.special"],
      ["00A0", "number"],
      ["-", "operator"],
      ["00FF", "number"],
      ["}", "punctuation.bracket"],
      ["-->", "punctuation.special"],
    ],
  );
});

test("escaped names, function brackets, units and var references have exact captures", () => {
  assert.deepEqual(
    captures(":is(.ca\\72 d){--gap:10px;x:calc(50% + var(--gap,red))}"),
    [
      [":", "punctuation.delimiter"],
      ["is", "attribute"],
      ["(", "punctuation.bracket"],
      [".", "punctuation.delimiter"],
      ["ca", "type"],
      ["\\", "string.escape"],
      ["72", "string.escape"],
      [" ", "string.escape"],
      ["d", "type"],
      [")", "punctuation.bracket"],
      ["{", "punctuation.bracket"],
      ["--gap", "property"],
      [":", "punctuation.delimiter"],
      ["10", "number"],
      ["px", "type"],
      [";", "punctuation.delimiter"],
      ["x", "property"],
      [":", "punctuation.delimiter"],
      ["calc", "function.call"],
      ["(", "punctuation.bracket"],
      ["50", "number"],
      ["%", "punctuation.special"],
      ["var", "function.call"],
      ["(", "punctuation.bracket"],
      ["--gap", "variable"],
      [",", "punctuation.delimiter"],
      ["red", "string.special.symbol"],
      [")", "punctuation.bracket"],
      [")", "punctuation.bracket"],
      ["}", "punctuation.bracket"],
    ],
  );
});

test("hex escapes own one terminator and simple escapes stay intact in strings and URLs", () => {
  assert.deepEqual(captures('a{x:"\\41  \\#" url(\\000041f)}').slice(4, -1), [
    ['"', "punctuation.delimiter"],
    ["\\", "string.escape"],
    ["41", "string.escape"],
    [" ", "string.escape"],
    [" ", "string"],
    ["\\#", "string.escape"],
    ['"', "punctuation.delimiter"],
    ["url", "function.call"],
    ["(", "punctuation.bracket"],
    ["\\", "string.escape"],
    ["000041", "string.escape"],
    ["f", "string.special.url"],
    [")", "punctuation.bracket"],
  ]);
});

test("leading and exponent signs use the number capture in stylesheets and inline CSS", () => {
  const expected = [
    ["-", "number"],
    ["1", "number"],
    [".", "number"],
    ["5", "number"],
    ["e", "number"],
    ["+", "number"],
    ["2", "number"],
    ["px", "type"],
    ["+", "number"],
    [".", "number"],
    ["3", "number"],
    ["E", "number"],
    ["-", "number"],
    ["4", "number"],
    ["%", "punctuation.special"],
  ];
  assert.deepEqual(captures("a{x:-1.5e+2px +.3E-4%}").slice(4, -1), expected);
  assert.deepEqual(
    captures("x:-1.5e+2px +.3E-4%", inline_css).slice(2),
    expected,
  );
});

test("An+B signs and digits split only in formula tokens and keep escapes intact", () => {
  assert.deepEqual(captures(":nth-child(2n+1){}").slice(5, -3), [
    ["+", "number"],
    ["1", "number"],
  ]);
  assert.deepEqual(captures(":nth-child(2n + 1){}").slice(5, -3), [
    ["+", "operator"],
    ["1", "number"],
  ]);
  assert.deepEqual(captures(":nth-child(+n - 1){}").slice(3, -3), [
    ["+", "operator"],
    ["n", "string.special.symbol"],
    ["-", "operator"],
    ["1", "number"],
  ]);
  assert.deepEqual(captures(":nth-child(-n-03){}").slice(3, -3), [
    ["-", "operator"],
    ["n", "string.special.symbol"],
    ["-", "operator"],
    ["03", "number"],
  ]);
  assert.deepEqual(captures(":nth-child(2N-1 of .n-1){}").slice(3, -3), [
    ["2", "number"],
    ["N", "type"],
    ["-", "operator"],
    ["1", "number"],
    ["of", "string.special.symbol"],
    [".", "punctuation.delimiter"],
    ["n-1", "type"],
  ]);
  assert.deepEqual(captures(":nth-child(n\\2d 1){}").slice(3, -3), [
    ["n", "string.special.symbol"],
    ["\\", "string.escape"],
    ["2d", "string.escape"],
    [" ", "string.escape"],
    ["1", "number"],
  ]);
  assert.deepEqual(captures(":nth-child(n +){}").slice(3, -3), [
    ["n", "string.special.symbol"],
  ]);
});

test("complete and incomplete priorities highlight the bang but ordinary values do not", () => {
  assert.deepEqual(captures("a{q:{} !important}").slice(6, -1), [
    ["!", "punctuation.special"],
    ["important", "keyword.modifier"],
  ]);
  assert.deepEqual(captures("a{q:{} !im").slice(6), [
    ["!", "punctuation.special"],
    ["im", "string.special.symbol"],
  ]);
  assert.deepEqual(captures("a{q:red !im").slice(4), [
    ["red", "string.special.symbol"],
    ["im", "string.special.symbol"],
  ]);
});

test("inline_css property and variable override the default identifier capture", () => {
  assert.deepEqual(captures("color:var(--a)", inline_css), [
    ["color", "property"],
    [":", "punctuation.delimiter"],
    ["var", "function.call"],
    ["(", "punctuation.bracket"],
    ["--a", "variable"],
    [")", "punctuation.bracket"],
  ]);
});

test("inline_css highlights the at-rule and keeps the next declaration separate", () => {
  assert.deepEqual(captures("@media x{}color:red", inline_css), [
    ["@", "keyword.directive"],
    ["media", "keyword.directive"],
    ["x", "string.special.symbol"],
    ["{", "punctuation.bracket"],
    ["}", "punctuation.bracket"],
    ["color", "property"],
    [":", "punctuation.delimiter"],
    ["red", "string.special.symbol"],
  ]);
});

for (const [name, scope, input] of [
  ["css", "source.css", "a { color: red }"],
  ["inline_css", "source.css.inline", "color: red"],
])
  test(`the CLI accepts the configured ${name} highlight captures`, () => {
    using runner = createTreeSitter();
    const config = JSON.parse(
      readFileSync(join(root, ".tsqueryrc.json"), "utf8"),
    );
    const captures = join(runner.directory, "captures.txt");
    writeFileSync(
      captures,
      Object.keys(config.valid_captures.highlights).join("\n"),
    );
    const result = runner.run(
      [
        "highlight",
        "--check",
        "--captures-path",
        captures,
        "--quiet",
        "--config-path",
        runner.configPath,
        "--scope",
        scope,
      ],
      { input },
    );
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.doesNotMatch(result.stderr, /non-standard highlight capture/i);
  });
