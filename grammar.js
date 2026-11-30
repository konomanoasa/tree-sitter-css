const cssWhitespace = [" ", "\t", "\n", "\r", "\f"];
const outsidePrintableAscii = new RegExp(`[^ -~${cssWhitespace.join("")}]`);
const asciiDelimiters = [..."!#$%&*+-./<=>?@^`|~"];
const invalidSelectorDelimiters = asciiDelimiters.filter(
  (token) => !".&*|>+~".includes(token),
);

const closingDelimiters = {
  ")": "strayParen",
  "]": "strayBracket",
  "}": "strayBrace",
};
const issues = {
  invalidEscape: [
    "_invalid_escape_delimiter",
    "invalid_syntax",
    "invalid_escape",
  ],
  escapedEnd: ["_end", "incomplete_syntax", "missing_escaped_code_point"],
  attributeName: [
    "_attribute_name_boundary",
    "invalid_syntax",
    "missing_identifier",
  ],
  badAttributeName: [
    "_bad_attribute_name",
    "invalid_syntax",
    "invalid_attribute_name",
  ],
  attributeValue: ["_at_bracket", "invalid_syntax", "missing_attribute_value"],
  attributeValueEnd: ["_end", "incomplete_syntax", "missing_attribute_value"],
  attributeMatcher: [
    "_missing_matcher",
    "invalid_syntax",
    "missing_attribute_matcher",
  ],
  matcherEquals: [
    "_matcher_equals_boundary",
    "invalid_syntax",
    "missing_attribute_matcher_equals",
  ],
  matcherEqualsEnd: [
    "_layout_end",
    "incomplete_syntax",
    "missing_attribute_matcher_equals",
  ],
  matcherSpace: ["_space", "invalid_syntax", "unexpected_matcher_whitespace"],
  namespaceSpace: [
    "_space",
    "invalid_syntax",
    "unexpected_namespace_whitespace",
  ],
  badAttributeValue: [
    "_bad_attribute_value",
    "invalid_syntax",
    "invalid_attribute_value",
  ],
  extraModifier: [
    "_attribute_modifier",
    "invalid_syntax",
    "extra_attribute_modifier",
  ],
  badAttributeModifier: [
    "_bad_attribute_modifier",
    "invalid_syntax",
    "invalid_attribute_modifier",
  ],
  argumentBoundary: [
    "_at_parenthesis",
    "invalid_syntax",
    "missing_pseudo_argument",
  ],
  argumentEnd: ["_end", "incomplete_syntax", "missing_pseudo_argument"],
  argumentBeforeOf: ["_lex_of", "invalid_syntax", "missing_pseudo_argument"],
  languageRangeComma: [
    "_before_comma",
    "invalid_syntax",
    "missing_language_range",
  ],
  languageRangeClose: [
    "_at_parenthesis",
    "invalid_syntax",
    "missing_language_range",
  ],
  languageRangeEnd: ["_end", "incomplete_syntax", "missing_language_range"],
  invalidLanguageRange: [
    "_invalid_language_range",
    "invalid_syntax",
    "invalid_pseudo_argument",
  ],
  invalidNth: [
    "_invalid_nth_argument",
    "invalid_syntax",
    "invalid_pseudo_argument",
  ],
  invalidNthChild: [
    "_invalid_nth_child_argument",
    "invalid_syntax",
    "invalid_pseudo_argument",
  ],
  invalidArgument: [
    "_invalid_argument",
    "invalid_syntax",
    "invalid_pseudo_argument",
  ],
  badSelector: [
    "_bad_selector_tokens",
    "invalid_syntax",
    "invalid_selector_token",
  ],
  selectorHtmlMarker: [
    "_html_comment_marker",
    "invalid_syntax",
    "invalid_selector_token",
  ],
  selectorSemicolon: ["_semicolon", "invalid_syntax", "invalid_selector_token"],
  selectorBraceBlock: [
    "_selector_brace_block",
    "invalid_syntax",
    "invalid_selector_token",
  ],
  misplacedType: [
    "_misplaced_type",
    "invalid_syntax",
    "invalid_selector_token",
  ],
  misplacedSubclass: [
    "_post_pseudo_subclass",
    "invalid_syntax",
    "invalid_selector_token",
  ],
  argumentSelectorBoundary: [
    "_argument_selector_boundary",
    "invalid_syntax",
    "missing_selector",
  ],
  emptySelectorArgument: [
    "_at_parenthesis",
    "invalid_syntax",
    "missing_selector",
  ],
  pseudoInReal: [
    "_disallowed_pseudo",
    "invalid_syntax",
    "disallowed_pseudo_element",
  ],
  pseudoInHas: [
    "_disallowed_has_pseudo",
    "invalid_syntax",
    "disallowed_pseudo_element",
  ],
  nestedHas: ["_nested_has_name", "invalid_syntax", "nested_has"],
  strayParen: [
    "_right_paren",
    "invalid_syntax",
    "unexpected_closing_delimiter",
  ],
  strayBracket: [
    "_right_bracket",
    "invalid_syntax",
    "unexpected_closing_delimiter",
  ],
  strayBrace: [
    "_right_brace",
    "invalid_syntax",
    "unexpected_closing_delimiter",
  ],
  customRule: [
    "_custom_rule_prefix",
    "invalid_syntax",
    "custom_property_rule_prefix",
  ],
  ruleBoundary: ["_rule_boundary", "invalid_syntax", "missing_rule_block"],
  ruleEnd: ["_end", "incomplete_syntax", "missing_rule_block"],
  ruleSelector: ["_before_rule_body", "invalid_syntax", "missing_selector"],
  leadingCombinator: [
    "_unexpected_combinator",
    "invalid_syntax",
    "unexpected_combinator",
  ],
  idHash: ["_unrestricted_hash", "invalid_syntax", "invalid_id_hash"],
  selectorBoundary: [
    "_rule_selector_boundary",
    "invalid_syntax",
    "missing_selector",
  ],
  stylesheetBoundary: [
    "_stylesheet_selector_boundary",
    "invalid_syntax",
    "missing_selector",
  ],
  listStart: ["_before_comma", "invalid_syntax", "missing_selector"],
  selectorEnd: ["_end", "incomplete_syntax", "missing_selector"],
  nameBoundary: ["_name_boundary", "invalid_syntax", "missing_identifier"],
  typeName: ["_type_name_boundary", "invalid_syntax", "missing_identifier"],
  typeNameEnd: ["_layout_end", "incomplete_syntax", "missing_identifier"],
  nameEnd: ["_end", "incomplete_syntax", "missing_identifier"],
  colonEnd: ["_end", "incomplete_syntax", "missing_colon"],
  colon: ["_missing_colon", "invalid_syntax", "missing_colon"],
  parenthesis: ["_end", "incomplete_syntax", "missing_parenthesis"],
  bracket: ["_end", "incomplete_syntax", "missing_bracket"],
  brace: ["_end", "incomplete_syntax", "missing_brace"],
  encoding: ["_decode_error", "invalid_syntax", "invalid_encoding"],
  commentEnd: ["_end", "incomplete_syntax", "missing_comment_close"],
  stringEnd: ["_end", "incomplete_syntax", "missing_string_close"],
  stringNewline: ["_at_newline", "invalid_syntax", "missing_string_close"],
  urlEnd: ["_end", "incomplete_syntax", "missing_url_close"],
  urlCharacter: [
    "_bad_url_character",
    "invalid_syntax",
    "invalid_url_character",
  ],
  urlSpace: ["_bad_url_space", "invalid_syntax", "unexpected_url_whitespace"],
  functionEnd: ["_end", "incomplete_syntax", "missing_function_close"],
  blockEnd: ["_end", "incomplete_syntax", "missing_block_close"],
};

