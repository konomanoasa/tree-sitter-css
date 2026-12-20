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
  invalidEscape: ["_invalid_escape_delimiter", "invalid_escape"],
  escapedEnd: ["_end", "missing_escaped_code_point"],
  escapedEndSegment: ["_line_segment_end", "missing_escaped_code_point"],
  attributeName: ["_attribute_name_boundary", "missing_identifier"],
  badAttributeName: ["_bad_attribute_name", "invalid_attribute_name"],
  attributeValue: ["_at_bracket", "missing_attribute_value"],
  attributeValueEnd: ["_end", "missing_attribute_value"],
  attributeMatcher: ["_missing_matcher", "missing_attribute_matcher"],
  matcherEquals: [
    "_matcher_equals_boundary",
    "missing_attribute_matcher_equals",
  ],
  matcherEqualsEnd: ["_layout_end", "missing_attribute_matcher_equals"],
  matcherSpace: ["_space", "unexpected_matcher_whitespace"],
  namespaceSpace: ["_space", "unexpected_namespace_whitespace"],
  dashedAttributeName: ["_dashed_token", "invalid_attribute_name"],
  badAttributeValue: ["_bad_attribute_value", "invalid_attribute_value"],
  extraModifier: ["_attribute_modifier", "extra_attribute_modifier"],
  badAttributeModifier: [
    "_bad_attribute_modifier",
    "invalid_attribute_modifier",
  ],
  argumentBoundary: ["_at_parenthesis", "missing_pseudo_argument"],
  argumentEnd: ["_end", "missing_pseudo_argument"],
  argumentBeforeOf: ["_lex_of", "missing_pseudo_argument"],
  languageRangeComma: ["_before_comma", "missing_language_range"],
  languageRangeClose: ["_at_parenthesis", "missing_language_range"],
  languageRangeEnd: ["_end", "missing_language_range"],
  invalidLanguageRange: ["_invalid_language_range", "invalid_pseudo_argument"],
  invalidNth: ["_invalid_nth_argument", "invalid_pseudo_argument"],
  invalidNthChild: ["_invalid_nth_child_argument", "invalid_pseudo_argument"],
  invalidArgument: ["_invalid_argument", "invalid_pseudo_argument"],
  badSelector: ["_bad_selector_tokens", "invalid_selector_token"],
  initialBadSelector: [
    "_initial_bad_selector_tokens",
    "invalid_selector_token",
  ],
  selectorHtmlMarker: ["_html_comment_marker", "invalid_selector_token"],
  selectorSemicolon: ["_semicolon", "invalid_selector_token"],
  selectorBraceBlock: ["_curly_block", "invalid_selector_token"],
  misplacedType: ["_misplaced_type", "invalid_selector_token"],
  misplacedSubclass: ["_post_pseudo_subclass", "invalid_selector_token"],
  argumentSelectorBoundary: ["_argument_selector_boundary", "missing_selector"],
  emptySelectorArgument: ["_at_parenthesis", "missing_selector"],
  pseudoInReal: ["_disallowed_pseudo", "disallowed_pseudo_element"],
  pseudoInHas: ["_disallowed_has_pseudo", "disallowed_pseudo_element"],
  nestedHas: ["_nested_has_name", "nested_has"],
  strayParen: ["_right_paren", "unexpected_closing_delimiter"],
  strayBracket: ["_right_bracket", "unexpected_closing_delimiter"],
  strayBrace: ["_right_brace", "unexpected_closing_delimiter"],
  customRule: ["_custom_property_prefix", "custom_property_rule_prefix"],
  disallowedDeclaration: ["_disallowed_declaration", "disallowed_declaration"],
  ruleSemicolon: ["_before_semicolon", "missing_rule_block"],
  ruleClose: ["_before_right_brace", "missing_rule_block"],
  ruleEnd: ["_end", "missing_rule_block"],
  ruleSelector: ["_before_rule_body", "missing_selector"],
  leadingCombinator: ["_unexpected_combinator", "unexpected_combinator"],
  idHash: ["_unrestricted_hash", "invalid_id_hash"],
  selectorBoundary: ["_rule_selector_boundary", "missing_selector"],
  stylesheetBoundary: ["_stylesheet_selector_boundary", "missing_selector"],
  listStart: ["_before_comma", "missing_selector"],
  selectorEnd: ["_end", "missing_selector"],
  nameBoundary: ["_name_boundary", "missing_identifier"],
  typeName: ["_type_name_boundary", "missing_identifier"],
  localNameEnd: ["_layout_end", "missing_identifier"],
  nameEnd: ["_end", "missing_identifier"],
  colonEnd: ["_end", "missing_colon"],
  colon: ["_missing_colon", "missing_colon"],
  parenthesis: ["_end", "missing_parenthesis"],
  parenthesisSegment: ["_segment_end", "missing_parenthesis"],
  bracket: ["_end", "missing_bracket"],
  bracketSegment: ["_segment_end", "missing_bracket"],
  brace: ["_end", "missing_brace"],
  braceSegment: ["_segment_end", "missing_brace"],
  encoding: ["_decode_error", "invalid_encoding"],
  nameEncoding: ["_name_error", "invalid_encoding"],
  escapedEncoding: ["_escaped_decode_error", "invalid_encoding"],
  commentEnd: ["_end", "missing_comment_close"],
  commentEndSegment: ["_segment_end", "missing_comment_close"],
  stringEnd: ["_end", "missing_string_close"],
  stringEndSegment: ["_line_segment_end", "missing_string_close"],
  stringNewline: ["_at_newline", "missing_string_close"],
  urlEnd: ["_end", "missing_url_close"],
  urlEndSegment: ["_segment_end", "missing_url_close"],
  urlCharacter: ["_bad_url_character", "invalid_url_character"],
  urlSpace: ["_bad_url_space", "unexpected_url_whitespace"],
  functionEnd: ["_end", "missing_function_close"],
  functionEndSegment: ["_segment_end", "missing_function_close"],
  blockEnd: ["_end", "missing_block_close"],
};