const spellingRules = {};
const spellingStarts = [];

function spellingFamily(names, build) {
  for (const name of names) {
    const start = `_lex_${name.replace(/^_/, "")}`;
    spellingStarts.push(start);
    spellingRules[name] = ($) => build($, $[start]);
  }
}

spellingFamily(["number", "_signed_integer", "_signless_integer"], ($, start) =>
  seq(start, $._number_spelling),
);
spellingFamily(["identifier"], ($, start) =>
  choice(
    alias($._plain_identifier, $.identifier_content),
    seq(start, $._name_spelling),
  ),
);
spellingFamily(
  [
    "_ident_eof",
    "_pseudo_name",
    "_modifier",
    "_legacy_pseudo",
    "_of",
    "_nth_name",
    "_odd_even",
    "_n",
    "_negative_n",
    "_n_dash",
    "_negative_n_dash",
    "_n_digits",
    "_negative_n_digits",
    "_custom_name",
    "_unicode_range_name",
  ],
  ($, start) => seq(start, $._name_spelling),
);
spellingFamily(
  [
    "_ordinary_open",
    "_forgiving_open",
    "_not_open",
    "_has_open",
    "_lang_open",
    "_dir_open",
    "_nth_child_open",
    "_nth_open",
    "_var_reference_open",
  ],
  ($, start) => seq(start, $._function_spelling),
);
spellingFamily(["url_start", "_quoted_url_open"], ($, start) =>
  seq(start, $._function_spelling, optional($._url_start_space)),
);
spellingFamily(
  [
    "dimension",
    "_dimension_eof",
    "_n_dimension",
    "_n_dash_dimension",
    "_n_digits_dimension",
  ],
  ($, start) =>
    seq(
      start,
      field("value", alias($._number_spelling, $.number)),
      field("unit", alias($._name_spelling, $.identifier)),
    ),
);
spellingFamily(["hash", "_id_hash", "_hash_eof", "_id_hash_eof"], ($, start) =>
  seq(alias(start, "#"), $._name_spelling),
);
spellingFamily(
  ["at_keyword", "_at_keyword_eof", "_group_keyword"],
  ($, start) => seq(alias(start, "@"), $._name_spelling),
);

const issueRules = {};
for (const [key, [symbol, outcome, reason]] of Object.entries(issues)) {
  issueRules[`_${key}_reason`] = ($) => alias($[symbol], $[reason]);
  issueRules[`_${key}_outcome`] = ($) => alias($[`_${key}_reason`], $[outcome]);
}
function issue($, key) {
  return field("issue", alias($[`_${key}_outcome`], $.syntax_issue));
}

function trailingEscape($, token, type) {
  return seq(alias(token, type), issue($, "escapedEnd"));
}

function string($, quote, content) {
  return seq(
    quote,
    repeat(
      choice(alias(content, $.string_content), $.escape, issue($, "encoding")),
    ),
    choice(quote, issue($, "stringNewline"), issue($, "stringEnd")),
  );
}

function list($, element, first = element) {
  return seq(first, repeat(seq(repeat($._space), element)));
}

function declaration($, name, value) {
  return seq(
    field("name", name),
    repeat(choice($._space, issue($, "encoding"))),
    choice(
      ":",
      alias($._declaration_colon, ":"),
      issue($, "colon"),
      issue($, "colonEnd"),
    ),
    optional(
      seq(
        repeat($._space),
        choice(
          seq(
            field("value", value),
            optional(seq(repeat($._space), field("priority", $.important))),
          ),
          field("priority", $.important),
        ),
      ),
    ),
  );
}

function block($, item, atRule) {
  return seq(
    "{",
    repeat(
      choice(
        $._space,
        ";",
        atRule,
        seq(optional($._item_start), item),
        prec(1, issue($, "encoding")),
        seq($.declaration, repeat($._space), ";"),
      ),
    ),
    optional(seq($.declaration, repeat($._space))),
    choice("}", issue($, "blockEnd")),
  );
}

function atRules($, groupBody, end, prelude = $.at_rule_prelude) {
  const rule = (name, body) =>
    seq(
      field("name", name),
      optional(seq(repeat($._space), field("prelude", prelude))),
      repeat($._space),
      choice(";", field("body", body), end),
    );
  return prec(
    1,
    choice(
      rule($._at_token, alias($._generic_block, $.block)),
      rule(alias($._group_keyword, $.at_keyword), groupBody),
    ),
  );
}

function unexpectedClosers($, closing) {
  return Object.entries(closingDelimiters)
    .filter(([token]) => token !== closing)
    .map(([, reason]) => issue($, reason));
}

function rulePrelude($, first, nested) {
  const closing = nested ? "}" : null;
  const component = componentBefore(
    $,
    nested ? $._component : choice($._component, ";"),
    closing,
  );
  return seq(first, optional(seq(repeat($._space), list($, component))));
}

function styleRule($, selector, end) {
  return choice(
    seq(
      field("selector", selector),
      repeat($._space),
      choice(field("body", $.block), end),
    ),
    seq(issue($, "ruleSelector"), field("body", $.block)),
  );
}

function nestedRuleEnd($) {
  return prec.dynamic(
    -1,
    choice(issue($, "ruleEnd"), issue($, "ruleBoundary")),
  );
}

function qualifiedRuleWithEnd($, prelude, end) {
  return seq(
    field("prelude", alias(prelude, $.qualified_rule_prelude)),
    repeat($._space),
    choice(field("body", $.block), end),
  );
}

function componentBefore($, component, closing) {
  return choice(component, ...unexpectedClosers($, closing));
}

function functionValue($, inner, references = true) {
  const name = field("name", $.function_token);
  return seq(
    references
      ? choice(
          name,
          seq(
            field("name", alias($._var_reference_open, $.function_token)),
            repeat($._space),
            field("reference", $.identifier),
          ),
        )
      : name,
    repeat(componentBefore($, inner, ")")),
    choice(")", issue($, "functionEnd")),
  );
}

function simpleBlock($, open, close, missing, inner) {
  return seq(
    open,
    repeat(componentBefore($, inner, close)),
    choice(close, issue($, missing)),
  );
}

function squareOrRoundBlock($, inner) {
  return choice(
    simpleBlock($, "(", ")", "parenthesis", inner),
    simpleBlock($, "[", "]", "bracket", inner),
  );
}

function innerComponent($, component, curly) {
  return choice(component, alias(curly, $.simple_block), ";", $._space);
}

function commaList($, item, next = item) {
  return seq(item, repeat(seq(repeat($._space), ",", repeat($._space), next)));
}

const ruleSelectors = {
  problem: "_rule_selector_problem",
  end: "selectorBoundary",
};
const argumentSelectors = {
  problem: "_argument_selector_problem",
  end: "argumentSelectorBoundary",
};
const stylesheetSelectors = {
  problem: "_stylesheet_selector_problem",
  end: "stylesheetBoundary",
};

function expectedSelector($, selector, context) {
  return choice(selector, issue($, context.end), issue($, "selectorEnd"));
}

function combinatorTarget($, target, context) {
  return seq(
    repeat($._space),
    repeat(
      seq(
        choice(issue($, "leadingCombinator"), $[context.problem]),
        repeat($._space),
      ),
    ),
    target,
  );
}

function relativeSelector($, selector, context = ruleSelectors) {
  return choice(
    selector,
    seq(
      $.combinator,
      combinatorTarget($, expectedSelector($, selector, context), context),
    ),
  );
}

function complexSelector($, unit, context = ruleSelectors) {
  return seq(
    unit,
    repeat(
      choice(
        seq($.descendant_combinator, repeat($._space), unit),
        prec.dynamic(-1, seq(issue($, "misplacedType"), optional(unit))),
        seq(
          repeat($._space),
          choice(
            prec.dynamic(-1, seq($[context.problem], optional(unit))),
            seq(
              $.combinator,
              combinatorTarget($, expectedSelector($, unit, context), context),
            ),
          ),
        ),
      ),
    ),
  );
}

function selectorList($, item, context = ruleSelectors, first = item) {
  return commaList(
    $,
    choice(first, issue($, "listStart")),
    expectedSelector($, item, context),
  );
}

function requiredSelectorArgument($, list, fieldName = "argument") {
  return choice(
    field(fieldName, list),
    issue($, "emptySelectorArgument"),
    issue($, "selectorEnd"),
  );
}

function selectorItem(
  $,
  selector,
  context = ruleSelectors,
  firstProblem = $[context.problem],
) {
  return choice(
    recoverSelectorItem($, selector, context, firstProblem),
    seq(
      issue($, "leadingCombinator"),
      combinatorTarget(
        $,
        choice(selector, $[issues[context.end][0]], $._end),
        context,
      ),
    ),
  );
}

function recoverSelectorItem(
  $,
  selector,
  context,
  firstProblem = $[context.problem],
) {
  return choice(
    selector,
    prec.dynamic(
      -1,
      seq(
        list($, $[context.problem], firstProblem),
        optional(seq(repeat($._space), selector)),
      ),
    ),
  );
}

function pseudoFunction($, token, argument, nestedHas = false) {
  return seq(
    nestedHas
      ? issue($, "nestedHas")
      : field("name", alias(token, $.function_token)),
    repeat($._space),
    argument,
    repeat($._space),
    choice(")", issue($, "functionEnd")),
  );
}

function identField($, name = $._ident) {
  const identifier = field("name", name);
  return choice(
    identifier,
    issue($, "nameBoundary"),
    issue($, "nameEnd"),
    seq(issue($, "encoding"), choice(identifier, $._name_boundary, $._end)),
  );
}

function selectorOperand($, operand, missing, end) {
  return choice(
    operand,
    prec.dynamic(-1, issue($, missing)),
    issue($, end),
    seq(
      issue($, "encoding"),
      repeat($._operand_gap),
      choice(operand, $[issues[missing][0]], $[issues[end][0]]),
    ),
  );
}