const unfinished = {
  pseudoUrlName: ["_pseudo_url_name_boundary", "missing_identifier"],
  pseudoUrlToken: ["_partial_selector_url", "invalid_selector_token"],
  priority: ["_partial_priority", "incomplete_priority"],
  partialAt: ["_partial_at", "invalid_selector_token"],
  partialCdo: ["_partial_cdo", "invalid_selector_token"],
  partialId: ["_partial_id", "invalid_selector_token"],
  partialIdHash: ["_partial_id_hash", "invalid_id_hash"],
  partialType: ["_partial_name", "invalid_selector_token"],
  partialColumn: ["_misplaced_bar", "invalid_selector_token"],
  partialName: ["_partial_name", "missing_identifier"],
  partialAttributeStar: ["_partial_star", "invalid_attribute_name"],
  partialAttributeName: ["_partial_name", "invalid_attribute_name"],
  partialAttributeValue: ["_partial_name", "invalid_attribute_value"],
  partialArgument: ["_partial_name", "invalid_pseudo_argument"],
  partialNth: ["_partial_nth", "invalid_pseudo_argument"],
  partialModifier: ["_partial_modifier", "invalid_attribute_modifier"],
  partialArgumentComment: ["_partial_comment", "invalid_pseudo_argument"],
  partialValueComment: ["_partial_comment", "invalid_attribute_value"],
  partialNameComment: ["_partial_comment", "invalid_attribute_name"],
  partialSelectorComment: ["_partial_comment", "invalid_selector_token"],
  partialAttributeComment: ["_partial_comment", "invalid_attribute_modifier"],
  partialOf: ["_partial_of_word", "invalid_pseudo_argument"],
  partialPseudo: ["_partial_pseudo", "disallowed_pseudo_element"],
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

function dimensionFamily(names, unit) {
  spellingFamily(names, ($, start) =>
    seq(
      start,
      field("value", alias($._number_spelling, $.number)),
      field("unit", alias($[unit], $.identifier)),
    ),
  );
}

function nameSpelling($, nth) {
  const piece = (last) =>
    choice(
      alias(last ? $._last_name_text : $._name_text, $.identifier_content),
      alias(last ? $._last_name_escape : $._name_escape, $.escape),
      ...(nth
        ? [
            alias(last ? $._last_nth_dash : $._nth_dash, "-"),
            alias(last ? $._last_nth_digits : $._nth_digits, $.number_digits),
          ]
        : []),
    );
  return seq(
    repeat(
      choice(
        piece(false),
        alias($._hex_escape, $.escape),
        issue($, "nameEncoding"),
        alias($._escape_with_error, $.escape),
      ),
    ),
    choice(piece(true), $._name_end),
  );
}

spellingFamily(
  ["number", "_signed_integer", "_signless_integer", "_dashed_number"],
  ($, start) => seq(start, $._number_spelling),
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
    "_legacy_pseudo_eof",
    "_of",
    "_nth_name",
    "_odd_even",
    "_custom_name",
    "_unicode_range_name",
  ],
  ($, start) => seq(start, $._name_spelling),
);
spellingFamily(
  [
    "_n",
    "_negative_n",
    "_n_dash",
    "_negative_n_dash",
    "_n_digits",
    "_negative_n_digits",
  ],
  ($, start) => seq(start, $._nth_spelling),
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
dimensionFamily(["dimension", "_dimension_eof"], "_name_spelling");
dimensionFamily(
  ["_n_dimension", "_n_dash_dimension", "_n_digits_dimension"],
  "_nth_spelling",
);
spellingFamily(["hash", "_id_hash", "_hash_eof", "_id_hash_eof"], ($, start) =>
  seq(alias(start, "#"), $._name_spelling),
);
spellingFamily(
  ["at_keyword", "_at_keyword_eof", "_group_keyword", "_layer_keyword"],
  ($, start) => seq(alias(start, "@"), $._name_spelling),
);

const issueRules = {};
for (const [key, [symbol, reason]] of Object.entries({
  ...issues,
  ...unfinished,
})) {
  const outcome =
    key in unfinished || ["_end", "_layout_end"].includes(symbol)
      ? "incomplete_syntax"
      : "invalid_syntax";
  issueRules[`_${key}_reason`] = ($) => alias($[symbol], $[reason]);
  issueRules[`_${key}_outcome`] = ($) => alias($[`_${key}_reason`], $[outcome]);
}
function issue($, key) {
  return field("issue", alias($[`_${key}_outcome`], $.syntax_issue));
}

function unclosed($, key) {
  return choice(issue($, key), issue($, `${key}Segment`));
}

function trailingEscape($, token, type) {
  return seq(alias(token, type), unclosed($, "escapedEnd"));
}

function badUrlTail($, reason) {
  return seq(
    issue($, reason),
    repeat(
      choice(
        $.bad_url_remnants,
        alias($._escape_with_error, $.escape),
        issue($, "encoding"),
      ),
    ),
  );
}

function list($, element, first = element) {
  return seq(first, repeat(seq(repeat($._space), element)));
}

function declarationTail($, value, ...alternatives) {
  return optional(
    seq(
      repeat($._space),
      choice(
        seq(field("value", value), optional($._trailing_priority)),
        ...alternatives,
        field("priority", $.important),
      ),
    ),
  );
}

function block($, rule, declaration) {
  const entry = seq(declaration, repeat($._space));
  return seq(
    "{",
    repeat(
      choice(
        $._space,
        ";",
        rule,
        prec(1, issue($, "encoding")),
        seq(entry, ";"),
      ),
    ),
    optional(entry),
    choice("}", issue($, "blockEnd")),
  );
}

function mixedBlock($, item, atRule) {
  return block(
    $,
    choice(atRule, seq(optional($._item_start), item)),
    choice($.declaration, $._unicode_declaration_with_comment),
  );
}

function spacedPrelude($, prelude) {
  const spaces = repeat($._space);
  return choice(
    repeat1($._space),
    seq(spaces, field("prelude", prelude), spaces),
  );
}

function atRules($, groupBody, stylesheet = false) {
  const prelude = stylesheet ? $._stylesheet_spaced_prelude : $._spaced_prelude;
  const statementEnd = choice(
    ";",
    $._end,
    ...(stylesheet ? [] : [$._before_right_brace]),
  );
  const missingBody = choice(
    seq(issue($, "ruleSemicolon"), ";"),
    issue($, "ruleEnd"),
    ...(stylesheet ? [] : [issue($, "ruleClose")]),
  );
  const rule = (name, body, end) =>
    seq(
      field("name", name),
      optional(prelude),
      choice(field("body", body), end),
    );
  return choice(
    rule($.at_keyword, alias($._generic_block, $.block), statementEnd),
    seq(
      field("name", trailingEscape($, $._at_keyword_eof, $.at_keyword)),
      $._end,
    ),
    rule(alias($._layer_keyword, $.at_keyword), groupBody, statementEnd),
    rule(alias($._group_keyword, $.at_keyword), groupBody, missingBody),
  );
}

function unexpectedClosers($, closing) {
  return Object.entries(closingDelimiters)
    .filter(([token]) => token !== closing)
    .map(([, reason]) => issue($, reason));
}

function styleRule($, selector, end) {
  return choice(
    seq(
      field("selector", selector),
      choice($._layout_before_brace, repeat($._space)),
      choice(field("body", $.block), end),
    ),
    seq(issue($, "ruleSelector"), field("body", $.block)),
  );
}

function blockRulePrelude(prelude) {
  return prec.dynamic(-1, prelude);
}

function nestedRuleEnd($) {
  return choice(
    issue($, "ruleEnd"),
    issue($, "ruleSemicolon"),
    issue($, "ruleClose"),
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

function openBlock($, open, inner, closing) {
  return seq(open, repeat(componentBefore($, inner, closing)));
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

function problemGap($, context) {
  const spaces = repeat($._space);
  return context === argumentSelectors
    ? choice($._layout_before_brace, spaces)
    : spaces;
}

function complexSelector($, unit, context = ruleSelectors) {
  return seq(
    unit,
    repeat(
      choice(
        seq($.descendant_combinator, repeat($._space), unit),
        seq(
          problemGap($, context),
          choice(
            seq($[context.problem], optional(unit)),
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
  const leadingCombinator = issue($, "leadingCombinator");
  return recoverSelectorItem(
    $,
    selector,
    context,
    choice(firstProblem, leadingCombinator),
    choice($[context.problem], leadingCombinator),
  );
}

function recoverSelectorItem(
  $,
  selector,
  context,
  firstProblem = $[context.problem],
  problem = $[context.problem],
) {
  return choice(
    selector,
    seq(
      firstProblem,
      repeat(seq(problemGap($, context), problem)),
      optional(seq(repeat($._space), selector)),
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
  );
}

function escapableToken(type, eof) {
  return ($) => choice($[type], trailingEscape($, $[eof], $[type]));
}

const atKeywordToken = escapableToken("at_keyword", "_at_keyword_eof");
const identifierToken = escapableToken("identifier", "_ident_eof");
const dimensionToken = escapableToken("dimension", "_dimension_eof");
const hashToken = escapableToken("hash", "_hash_eof");

function identField($, name = identifierToken($)) {
  return choice(
    field("name", name),
    issue($, "partialName"),
    issue($, "nameBoundary"),
    issue($, "nameEnd"),
    $._undecodable_name,
  );
}

function localName($, operand, missing, boundary) {
  const kept = seq($._namespace_gap, repeat(issue($, "namespaceSpace")));
  const encoding = issue($, "encoding");
  return choice(
    operand,
    missing,
    seq(
      repeat(choice(kept, encoding)),
      choice(seq(kept, operand), seq(encoding, choice(operand, boundary))),
    ),
  );
}

const namespaceWeight = 1;
const attributeWeight = 2;

function attributeIssue($, reason) {
  return prec.dynamic(-attributeWeight, issue($, reason));
}

function attributeOperand($, operand, missing, end, ...boundaries) {
  return choice(
    operand,
    attributeIssue($, missing),
    attributeIssue($, end),
    seq(
      issue($, "encoding"),
      repeat($._gap),
      choice(operand, $[issues[missing][0]], $[issues[end][0]], ...boundaries),
    ),
  );
}

function attributeModifiers($) {
  const followedByGap = (modifier) => seq(modifier, repeat($._gap));
  const invalid = choice(
    attributeIssue($, "badAttributeModifier"),
    attributeIssue($, "partialAttributeComment"),
  );
  return seq(
    repeat(followedByGap(invalid)),
    optional(
      choice(
        attributeIssue($, "partialModifier"),
        seq(
          followedByGap(field("modifier", $._attribute_modifier)),
          repeat(
            followedByGap(choice(attributeIssue($, "extraModifier"), invalid)),
          ),
        ),
      ),
    ),
  );
}

function invalidComponents($, component) {
  return prec.dynamic(
    -1,
    seq(component, repeat(seq(argumentGap($), component))),
  );
}

function trailingArgumentErrors($) {
  return repeat(seq(repeat($._space), issue($, "encoding")));
}

function argumentGap($) {
  return seq(trailingArgumentErrors($), repeat($._space));
}

function pseudoValue($, ...rules) {
  return choice(
    $._argument_errors,
    seq(
      optional(seq($._argument_errors, repeat($._space))),
      choice(...rules),
      trailingArgumentErrors($),
    ),
  );
}

function requiredArgument($, argument) {
  return choice(
    argument,
    issue($, "argumentBoundary"),
    issue($, "argumentEnd"),
  );
}

function nthArgument($, invalid, ...recovery) {
  return requiredArgument(
    $,
    pseudoValue(
      $,
      field("argument", $.an_plus_b),
      issue($, invalid),
      ...recovery,
      seq(issue($, "partialNth"), argumentGap($), $._end),
    ),
  );
}

function nthPlus($, type) {
  return seq(alias($._nth_plus, type), repeat(issue($, "encoding")));
}

function nthTerm($, name, plus) {
  return choice(
    alias($[`_${name}_dimension`], $.dimension),
    seq(optional(nthPlus($, plus)), alias($[`_${name}`], $.identifier)),
    alias($[`_negative_${name}`], $.identifier),
  );
}

function pseudoClass($, open) {
  return seq(
    $._pseudo_colon,
    choice(
      $._pseudo_class_name,
      seq(open, choice(")", issue($, "functionEnd"))),
    ),
  );
}

function openPseudoFunction($, insideHas) {
  const list = insideHas ? $._has_logical_list : $._real_selector_list;
  const strict = alias(list, $.selector_list);
  const forgiving = alias(list, $.forgiving_selector_list);
  return choice(
    seq(
      field("name", alias($._forgiving_open, $.function_token)),
      repeat($._space),
      optional(seq(field("argument", forgiving), repeat($._space))),
    ),
    pseudoFunction($, $._not_open, requiredSelectorArgument($, strict)),
    pseudoFunction(
      $,
      $._has_open,
      requiredSelectorArgument($, $.relative_selector_list),
      insideHas,
    ),
    $._open_value_pseudo,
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
  );
}

function nonPseudoSubclasses($) {
  return [
    $.nesting_selector,
    $.class_selector,
    $.id_selector,
    $.attribute_selector,
  ];
}

function compoundSelector($, pseudo) {
  const subclass = choice(
    ...nonPseudoSubclasses($),
    issue($, "partialId"),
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

function disallowedPseudos($, name) {
  return repeat1(choice(issue($, name), issue($, "partialPseudo")));
}

function selectorUnit($, compound, pseudos) {
  const unit = choice(seq(compound, optional(pseudos)), pseudos);
  return seq(
    unit,
    repeat(seq(issue($, "misplacedType"), optional(unit))),
    optional(issue($, "partialColumn")),
  );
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
    $._nth_dash,
    $._nth_digits,
    $._last_nth_dash,
    $._last_nth_digits,
    $._name_error,
    $._bad_escape,
    $._hex_escape_start,
    $._terminated_hex_escape_start,
    $._hex_escape_digits,
    $.escape_whitespace,
    $._name_end,
    $._escaped_decode_error,
    $._url_start_space,
    $._last_digits,
    $._before_fraction,
    $._before_exponent,
    $.exponent_marker,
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
    $._nth_prefix,
    $._nth_n_prefix,
    $._of_prefix,
    $._modifier_prefix,
    $._final_slash,
    $._at_prefix,
    $._cdo_prefix,
    $._hash_prefix,
    $._hash_dash_prefix,
    $._final_dash,
    $._final_plus,
    $._nth_plus,
    $._final_star,
    $._partial_matcher,
    $.descendant_combinator,
    $._space_before_brace,
    $._column_operator,
    $._column_bar,
    $._final_bar,
    $._before_comma,
    $._before_comment,
    $._name_boundary,
    $._selector_name_comments,
    $._pseudo_url_name_boundary,
    $._after_pseudo_url_boundary,
    $._type_name_boundary,
    $._type_name_gap_boundary,
    $._namespace_gap,
    $._attribute_name_boundary,
    $._at_bracket,
    $._at_parenthesis,
    $._missing_matcher,
    $._layout_end,
    $._matcher_gap,
    $._matcher_equals_boundary,
    $._range_single,
    $._range_interval,
    $._range_wildcard,
    $._empty_value,
    $._bounded_start,
    $._value_gap,
    $._value_tail,
    $._bounded_end,
    $._segment_end,
    $._line_segment_end,
    $._space,
    $.delimiter,
    $._comment_open,
    $._comment_close,
    $._cdo,
    $._value_semicolon,
    $._value_right_brace,
    $._important_bang,
    $._priority_start,
    $._partial_priority_start,
    $._item_start,
    $._missing_colon,
    $._declaration_colon,
    $._before_semicolon,
    $._before_right_brace,
    $._before_rule_body,
    $._cdc,
    $._url_escape_eof,
    $._invalid_escape_token,
    $._error_sentinel,
  ],
  extras: ($) => [$.comment],
  inline: ($) => [
    $._component,
    $._inner_component,
    $._non_range_atom,
    $._simple_atom,
    $._non_ident_atom,
    $._bad_selector_token,
    $._later_bad_selector_token,
    $._pseudo_colon,
  ],
  precedences: ($) => [[$.namespace_prefix, $.type_selector]],
  conflicts: ($) => [
    [$._partial_priority],
    [$._partial_nth],
    [$._nth_argument, $._partial_nth],
    [$._nth_child_formula, $._partial_nth],
    [$.an_plus_b, $._partial_nth],
    [$._nth_offset, $._partial_nth_offset],
    [$._nth_non_of_component, $._partial_nth],
    [$._nth_non_of_component, $.an_plus_b, $._partial_nth],
    [$.block, $._declaration_start],
    [$._generic_block, $._declaration_start],
    [$.type_selector, $.declaration],
    [$.declaration, $._non_at_component],
    [$.namespace_prefix, $._attribute_name_token],
    [$.namespace_prefix, $._bad_attribute_name],
    [$._attribute_name, $._attributeName_reason],
    [$._attribute_name],
    [$._invalid_nth_argument],
    [$._invalid_nth_child_argument],
    [$._nth_non_of_component, $.an_plus_b],
    [$._group_rule_prelude],
    [$._nested_rule_prelude],
    [$._stylesheet_at_prelude],
    [$._stylesheet_rule_prelude],
    [$._direction_argument, $._identifier_or_string],
    [$._argument_errors],
    [$._direction_argument],
    [$._nth_argument],
    [$._nth_child_formula],
    [$._invalid_argument],
    [$._invalid_language_range],
    [$._language_range_item, $._invalid_language_range],
    [$._language_range_item],
    [$._has_logical_list],
    [$._has_compound],
    [$._has_complex],
    [$._nested_selector_list],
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
    [$.qualified_rule_prelude],
    [$.declaration_value],
    [$._custom_value],
    [$.at_rule_prelude],
    [$.declaration],
    [$._custom_declaration],
  ],
  rules: {
    stylesheet: ($) =>
      repeat(
        choice(
          $._space,
          $.style_rule,
          alias($._stylesheet_qualified_rule, $.qualified_rule),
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
          choice($._initial_selector_problem, issue($, "partialCdo")),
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
      return blockRulePrelude(
        selectorList($, $._nested_selector_item, ruleSelectors, relative),
      );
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
        selectorItem(
          $,
          $.complex_selector,
          ruleSelectors,
          choice($._initial_selector_problem, issue($, "selectorHtmlMarker")),
        ),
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
    _real_complex: ($) => complexSelector($, $._real_unit, argumentSelectors),
    _real_unit: ($) =>
      selectorUnit(
        $,
        $.compound_selector,
        disallowedPseudos($, "pseudoInReal"),
      ),
    _has_complex: ($) => complexSelector($, $._has_unit, argumentSelectors),
    _has_unit: ($) =>
      selectorUnit(
        $,
        alias($._has_compound, $.compound_selector),
        disallowedPseudos($, "pseudoInHas"),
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
    _partial_pseudo: ($) =>
      alias($._partial_pseudo_compound, $.pseudo_compound_selector),
    _partial_pseudo_compound: ($) =>
      alias($._partial_pseudo_element, $.pseudo_element_selector),
    _partial_pseudo_element: ($) =>
      seq(
        $._pseudo_colon,
        field("name", alias($._legacy_pseudo_eof, $.identifier)),
      ),
    _argument_selector_boundary: ($) =>
      choice($._before_comma, $._at_parenthesis),
    _stylesheet_selector_boundary: ($) =>
      choice($._before_comma, $._before_rule_body),
    _rule_selector_boundary: ($) =>
      choice(
        $._stylesheet_selector_boundary,
        $._before_semicolon,
        $._before_right_brace,
      ),
    _initial_selector_problem: ($) =>
      choice(
        issue($, "initialBadSelector"),
        issue($, "partialSelectorComment"),
        issue($, "partialAt"),
        issue($, "encoding"),
        issue($, "invalidEscape"),
      ),
    _selector_problem: ($) =>
      choice(
        issue($, "pseudoUrlToken"),
        issue($, "badSelector"),
        issue($, "partialSelectorComment"),
        issue($, "encoding"),
        issue($, "invalidEscape"),
        issue($, "selectorHtmlMarker"),
      ),
    _rule_selector_problem: ($) =>
      choice($._selector_problem, ...unexpectedClosers($, "}")),
    _stylesheet_selector_problem: ($) =>
      choice(
        $._selector_problem,
        issue($, "selectorSemicolon"),
        ...unexpectedClosers($),
      ),
    _argument_selector_problem: ($) =>
      choice(
        $._selector_problem,
        issue($, "selectorSemicolon"),
        issue($, "selectorBraceBlock"),
        ...unexpectedClosers($, ")"),
      ),
    _layout_before_brace: ($) => seq($._space_before_brace, repeat($._space)),
    _misplaced_type: ($) => $.type_selector,
    _nth_plus: () => /[+]/,
    _partial_at: ($) =>
      prec.right(
        seq(
          alias($._at_prefix, $.delimiter),
          optional(alias($._final_dash, $.delimiter)),
        ),
      ),
    _partial_cdo: ($) =>
      prec.right(
        seq(
          alias($._cdo_prefix, $.delimiter),
          optional(
            seq(
              alias("!", $.delimiter),
              optional(alias($._final_dash, $.delimiter)),
            ),
          ),
        ),
      ),
    _partial_id: ($) => alias($._hash_prefix, $.delimiter),
    _partial_id_hash: ($) => alias($._hash_dash, $.hash),
    _hash_dash: ($) => seq(alias($._hash_dash_prefix, "#"), $._name_spelling),
    _partial_name: ($) => alias($._final_dash, $.delimiter),
    _partial_star: ($) => seq($._final_star, alias("*", $.delimiter)),
    _partial_comment: ($) => alias($._final_slash, $.delimiter),
    _partial_modifier: ($) => seq($._modifier_prefix, identifierToken($)),
    _partial_of_word: ($) => seq($._of_prefix, identifierToken($)),
    _invalid_nth_argument: ($) => invalidComponents($, $._nth_component),
    _invalid_nth_child_argument: ($) =>
      invalidComponents($, $._nth_non_of_component),
    _nth_component: ($) =>
      choice($._nth_non_of_component, alias($._of, $.identifier)),
    _nth_non_of_component: ($) =>
      choice(
        $._non_ident_atom,
        ...unexpectedClosers($, ")"),
        alias($._nth_name, $.identifier),
        trailingEscape($, $._ident_eof, $.identifier),
        atKeywordToken($),
        $.function,
        $.simple_block,
        $._curly_block,
        ";",
        alias($._nth_plus, $.delimiter),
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
    _argument_errors: ($) =>
      seq(issue($, "encoding"), trailingArgumentErrors($)),
    _invalid_argument: ($) =>
      invalidComponents(
        $,
        choice($._identifier_or_string, $._non_range_component, ","),
      ),
    _initial_bad_selector_tokens: ($) =>
      prec.right(
        seq($._bad_selector_token, repeat($._later_bad_selector_token)),
      ),
    _bad_selector_tokens: ($) =>
      prec.right(repeat1($._later_bad_selector_token)),
    _later_bad_selector_token: ($) =>
      choice(atKeywordToken($), $._partial_at, $._bad_selector_token),
    _partial_selector_url: ($) => seq($._after_pseudo_url_boundary, $.url),
    _bad_selector_token: ($) =>
      choice(
        $.number,
        seq(alias($._dashed_number, $.number), $._partial_name),
        $.percentage,
        dimensionToken($),
        $.string,
        $.url,
        $.function,
        alias($._round, $.simple_block),
        alias($._bad_selector_delimiter, $.delimiter),
      ),
    _selector_unit: ($) =>
      selectorUnit($, $.compound_selector, repeat1($.pseudo_compound_selector)),
    _post_pseudo_subclass: ($) => choice(...nonPseudoSubclasses($)),
    compound_selector: ($) => compoundSelector($, $.pseudo_class_selector),
    _has_compound: ($) =>
      compoundSelector($, alias($._has_pseudo, $.pseudo_class_selector)),
    pseudo_compound_selector: ($) => pseudoCompound($, $.pseudo_class_selector),
    _has_pseudo_compound: ($) =>
      pseudoCompound($, alias($._has_pseudo, $.pseudo_class_selector)),
    combinator: ($) =>
      choice(
        ">",
        "+",
        "~",
        alias($._column_operator, "||"),
        seq(alias($._column_bar, "|"), "|"),
      ),
    _unexpected_combinator: ($) => $.combinator,
    namespace_prefix: ($) =>
      choice(
        seq(optional(choice($.identifier, "*")), "|"),
        seq(choice($.identifier, "*"), alias($._final_bar, "|")),
      ),
    type_selector: ($) => {
      const name = field("name", choice(identifierToken($), "*"));
      return choice(
        name,
        issue($, "partialType"),
        seq(
          $.namespace_prefix,
          localName(
            $,
            choice(name, issue($, "partialName")),
            choice(issue($, "typeName"), issue($, "localNameEnd")),
            choice($._type_name_gap_boundary, $._layout_end),
          ),
        ),
      );
    },
    _misplaced_bar: ($) => alias($._final_bar_type, $.type_selector),
    _final_bar_type: ($) =>
      seq(
        alias($._final_bar_prefix, $.namespace_prefix),
        // Keep typeName for EOF lookahead past comments.
        choice(issue($, "typeName"), issue($, "localNameEnd")),
      ),
    _final_bar_prefix: ($) => alias($._final_bar, "|"),
    _undecodable_name: ($) =>
      seq(
        repeat1(seq(issue($, "encoding"), optional($._selector_name_comments))),
        choice(
          field("name", identifierToken($)),
          issue($, "partialName"),
          $._name_boundary,
          $._end,
        ),
      ),
    class_selector: ($) =>
      seq(".", optional($._selector_name_comments), identField($)),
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
        issue($, "partialIdHash"),
      ),
    _unrestricted_hash: ($) => hashToken($),
    attribute_selector: ($) =>
      prec.dynamic(
        -(namespaceWeight + attributeWeight),
        seq(
          "[",
          repeat($._space),
          $._attribute_name,
          repeat($._gap),
          optional(
            choice(
              $._attribute_comparison,
              attributeIssue($, "partialValueComment"),
            ),
          ),
          choice("]", issue($, "bracket")),
        ),
      ),
    _gap: ($) => choice($._space, issue($, "encoding")),
    _attribute_name: ($) =>
      attributeOperand(
        $,
        choice(
          $._attribute_name_token,
          attributeIssue($, "partialAttributeStar"),
          prec.dynamic(
            namespaceWeight,
            seq(
              optional($._attribute_name_boundary),
              $.namespace_prefix,
              $._attribute_local_name,
            ),
          ),
        ),
        "attributeName",
        "nameEnd",
        $._partial_matcher,
      ),
    _attribute_local_name: ($) =>
      localName(
        $,
        $._attribute_name_token,
        choice(
          attributeIssue($, "attributeName"),
          attributeIssue($, "localNameEnd"),
        ),
        choice($._attribute_name_boundary, $._layout_end, $._partial_matcher),
      ),
    _attribute_name_token: ($) =>
      choice(
        field("name", identifierToken($)),
        attributeIssue($, "badAttributeName"),
        attributeIssue($, "partialAttributeName"),
        attributeIssue($, "partialNameComment"),
        prec.right(
          seq(
            attributeIssue($, "dashedAttributeName"),
            optional(
              seq(
                attributeIssue($, "attributeMatcher"),
                attributeIssue($, "badAttributeValue"),
              ),
            ),
          ),
        ),
      ),
    _dashed_token: ($) =>
      choice(
        alias($._dashed_number, $.number),
        alias($._at_prefix, $.delimiter),
      ),
    _bad_attribute_name: ($) =>
      choice(alias("*", $.delimiter), $.string, $._bad_attribute_value),
    _attribute_comparison: ($) =>
      seq(
        $._attribute_operator,
        $._attribute_value,
        repeat($._gap),
        attributeModifiers($),
      ),
    _attribute_operator: ($) =>
      seq(
        choice(
          field("operator", $.attribute_matcher),
          attributeIssue($, "attributeMatcher"),
        ),
        repeat($._space),
      ),
    _attribute_value: ($) =>
      attributeOperand(
        $,
        choice(
          field("value", choice(identifierToken($), $.string)),
          attributeIssue($, "badAttributeValue"),
          attributeIssue($, "partialAttributeValue"),
          attributeIssue($, "partialValueComment"),
        ),
        "attributeValue",
        "attributeValueEnd",
      ),
    _bad_attribute_value: ($) =>
      choice($._attribute_atom, $._attribute_boundary),
    _attribute_atom: ($) =>
      choice(
        $.number,
        dimensionToken($),
        $.percentage,
        hashToken($),
        atKeywordToken($),
        $.delimiter,
      ),
    _attribute_boundary: ($) =>
      choice(
        $._html_comment_marker,
        issue($, "invalidEscape"),
        ":",
        ",",
        ";",
        ")",
        "}",
        $.url,
        $.function,
        $.simple_block,
        $._curly_block,
      ),
    _attribute_modifier: ($) => alias($._modifier, $.identifier),
    _bad_attribute_modifier: ($) =>
      choice(
        $.string,
        $._attribute_boundary,
        prec.right(
          seq(
            repeat1(choice(identifierToken($), $._attribute_atom)),
            optional($._before_comment),
          ),
        ),
      ),
    attribute_matcher: ($) => {
      const gap = seq(
        $._matcher_gap,
        repeat(choice(issue($, "matcherSpace"), issue($, "encoding"))),
      );
      return choice(
        "=",
        prec.dynamic(attributeWeight, choice("~=", "|=", "^=", "$=", "*=")),
        seq(
          choice("~", "|", "^", "$", "*"),
          choice(
            prec.dynamic(attributeWeight, seq(gap, "=")),
            attributeIssue($, "matcherEquals"),
            attributeIssue($, "matcherEqualsEnd"),
          ),
        ),
      );
    },
    _pseudo_colon: ($) => seq(":", optional($._selector_name_comments)),
    pseudo_class_selector: ($) => pseudoClass($, $._open_pseudo),
    _has_pseudo: ($) => pseudoClass($, $._open_pseudo_in_has),
    _pseudo_class_name: ($) =>
      choice(
        identField(
          $,
          choice(
            alias($._pseudo_name, $.identifier),
            trailingEscape($, $._ident_eof, $.identifier),
          ),
        ),
        issue($, "pseudoUrlName"),
        alias($._pseudo_function, $.function),
      ),
    _open_pseudo: ($) => openPseudoFunction($, false),
    _open_pseudo_in_has: ($) => openPseudoFunction($, true),
    _open_value_pseudo: ($) =>
      choice(
        pseudoFunction(
          $,
          $._lang_open,
          requiredArgument($, field("argument", $.language_range_list)),
        ),
        pseudoFunction($, $._dir_open, $._direction_argument),
        pseudoFunction($, $._nth_open, $._nth_argument),
      ),
    _nested_has_name: ($) => alias($._has_open, $.function_token),
    pseudo_element_selector: ($) =>
      choice(
        seq(
          $._pseudo_colon,
          field("name", alias($._legacy_pseudo, $.identifier)),
        ),
        seq(
          choice(
            seq("::", optional($._selector_name_comments)),
            seq($._pseudo_colon, $._pseudo_colon),
          ),
          $._pseudo_element_name,
        ),
      ),
    _pseudo_element_name: ($) =>
      choice(
        identField($),
        issue($, "pseudoUrlName"),
        alias($._pseudo_function, $.function),
      ),
    _direction_argument: ($) =>
      requiredArgument(
        $,
        pseudoValue(
          $,
          field("argument", identifierToken($)),
          issue($, "invalidArgument"),
          issue($, "partialArgument"),
          seq(
            optional(seq(field("argument", $.identifier), argumentGap($))),
            issue($, "partialArgumentComment"),
          ),
        ),
      ),
    _language_range_item: ($) =>
      pseudoValue(
        $,
        $._identifier_or_string,
        seq(
          optional(seq($._identifier_or_string, argumentGap($))),
          issue($, "partialArgumentComment"),
        ),
        issue($, "invalidLanguageRange"),
        issue($, "partialArgument"),
      ),
    language_range_list: ($) => {
      const item = choice(
        $._language_range_item,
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
    _identifier_or_string: ($) => choice(identifierToken($), $.string),
    _invalid_language_range: ($) =>
      invalidComponents(
        $,
        choice($._identifier_or_string, $._non_range_component),
      ),
    _non_range_component: ($) =>
      componentBefore(
        $,
        choice(
          $._non_range_atom,
          atKeywordToken($),
          $.function,
          $.simple_block,
          $._curly_block,
          ";",
        ),
        ")",
      ),
    _nth_argument: ($) => nthArgument($, "invalidNth"),
    _nth_child_formula: ($) =>
      nthArgument(
        $,
        "invalidNthChild",
        seq(
          field("argument", $.an_plus_b),
          argumentGap($),
          issue($, "partialOf"),
        ),
      ),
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
        nthTerm($, "n_digits", "+"),
        seq(nthTerm($, "n", "+"), optional($._nth_offset)),
        seq(nthTerm($, "n_dash", "+"), $._nth_unsigned_offset),
      ),
    _nth_offset: ($) =>
      seq(
        argumentGap($),
        choice(
          alias($._signed_integer, $.number),
          seq(choice(alias($._nth_plus, "+"), "-"), $._nth_unsigned_offset),
        ),
      ),
    _nth_unsigned_offset: ($) =>
      seq(argumentGap($), alias($._signless_integer, $.number)),
    _partial_nth_offset: ($) =>
      seq(
        argumentGap($),
        alias(
          choice("-", $._nth_plus, $._final_plus, $._final_dash),
          $.delimiter,
        ),
      ),
    _partial_nth: ($) =>
      choice(
        alias($._final_plus, $.delimiter),
        $._partial_name,
        seq($._nth_prefix, choice(identifierToken($), dimensionToken($))),
        seq(nthPlus($, $.delimiter), $._nth_n_prefix, identifierToken($)),
        seq(optional(seq($.an_plus_b, argumentGap($))), $._partial_comment),
        seq(
          choice(
            nthTerm($, "n_dash", $.delimiter),
            seq(nthTerm($, "n", $.delimiter), $._partial_nth_offset),
          ),
          optional(seq(argumentGap($), $._partial_comment)),
        ),
        seq(nthPlus($, $.delimiter), $._partial_comment),
      ),
    block: ($) =>
      mixedBlock(
        $,
        choice(
          alias($._nested_style_rule, $.style_rule),
          alias($._nested_qualified_rule, $.qualified_rule),
        ),
        alias($._nested_at_rule, $.at_rule),
      ),
    _generic_block: ($) => mixedBlock($, $.qualified_rule, $.at_rule),
    _group_block: ($) =>
      block(
        $,
        choice(
          alias($._group_style_rule, $.style_rule),
          alias($._group_qualified_rule, $.qualified_rule),
          $.at_rule,
        ),
        issue($, "disallowedDeclaration"),
      ),
    _disallowed_declaration: ($) => alias($._custom_declaration, $.declaration),
    _custom_property_prefix: ($) =>
      seq(
        field("name", alias($._custom_name, $.identifier)),
        repeat($._gap),
        ":",
      ),
    _stylesheet_qualified_rule: ($) =>
      qualifiedRuleWithEnd($, $._stylesheet_rule_prelude, issue($, "ruleEnd")),
    _stylesheet_rule_prelude: ($) =>
      list(
        $,
        componentBefore($, choice($._component, ";")),
        choice(
          issue($, "customRule"),
          ...unexpectedClosers($),
          issue($, "selectorSemicolon"),
        ),
      ),
    _group_qualified_rule: ($) =>
      qualifiedRuleWithEnd($, $._group_rule_prelude, nestedRuleEnd($)),
    _group_rule_prelude: ($) =>
      list(
        $,
        componentBefore($, $._component, "}"),
        choice(...unexpectedClosers($, "}")),
      ),
    _nested_qualified_rule: ($) =>
      qualifiedRuleWithEnd($, $._nested_rule_prelude, nestedRuleEnd($)),
    _nested_rule_prelude: ($) =>
      list(
        $,
        componentBefore($, $._component, "}"),
        choice(
          ...unexpectedClosers($, "}"),
          issue($, "initialBadSelector"),
          issue($, "partialSelectorComment"),
          issue($, "partialAt"),
          issue($, "invalidEscape"),
          issue($, "selectorHtmlMarker"),
        ),
      ),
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
      blockRulePrelude(
        list(
          $,
          componentBefore($, $._component, "}"),
          componentBefore($, $._non_at_component, "}"),
        ),
      ),
    _stylesheet_at_rule: ($) =>
      atRules($, alias($._group_block, $.block), true),
    _stylesheet_spaced_prelude: ($) =>
      spacedPrelude($, alias($._stylesheet_at_prelude, $.at_rule_prelude)),
    _stylesheet_at_prelude: ($) =>
      list($, choice(componentBefore($, $._component, "}"), "}")),
    at_rule: ($) => atRules($, alias($._group_block, $.block)),
    _nested_at_rule: ($) => atRules($, $.block),
    _spaced_prelude: ($) => spacedPrelude($, $.at_rule_prelude),
    at_rule_prelude: ($) => list($, componentBefore($, $._component, "}")),
    declaration: ($) =>
      choice(
        seq(
          $._unicode_declaration,
          $._bounded_end,
          optional($._trailing_priority_or_issue),
        ),
        seq(
          $._unicode_declaration_start,
          $._empty_value,
          optional(seq(repeat($._space), field("priority", $.important))),
        ),
        seq(
          optional($._declaration_start),
          choice(
            seq(
              field("name", trailingEscape($, $._ident_eof, $.identifier)),
              issue($, "colonEnd"),
            ),
            seq(
              field("name", $.identifier),
              $._declaration_separator,
              declarationTail(
                $,
                $.declaration_value,
                seq(
                  field("value", alias($._curly_block, $.declaration_value)),
                  optional($._trailing_priority_or_issue),
                ),
              ),
            ),
            $._custom_declaration,
          ),
        ),
      ),
    _unicode_declaration_start: ($) =>
      seq(
        optional($._declaration_start),
        field("name", alias($._unicode_range_name, $.identifier)),
        $._declaration_separator,
      ),
    _unicode_declaration: ($) =>
      seq(
        $._unicode_declaration_start,
        $._bounded_start,
        repeat($._space),
        field("value", alias($._unicode_value, $.declaration_value)),
      ),
    _unicode_declaration_with_comment: ($) =>
      seq(
        alias($._unicode_declaration, $.declaration),
        $._value_tail,
        repeat($._space),
        $._bounded_end,
      ),
    _custom_declaration: ($) =>
      seq(
        $._custom_property_prefix,
        declarationTail($, alias($._custom_value, $.declaration_value)),
      ),
    _declaration_separator: ($) =>
      seq(
        repeat($._gap),
        choice(
          ":",
          alias($._declaration_colon, ":"),
          issue($, "colon"),
          issue($, "colonEnd"),
        ),
      ),
    _declaration_start: ($) => $._item_start,
    declaration_value: ($) => list($, componentBefore($, $._component, "}")),
    _trailing_priority: ($) =>
      seq($._priority_start, repeat($._space), field("priority", $.important)),
    _trailing_priority_or_issue: ($) =>
      choice(
        $._trailing_priority,
        seq($._partial_priority_start, repeat($._space), issue($, "priority")),
      ),
    _partial_priority: ($) =>
      seq(
        "!",
        optional(
          seq(
            repeat($._space),
            choice(identifierToken($), alias($._final_slash, $.delimiter)),
          ),
        ),
      ),
    _unicode_value: ($) => {
      const component = componentBefore($, $._unicode_component);
      const gap = seq($._value_gap, repeat($._space));
      return seq(component, repeat(seq(optional(gap), component)));
    },
    _custom_value: ($) =>
      list($, componentBefore($, choice($._component, $._curly_block), "}")),
    important: ($) =>
      seq(
        alias($._important_bang, "!"),
        repeat($._space),
        field("name", $.identifier),
      ),
    _component: ($) => choice(atKeywordToken($), $._non_at_component),
    _non_at_component: ($) =>
      choice(
        identifierToken($),
        $._non_ident_atom,
        $.function,
        $.simple_block,
        issue($, "encoding"),
      ),
    _non_ident_atom: ($) => choice($._non_range_atom, $.string, ","),
    _non_range_atom: ($) =>
      choice(dimensionToken($), hashToken($), $.url, $._simple_atom),
    _simple_atom: ($) =>
      choice(
        $.number,
        $.percentage,
        $._html_comment_marker,
        $.delimiter,
        issue($, "invalidEscape"),
        ":",
      ),
    _inner_component: ($) =>
      choice($._component, $._curly_block, ";", $._space),
    simple_block: ($) =>
      choice($._round, seq($._open_square, choice("]", issue($, "bracket")))),
    _round: ($) => seq($._open_round, choice(")", issue($, "parenthesis"))),
    _curly: ($) => seq($._open_curly, choice("}", issue($, "brace"))),
    _curly_block: ($) => alias($._curly, $.simple_block),
    function: ($) =>
      seq($._open_function, choice(")", issue($, "functionEnd"))),
    _pseudo_function: ($) =>
      seq(
        openBlock($, field("name", $.function_token), $._inner_component, ")"),
        choice(")", issue($, "functionEnd")),
      ),
    _open_round: ($) => openBlock($, "(", $._inner_component, ")"),
    _open_square: ($) => openBlock($, "[", $._inner_component, "]"),
    _open_curly: ($) => openBlock($, "{", $._inner_component, "}"),
    _open_function: ($) =>
      openBlock($, $._function_start, $._inner_component, ")"),
    _function_start: ($) =>
      choice(
        field("name", $.function_token),
        seq(
          field("name", alias($._var_reference_open, $.function_token)),
          repeat($._space),
          field("reference", identifierToken($)),
        ),
      ),
    _unicode_component: ($) =>
      choice(
        atKeywordToken($),
        identifierToken($),
        $._non_ident_atom,
        issue($, "encoding"),
        $.unicode_range,
        alias($._value_semicolon, ";"),
        alias($._unicode_function, $.function),
        alias($._unicode_block, $.simple_block),
      ),
    _unicode_inner: ($) => choice($._unicode_component, $._space),
    unicode_range: ($) => {
      const prefix = (token) =>
        field("prefix", alias(token, $.unicode_range_prefix));
      const wildcard = (count) => {
        const marks = token.immediate(new RegExp(`[?]{1,${6 - count}}`));
        const suffix = field(
          "wildcard",
          alias(marks, $.unicode_range_wildcard),
        );
        if (!count) return suffix;
        const digits = token.immediate(new RegExp(`[0-9a-fA-F]{${count}}`));
        return seq(field("digits", alias(digits, $.hex_digits)), suffix);
      };
      return choice(
        seq(prefix($._range_single), field("value", $.hex_digits)),
        seq(
          prefix($._range_interval),
          field("start", $.hex_digits),
          field("operator", "-"),
          field("end", $.hex_digits),
        ),
        seq(
          prefix($._range_wildcard),
          choice(...[0, 1, 2, 3, 4, 5].map(wildcard)),
        ),
      );
    },
    hex_digits: () => token.immediate(/[0-9a-fA-F]{1,6}/),
    _unicode_block: ($) =>
      choice(
        seq(
          openBlock($, "(", $._unicode_inner, ")"),
          choice(")", unclosed($, "parenthesis")),
        ),
        seq(
          openBlock($, "[", $._unicode_inner, "]"),
          choice("]", unclosed($, "bracket")),
        ),
        seq(
          openBlock($, "{", $._unicode_inner, "}"),
          choice(alias($._value_right_brace, "}"), unclosed($, "brace")),
        ),
      ),
    _unicode_function: ($) =>
      seq(
        openBlock($, $._function_start, $._unicode_inner, ")"),
        choice(")", unclosed($, "functionEnd")),
      ),
    string: ($) => {
      const quoted = (quote, text) =>
        seq(
          quote,
          repeat(
            choice(
              alias(text, $.string_content),
              $.escape,
              alias($._hex_escape, $.escape),
              alias($._escape_with_error, $.escape),
              issue($, "encoding"),
            ),
          ),
          choice(quote, issue($, "stringNewline"), unclosed($, "stringEnd")),
        );
      return choice(quoted("'", $._single_text), quoted('"', $._double_text));
    },
    url: ($) => seq($._open_url, choice(")", unclosed($, "urlEnd"))),
    _open_url: ($) =>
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
                  alias($._hex_escape, $.escape),
                  alias($._escape_with_error, $.escape),
                  trailingEscape($, $._url_escape_eof, $.escape),
                  issue($, "encoding"),
                ),
              ),
              optional(
                choice(
                  $._space,
                  $._bad_url_space_tail,
                  $._bad_url_character_tail,
                ),
              ),
            ),
            $._bad_url_character_tail,
          ),
        ),
      ),
    _bad_url_space_tail: ($) => badUrlTail($, "urlSpace"),
    _bad_url_character_tail: ($) => badUrlTail($, "urlCharacter"),
    comment: ($) =>
      seq(
        alias($._comment_open, "/*"),
        repeat(choice($.comment_content, issue($, "encoding"))),
        choice(alias($._comment_close, "*/"), unclosed($, "commentEnd")),
      ),
    _bad_selector_delimiter: () =>
      token(choice(...invalidSelectorDelimiters, outsidePrintableAscii)),
    delimiter: () =>
      token(prec(-1, choice(...asciiDelimiters, outsidePrintableAscii))),
    _space: () => token(repeat1(choice(...cssWhitespace))),
    _invalid_escape_delimiter: ($) =>
      alias($._invalid_escape_token, $.delimiter),
    _comment_open: () => /\/\*/,
    _comment_close: () => /\*\//,
    _cdo: () => /<!--/,
    _right_paren: () => ")",
    _right_bracket: () => "]",
    _right_brace: ($) => alias($._value_right_brace, "}"),
    _html_comment_marker: ($) =>
      choice(alias($._cdo, "<!--"), alias($._cdc, "-->")),
    _semicolon: () => ";",
    _value_semicolon: () => /;/,
    _value_right_brace: () => /[}]/,
    _name_spelling: ($) => nameSpelling($, false),
    _nth_spelling: ($) => nameSpelling($, true),
    _hex_escape: ($) => {
      const digits = field("digits", alias($._hex_escape_digits, $.hex_digits));
      return choice(
        seq(alias($._hex_escape_start, "\\"), digits),
        seq(
          alias($._terminated_hex_escape_start, "\\"),
          digits,
          field("terminator", $.escape_whitespace),
        ),
      );
    },
    _escape_with_error: ($) =>
      seq(alias($._bad_escape, "\\"), issue($, "escapedEncoding")),
    _number_spelling: ($) =>
      seq(
        optional($.number_sign),
        optional($._number_start),
        alias($._last_digits, $.number_digits),
      ),
    _number_start: ($) => {
      const fraction = seq(
        optional(alias($._before_fraction, $.number_digits)),
        $.decimal_point,
      );
      const exponent = seq(
        alias($._before_exponent, $.number_digits),
        $.exponent_marker,
        optional($.exponent_sign),
      );
      return choice(seq(fraction, optional(exponent)), exponent);
    },
    number_sign: () => token.immediate(choice("+", "-")),
    decimal_point: () => token.immediate("."),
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