function attributeModifiers($) {
  const followedByGap = (modifier) => seq(modifier, repeat($._operand_gap));
  const invalid = issue($, "badAttributeModifier");
  return seq(
    repeat(followedByGap(invalid)),
    optional(
      seq(
        followedByGap(field("modifier", $._attribute_modifier)),
        repeat(followedByGap(choice(issue($, "extraModifier"), invalid))),
      ),
    ),
  );
}

function requiredArgument($, rule, invalid) {
  return choice(
    field("argument", rule),
    ...(invalid ? [issue($, invalid)] : []),
    issue($, "argumentBoundary"),
    issue($, "argumentEnd"),
  );
}

function pseudoClass($, insideHas) {
  const list = insideHas ? $._has_logical_list : $._real_selector_list;
  const strict = alias(list, $.selector_list);
  const forgiving = alias(list, $.forgiving_selector_list);
  return seq(
    ":",
    choice(
      identField(
        $,
        choice(
          alias($._pseudo_name, $.identifier),
          trailingEscape($, $._ident_eof, $.identifier),
        ),
      ),
      pseudoFunction(
        $,
        $._forgiving_open,
        optional(field("argument", forgiving)),
      ),
      pseudoFunction($, $._not_open, requiredSelectorArgument($, strict)),
      pseudoFunction(
        $,
        $._has_open,
        requiredSelectorArgument($, $.relative_selector_list),
        insideHas,
      ),
      pseudoFunction(
        $,
        $._lang_open,
        requiredArgument($, $.language_range_list),
      ),
      pseudoFunction(
        $,
        $._dir_open,
        requiredArgument($, $._ident, "invalidArgument"),
      ),
      pseudoFunction(
        $,
        $._nth_open,
        requiredArgument($, $.an_plus_b, "invalidNth"),
      ),
      pseudoFunction(
        $,
        $._nth_child_open,
        choice(
          $._nth_child_formula,
          seq(
            $._nth_child_of,
            repeat($._space),
            requiredSelectorArgument($, strict, "of"),
          ),
        ),
      ),
      alias($._pseudo_function, $.function),
    ),
  );
}

function compoundSelector($, pseudo) {
  const subclass = choice(
    $.nesting_selector,
    $.class_selector,
    $.id_selector,
    $.attribute_selector,
    pseudo,
  );
  return seq(choice($.type_selector, subclass), repeat(subclass));
}

function pseudoCompound($, pseudo) {
  return seq(
    $.pseudo_element_selector,
    repeat(choice(pseudo, issue($, "misplacedSubclass"))),
  );
}

function selectorUnit(compound, pseudo) {
  return choice(seq(compound, repeat(pseudo)), repeat1(pseudo));
}

export default grammar({
  name: "css",
  externals: ($) => [
    ...spellingStarts.map((name) => $[name]),
    $._plain_identifier,
    $._percentage_number,
    $._name_text,
    $._name_escape,
    $._last_name_text,
    $._last_name_escape,
    $._url_start_space,
    $._last_digits,
    $._before_fraction,
    $._before_exponent,
    $.url_content,
    $._bad_url_character,
    $._bad_url_space,
    $.bad_url_remnants,
    $._single_text,
    $._double_text,
    $.escape,
    $.comment_content,
    $._decode_error,
    $._at_newline,
    $._end,
    $.descendant_combinator,
    $._before_comma,
    $._name_boundary,
    $._type_name_boundary,
    $._attribute_name_boundary,
    $._at_bracket,
    $._at_parenthesis,
    $._missing_matcher,
    $._layout_end,
    $._matcher_gap,
    $._matcher_equals_boundary,
    $.unicode_range,
    $._important_bang,
    $._item_start,
    $._missing_colon,
    $._declaration_colon,
    $._at_end,
    $._rule_boundary,
    $._before_rule_body,
    $._cdc,
    $._url_escape_eof,
    $._invalid_escape_token,
    $._backslash_delimiter,
    $._error_sentinel,
  ],
  extras: ($) => [$.comment],
  inline: ($) => [$._non_range_atom, $._non_ident_atom, $._selector_unit],
  conflicts: ($) => [
    [$.block, $._declaration_start],
    [$._generic_block, $._declaration_start],
    [$.type_selector, $.declaration],
    [$.declaration, $._component_atom],
    [$.namespace_prefix, $._attribute_name_token],
    [$.namespace_prefix, $._bad_attribute_name],
    [$._invalid_nth_argument],
    [$._invalid_nth_child_argument],
    [$._nth_non_of_component, $.an_plus_b],
    [$._custom_rule_prelude],
    [$._stylesheet_custom_prelude],
    [$._invalid_item_prelude],
    [$._group_unmatched_prelude],
    [$._stylesheet_at_prelude],
    [$._invalid_start_prelude],
    [$._has_pseudo, $._component_atom],
    [$.pseudo_class_selector, $._component_atom],
    [$._invalid_argument],
    [$._invalid_language_range],
    [$.language_range_list, $._invalid_language_range],
    [$._has_pseudo],
    [$._has_logical_list],
    [$._has_compound],
    [$._has_complex],
    [$._unicode_value],
    [$._nested_selector_list],
    [$.pseudo_class_selector],
    [$.an_plus_b],
    [$.language_range_list],
    [$.relative_selector_list],
    [$._real_selector_list],
    [$._real_complex],
    [$.pseudo_compound_selector],
    [$._has_pseudo_compound],
    [$.compound_selector],
    [$.complex_selector],
    [$._stylesheet_complex],
    [$._stylesheet_selector_list],
    [$.selector_list],
    [$._stylesheet_selector_item],
    [$._group_selector_item],
    [$._nested_selector_item],
    [$._real_selector_item],
    [$._has_selector_item],
    [$._relative_selector_item],
    [$.namespace_prefix, $.type_selector],
    [$.qualified_rule_prelude],
    [$.declaration_value],
    [$._custom_value],
    [$.at_rule_prelude],
    [$.declaration],
  ],
  rules: {
    stylesheet: ($) =>
      repeat(
        choice(
          $._space,
          $.style_rule,
          alias($._invalid_start_rule, $.qualified_rule),
          alias($._custom_property_rule, $.qualified_rule),
          alias($._stylesheet_at_rule, $.at_rule),
          $._html_comment_marker,
          prec(1, issue($, "encoding")),
        ),
      ),
    style_rule: ($) =>
      styleRule(
        $,
        alias($._stylesheet_selector_list, $.selector_list),
        issue($, "ruleEnd"),
      ),
    _stylesheet_selector_list: ($) => {
      const complex = alias($._stylesheet_complex, $.complex_selector);
      return selectorList(
        $,
        $._stylesheet_selector_item,
        stylesheetSelectors,
        selectorItem(
          $,
          complex,
          stylesheetSelectors,
          $._initial_selector_problem,
        ),
      );
    },
    _stylesheet_selector_item: ($) =>
      selectorItem(
        $,
        alias($._stylesheet_complex, $.complex_selector),
        stylesheetSelectors,
      ),
    _stylesheet_complex: ($) =>
      complexSelector($, $._selector_unit, stylesheetSelectors),
    _group_style_rule: ($) => styleRule($, $.selector_list, nestedRuleEnd($)),
    _nested_style_rule: ($) =>
      styleRule(
        $,
        alias($._nested_selector_list, $.relative_selector_list),
        nestedRuleEnd($),
      ),
    _nested_selector_list: ($) => {
      const relative = alias($._nested_relative_selector, $.relative_selector);
      return selectorList($, $._nested_selector_item, ruleSelectors, relative);
    },
    _nested_selector_item: ($) =>
      recoverSelectorItem(
        $,
        alias($._nested_relative_selector, $.relative_selector),
        ruleSelectors,
      ),
    _nested_relative_selector: ($) => relativeSelector($, $.complex_selector),
    nesting_selector: () => "&",
    selector_list: ($) =>
      selectorList(
        $,
        $._group_selector_item,
        ruleSelectors,
        selectorItem($, $.complex_selector, ruleSelectors, $._selector_problem),
      ),
    _group_selector_item: ($) => selectorItem($, $.complex_selector),
    _real_selector_list: ($) =>
      selectorList($, $._real_selector_item, argumentSelectors),
    _real_selector_item: ($) =>
      selectorItem(
        $,
        alias($._real_complex, $.complex_selector),
        argumentSelectors,
      ),
    relative_selector_list: ($) =>
      selectorList($, $._relative_selector_item, argumentSelectors),
    _relative_selector_item: ($) =>
      recoverSelectorItem($, $.relative_selector, argumentSelectors),
    relative_selector: ($) =>
      relativeSelector(
        $,
        alias($._has_complex, $.complex_selector),
        argumentSelectors,
      ),
    complex_selector: ($) => complexSelector($, $._selector_unit),
    _real_complex: ($) =>
      complexSelector(
        $,
        selectorUnit($.compound_selector, issue($, "pseudoInReal")),
        argumentSelectors,
      ),
    _has_complex: ($) =>
      complexSelector(
        $,
        selectorUnit(
          alias($._has_compound, $.compound_selector),
          issue($, "pseudoInHas"),
        ),
        argumentSelectors,
      ),
    _has_logical_list: ($) =>
      selectorList($, $._has_selector_item, argumentSelectors),
    _has_selector_item: ($) =>
      selectorItem(
        $,
        alias($._has_complex, $.complex_selector),
        argumentSelectors,
      ),
    _disallowed_pseudo: ($) => $.pseudo_compound_selector,
    _disallowed_has_pseudo: ($) =>
      alias($._has_pseudo_compound, $.pseudo_compound_selector),
    _argument_selector_boundary: ($) =>
      choice($._before_comma, $._at_parenthesis),
    _stylesheet_selector_boundary: ($) =>
      choice($._before_comma, $._before_rule_body),
    _rule_selector_boundary: ($) =>
      choice($._stylesheet_selector_boundary, $._rule_boundary),
    _initial_selector_problem: ($) =>
      choice(
        issue($, "badSelector"),
        issue($, "encoding"),
        issue($, "invalidEscape"),
      ),
    _selector_problem: ($) =>
      choice($._initial_selector_problem, issue($, "selectorHtmlMarker")),
    _rule_selector_problem: ($) =>
      choice($._selector_problem, ...unexpectedClosers($, "}")),
    _stylesheet_selector_problem: ($) =>
      choice(
        $._selector_problem,
        issue($, "selectorSemicolon"),
        ...unexpectedClosers($, null),
      ),
    _argument_selector_problem: ($) =>
      choice(
        $._selector_problem,
        issue($, "selectorSemicolon"),
        issue($, "selectorBraceBlock"),
        ...unexpectedClosers($, ")"),
      ),
    _selector_brace_block: ($) => alias($._curly_block, $.simple_block),
    _misplaced_type: ($) => $.type_selector,
    _invalid_nth_argument: ($) =>
      prec.dynamic(-1, list($, componentBefore($, $._nth_component, ")"))),
    _invalid_nth_child_argument: ($) =>
      prec.dynamic(
        -1,
        list($, componentBefore($, $._nth_non_of_component, ")")),
      ),
    _nth_component: ($) =>
      choice($._nth_non_of_component, alias($._of, $.identifier)),
    _nth_non_of_component: ($) =>
      choice(
        $._non_ident_atom,
        alias($._nth_name, $.identifier),
        trailingEscape($, $._ident_eof, $.identifier),
        $._at_token,
        $.function,
        $.simple_block,
        alias($._curly_block, $.simple_block),
        ";",
        alias("+", $.delimiter),
        alias("-", $.delimiter),
        ...[
          $._odd_even,
          $._n,
          $._negative_n,
          $._n_dash,
          $._negative_n_dash,
          $._n_digits,
          $._negative_n_digits,
        ].map((token) => alias(token, $.identifier)),
        ...[$._signed_integer, $._signless_integer].map((token) =>
          alias(token, $.number),
        ),
        ...[$._n_dimension, $._n_dash_dimension, $._n_digits_dimension].map(
          (token) => alias(token, $.dimension),
        ),
      ),
    _invalid_argument: ($) =>
      prec.dynamic(
        -1,
        list(
          $,
          componentBefore(
            $,
            choice($._component, alias($._curly_block, $.simple_block), ";"),
            ")",
          ),
        ),
      ),
    _bad_selector_tokens: ($) =>
      prec.right(
        repeat1(
          choice(
            $.number,
            $.percentage,
            $._dimension_token,
            $.string,
            $.url,
            $.function,
            $._at_token,
            alias($._round_block, $.simple_block),
            alias($._bad_selector_delimiter, $.delimiter),
            alias($._backslash_delimiter, $.delimiter),
          ),
        ),
      ),
    _selector_unit: ($) =>
      selectorUnit($.compound_selector, $.pseudo_compound_selector),
    _post_pseudo_subclass: ($) =>
      choice(
        $.class_selector,
        $.id_selector,
        $.attribute_selector,
        $.nesting_selector,
      ),
    compound_selector: ($) => compoundSelector($, $.pseudo_class_selector),
    _has_compound: ($) =>
      compoundSelector($, alias($._has_pseudo, $.pseudo_class_selector)),
    pseudo_compound_selector: ($) => pseudoCompound($, $.pseudo_class_selector),
    _has_pseudo_compound: ($) =>
      pseudoCompound($, alias($._has_pseudo, $.pseudo_class_selector)),
    combinator: () => choice(">", "+", "~", seq("|", "|")),
    _unexpected_combinator: ($) => $.combinator,
    namespace_prefix: ($) => seq(optional(choice($._ident, "*")), "|"),
    type_selector: ($) => {
      const name = field(
        "name",
        choice($._ident, alias($._unicode_range_name, $.identifier), "*"),
      );
      return choice(
        name,
        seq(
          $.namespace_prefix,
          repeat(issue($, "namespaceSpace")),
          selectorOperand($, name, "typeName", "typeNameEnd"),
        ),
      );
    },
    class_selector: ($) => seq(".", identField($)),
    id_selector: ($) =>
      choice(
        field(
          "name",
          choice(
            alias($._id_hash, $.hash),
            trailingEscape($, $._id_hash_eof, $.hash),
          ),
        ),
        issue($, "idHash"),
      ),
    _unrestricted_hash: ($) => $._hash_token,
    attribute_selector: ($) =>
      seq(
        "[",
        repeat($._space),
        $._attribute_name,
        repeat($._operand_gap),
        optional($._attribute_comparison),
        choice("]", issue($, "bracket")),
      ),
    _operand_gap: ($) => choice($._space, issue($, "encoding")),
    _attribute_name: ($) =>
      selectorOperand(
        $,
        choice(
          $._attribute_name_token,
          seq(
            $.namespace_prefix,
            repeat(issue($, "namespaceSpace")),
            $._attribute_local_name,
          ),
        ),
        "attributeName",
        "nameEnd",
      ),
    _attribute_local_name: ($) =>
      selectorOperand($, $._attribute_name_token, "attributeName", "nameEnd"),
    _attribute_name_token: ($) =>
      choice(field("name", $._ident), issue($, "badAttributeName")),
    _bad_attribute_name: ($) =>
      choice(alias("*", $.delimiter), $.string, $._bad_attribute_value),
    _attribute_comparison: ($) =>
      seq(
        choice(
          field("operator", $.attribute_matcher),
          prec.dynamic(-1, issue($, "attributeMatcher")),
        ),
        repeat($._space),
        $._attribute_value,
        repeat($._operand_gap),
        attributeModifiers($),
      ),
    _attribute_value: ($) =>
      selectorOperand(
        $,
        choice(
          field("value", choice($._ident, $.string)),
          issue($, "badAttributeValue"),
        ),
        "attributeValue",
        "attributeValueEnd",
      ),
    _bad_attribute_value: ($) =>
      choice(
        $._html_comment_marker,
        issue($, "invalidEscape"),
        $.number,
        $._dimension_token,
        $.percentage,
        $._hash_token,
        $._at_token,
        $._delimiter_token,
        ":",
        ",",
        ";",
        ")",
        "}",
        $.url,
        $.function,
        $.simple_block,
        alias($._curly_block, $.simple_block),
      ),
    _attribute_modifier: ($) => alias($._modifier, $.identifier),
    _bad_attribute_modifier: ($) =>
      choice($._ident, $.string, $._bad_attribute_value),
    attribute_matcher: ($) =>
      choice(
        "=",
        seq(
          choice("~", "|", "^", "$", "*"),
          choice(
            "=",
            seq(
              $._matcher_gap,
              repeat(choice(issue($, "matcherSpace"), issue($, "encoding"))),
              "=",
            ),
            prec.dynamic(-1, issue($, "matcherEquals")),
            prec.dynamic(-1, issue($, "matcherEqualsEnd")),
          ),
        ),
      ),
    pseudo_class_selector: ($) => pseudoClass($, false),
    _has_pseudo: ($) => pseudoClass($, true),
    _nested_has_name: ($) => alias($._has_open, $.function_token),
    pseudo_element_selector: ($) =>
      seq(
        ":",
        choice(
          field("name", alias($._legacy_pseudo, $.identifier)),
          seq(
            ":",
            choice(identField($), alias($._pseudo_function, $.function)),
          ),
        ),
      ),
    language_range_list: ($) => {
      const item = choice(
        $._language_range,
        issue($, "invalidLanguageRange"),
        issue($, "languageRangeComma"),
      );
      return commaList(
        $,
        item,
        choice(
          item,
          issue($, "languageRangeClose"),
          issue($, "languageRangeEnd"),
        ),
      );
    },
    _language_range: ($) => choice($._ident, $.string),
    _invalid_language_range: ($) => {
      const component = choice($._language_range, $._non_range_component);
      return list(
        $,
        component,
        choice(
          $._non_range_component,
          seq($._language_range, repeat($._space), component),
        ),
      );
    },
    _non_range_component: ($) =>
      componentBefore(
        $,
        choice(
          $._non_range_atom,
          $._at_token,
          $.function,
          $.simple_block,
          alias($._curly_block, $.simple_block),
          ";",
        ),
        ")",
      ),
    _nth_child_formula: ($) =>
      requiredArgument($, $.an_plus_b, "invalidNthChild"),
    _nth_child_of: ($) =>
      choice(
        seq($._nth_child_formula, repeat($._space), alias($._of, $.identifier)),
        seq(
          issue($, "argumentBeforeOf"),
          alias($._name_spelling, $.identifier),
        ),
      ),
    an_plus_b: ($) =>
      choice(
        alias($._odd_even, $.identifier),
        alias($._signed_integer, $.number),
        alias($._signless_integer, $.number),
        alias($._n_digits_dimension, $.dimension),
        seq(optional("+"), alias($._n_digits, $.identifier)),
        alias($._negative_n_digits, $.identifier),
        seq(
          choice(
            alias($._n_dimension, $.dimension),
            seq(optional("+"), alias($._n, $.identifier)),
            alias($._negative_n, $.identifier),
          ),
          optional(
            seq(
              repeat($._space),
              choice(
                alias($._signed_integer, $.number),
                seq(
                  choice("+", "-"),
                  repeat($._space),
                  alias($._signless_integer, $.number),
                ),
              ),
            ),
          ),
        ),
        seq(
          choice(
            alias($._n_dash_dimension, $.dimension),
            seq(optional("+"), alias($._n_dash, $.identifier)),
            alias($._negative_n_dash, $.identifier),
          ),
          repeat($._space),
          alias($._signless_integer, $.number),
        ),
      ),
    block: ($) =>
      block(
        $,
        choice(
          alias($._nested_style_rule, $.style_rule),
          alias($._invalid_start_item, $.qualified_rule),
        ),
        alias($._nested_at_rule, $.at_rule),
      ),
    _generic_block: ($) => block($, $.qualified_rule, $.at_rule),
    _group_block: ($) =>
      seq(
        "{",
        repeat(
          choice(
            $._space,
            ";",
            alias($._group_style_rule, $.style_rule),
            alias($._group_unmatched_rule, $.qualified_rule),
            alias($._group_custom_property_rule, $.qualified_rule),
            $.at_rule,
            prec(1, issue($, "encoding")),
          ),
        ),
        choice("}", issue($, "blockEnd")),
      ),
    _custom_property_rule: ($) =>
      qualifiedRuleWithEnd(
        $,
        $._stylesheet_custom_prelude,
        issue($, "ruleEnd"),
      ),
    _group_custom_property_rule: ($) =>
      qualifiedRuleWithEnd($, $._custom_rule_prelude, nestedRuleEnd($)),
    _stylesheet_custom_prelude: ($) =>
      rulePrelude($, issue($, "customRule"), false),
    _custom_rule_prelude: ($) => rulePrelude($, issue($, "customRule"), true),
    _custom_rule_prefix: ($) =>
      seq(
        field("name", alias($._custom_name, $.identifier)),
        repeat($._space),
        ":",
      ),
    _invalid_start_rule: ($) =>
      qualifiedRuleWithEnd($, $._invalid_start_prelude, issue($, "ruleEnd")),
    _invalid_start_item: ($) =>
      qualifiedRuleWithEnd($, $._invalid_item_prelude, nestedRuleEnd($)),
    _invalid_start_prelude: ($) =>
      rulePrelude(
        $,
        choice(...unexpectedClosers($, null), issue($, "selectorSemicolon")),
        false,
      ),
    _invalid_item_prelude: ($) =>
      rulePrelude(
        $,
        choice(
          ...unexpectedClosers($, "}"),
          issue($, "badSelector"),
          issue($, "selectorHtmlMarker"),
        ),
        true,
      ),
    _group_unmatched_rule: ($) =>
      qualifiedRuleWithEnd($, $._group_unmatched_prelude, nestedRuleEnd($)),
    _group_unmatched_prelude: ($) =>
      rulePrelude($, choice(...unexpectedClosers($, "}")), true),
    qualified_rule: ($) => {
      const body = field("body", alias($._generic_block, $.block));
      return choice(
        body,
        seq(
          field("prelude", $.qualified_rule_prelude),
          repeat($._space),
          choice(body, nestedRuleEnd($)),
        ),
      );
    },
    qualified_rule_prelude: ($) =>
      seq(
        componentBefore($, $._non_at_component, "}"),
        repeat(seq(repeat($._space), componentBefore($, $._component, "}"))),
      ),
    _stylesheet_at_rule: ($) =>
      atRules(
        $,
        alias($._group_block, $.block),
        $._end,
        alias($._stylesheet_at_prelude, $.at_rule_prelude),
      ),
    _stylesheet_at_prelude: ($) =>
      list($, choice(componentBefore($, $._component, "}"), "}")),
    at_rule: ($) => atRules($, alias($._group_block, $.block), $._at_end),
    _nested_at_rule: ($) => atRules($, $.block, $._at_end),
    at_rule_prelude: ($) => list($, componentBefore($, $._component, "}")),
    declaration: ($) =>
      seq(
        optional($._declaration_start),
        choice(
          declaration($, $._ident, $.declaration_value),
          declaration(
            $,
            alias($._unicode_range_name, $.identifier),
            alias($._unicode_value, $.declaration_value),
          ),
          declaration(
            $,
            alias($._custom_name, $.identifier),
            alias($._custom_value, $.declaration_value),
          ),
        ),
      ),
    _declaration_start: ($) => $._item_start,
    declaration_value: ($) =>
      choice(
        list($, componentBefore($, $._component, "}")),
        prec.dynamic(1, alias($._curly_block, $.simple_block)),
      ),
    _unicode_value: ($) =>
      choice(
        list($, componentBefore($, $._unicode_component, "}")),
        prec.dynamic(1, alias($._unicode_curly, $.simple_block)),
      ),
    _custom_value: ($) =>
      list(
        $,
        componentBefore(
          $,
          choice($._component, alias($._curly_block, $.simple_block)),
          "}",
        ),
      ),
    important: ($) =>
      prec.dynamic(
        1,
        seq(
          alias($._important_bang, "!"),
          repeat($._space),
          field("name", $.identifier),
        ),
      ),
    _component: ($) => choice($._at_token, $._non_at_component),
    _non_at_component: ($) =>
      choice($._component_atom, $.function, $.simple_block),
    _component_atom: ($) =>
      choice(
        $._ident,
        alias($._unicode_range_name, $.identifier),
        $._non_ident_atom,
      ),
    _non_ident_atom: ($) => choice($._non_range_atom, $.string, ","),
    _non_range_atom: ($) =>
      choice(
        $.number,
        $._dimension_token,
        $.percentage,
        $.url,
        $._hash_token,
        $._html_comment_marker,
        $._delimiter_token,
        issue($, "invalidEscape"),
        ":",
        issue($, "encoding"),
      ),
    _inner_component: ($) => innerComponent($, $._component, $._curly_block),
    simple_block: ($) => squareOrRoundBlock($, $._inner_component),
    _round_block: ($) =>
      simpleBlock($, "(", ")", "parenthesis", $._inner_component),
    _curly_block: ($) => simpleBlock($, "{", "}", "brace", $._inner_component),
    function: ($) => functionValue($, $._inner_component),
    _pseudo_function: ($) => functionValue($, $._inner_component, false),
    _unicode_component: ($) =>
      choice(
        $._component_atom,
        $._at_token,
        $.unicode_range,
        alias($._unicode_function, $.function),
        alias($._unicode_block, $.simple_block),
      ),
    _unicode_inner: ($) =>
      innerComponent($, $._unicode_component, $._unicode_curly),
    _unicode_block: ($) => squareOrRoundBlock($, $._unicode_inner),
    _unicode_curly: ($) => simpleBlock($, "{", "}", "brace", $._unicode_inner),
    _unicode_function: ($) => functionValue($, $._unicode_inner),
    string: ($) =>
      choice(string($, "'", $._single_text), string($, '"', $._double_text)),
    url: ($) =>
      seq(
        $.url_start,
        optional($._space),
        optional(
          choice(
            seq(
              repeat1(
                choice(
                  $.url_content,
                  $.escape,
                  trailingEscape($, $._url_escape_eof, $.escape),
                  issue($, "encoding"),
                ),
              ),
              optional(
                choice(
                  $._space,
                  seq(
                    choice(issue($, "urlSpace"), issue($, "urlCharacter")),
                    repeat(choice($.bad_url_remnants, issue($, "encoding"))),
                  ),
                ),
              ),
            ),
            seq(
              issue($, "urlCharacter"),
              repeat(choice($.bad_url_remnants, issue($, "encoding"))),
            ),
          ),
        ),
        choice(")", issue($, "urlEnd")),
      ),
    comment: ($) =>
      seq(
        "/*",
        repeat(choice($.comment_content, issue($, "encoding"))),
        choice("*/", issue($, "commentEnd")),
      ),
    _delimiter_token: ($) =>
      choice($.delimiter, alias($._backslash_delimiter, $.delimiter)),
    delimiter: () =>
      token(prec(-1, choice(...asciiDelimiters, outsidePrintableAscii))),
    _bad_selector_delimiter: () =>
      token(
        prec(-1, choice(...invalidSelectorDelimiters, outsidePrintableAscii)),
      ),
    _space: () => token(repeat1(choice(...cssWhitespace))),
    _ident: ($) =>
      choice($.identifier, trailingEscape($, $._ident_eof, $.identifier)),
    _dimension_token: ($) =>
      choice($.dimension, trailingEscape($, $._dimension_eof, $.dimension)),
    _hash_token: ($) => choice($.hash, trailingEscape($, $._hash_eof, $.hash)),
    _at_token: ($) =>
      choice($.at_keyword, trailingEscape($, $._at_keyword_eof, $.at_keyword)),
    _invalid_escape_delimiter: ($) =>
      alias($._invalid_escape_token, $.delimiter),
    _right_paren: () => ")",
    _html_comment_marker: ($) => choice("<!--", alias($._cdc, "-->")),
    _semicolon: () => ";",
    _right_bracket: () => "]",
    _right_brace: () => "}",
    _name_spelling: ($) =>
      seq(
        repeat(
          choice(
            alias($._name_text, $.identifier_content),
            alias($._name_escape, $.escape),
          ),
        ),
        choice(
          alias($._last_name_text, $.identifier_content),
          alias($._last_name_escape, $.escape),
        ),
      ),
    _number_spelling: ($) => {
      const last = alias($._last_digits, $.number_digits);
      const exponent = seq(
        alias($._before_exponent, $.number_digits),
        $.exponent_marker,
        optional($.exponent_sign),
        last,
      );
      const fraction = seq($.decimal_point, choice(last, exponent));
      return seq(
        optional($.number_sign),
        choice(
          last,
          exponent,
          fraction,
          seq(alias($._before_fraction, $.number_digits), fraction),
        ),
      );
    },
    number_sign: () => token.immediate(choice("+", "-")),
    decimal_point: () => token.immediate("."),
    exponent_marker: () => token.immediate(choice("e", "E")),
    exponent_sign: () => token.immediate(choice("+", "-")),
    percentage: ($) =>
      seq(
        $._percentage_number,
        field("value", alias($._number_spelling, $.number)),
        "%",
      ),
    _function_spelling: ($) =>
      seq(field("name", alias($._name_spelling, $.identifier)), "("),
    function_token: ($) => choice($._ordinary_open, $._quoted_url_open),
    ...spellingRules,
    ...issueRules,
  },
});
