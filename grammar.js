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
  selectorBraceBlock: ["_selector_brace_block", "invalid_selector_token"],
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
  customRule: ["_custom_rule_prefix", "custom_property_rule_prefix"],
  atRuleSemicolon: ["_before_semicolon", "missing_rule_block"],
  atRuleClose: ["_before_right_brace", "missing_rule_block"],
  ruleBoundary: ["_rule_boundary", "missing_rule_block"],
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
  lastNameEncoding: ["_last_name_error", "invalid_encoding"],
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

// The source retokenized for unicode-range can end before EOF.
function unclosed($, key, retokenized) {
  return retokenized
    ? choice(issue($, key), issue($, `${key}Segment`))
    : issue($, key);
}

function trailingEscape($, token, type, retokenized = false) {
  return seq(alias(token, type), unclosed($, "escapedEnd", retokenized));
}

function string($, retokenized = false) {
  const quoted = (quote, content) =>
    seq(
      quote,
      repeat(
        choice(
          alias(content, $.string_content),
          $.escape,
          issue($, "encoding"),
        ),
      ),
      choice(
        quote,
        issue($, "stringNewline"),
        unclosed($, "stringEnd", retokenized),
      ),
    );
  return choice(quoted("'", $._single_text), quoted('"', $._double_text));
}

function url($, retokenized = false) {
  return seq(
    $.url_start,
    optional($._space),
    optional(
      choice(
        seq(
          repeat1(
            choice(
              $.url_content,
              $.escape,
              trailingEscape($, $._url_escape_eof, $.escape, retokenized),
              issue($, "encoding"),
            ),
          ),
          optional(
            choice($._space, $._bad_url_space_tail, $._bad_url_character_tail),
          ),
        ),
        $._bad_url_character_tail,
      ),
    ),
    choice(")", unclosed($, "urlEnd", retokenized)),
  );
}

function badUrlTail($, reason) {
  return seq(
    issue($, reason),
    repeat(choice($.bad_url_remnants, issue($, "encoding"))),
  );
}

function list($, element, first = element) {
  return seq(first, repeat(seq(repeat($._space), element)));
}

function ordinaryDeclaration($, name, ...values) {
  return seq(
    field("name", name),
    $._declaration_separator,
    optional(
      seq(repeat($._space), choice(...values, field("priority", $.important))),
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

function atRules($, groupBody, stylesheet = false) {
  const prelude = stylesheet
    ? alias($._stylesheet_at_prelude, $.at_rule_prelude)
    : $.at_rule_prelude;
  const statementEnd = choice(
    ";",
    $._end,
    ...(stylesheet ? [] : [$._before_right_brace]),
  );
  const missingBody = choice(
    seq(issue($, "atRuleSemicolon"), ";"),
    issue($, "ruleEnd"),
    ...(stylesheet ? [] : [issue($, "atRuleClose")]),
  );
  const rule = (name, body, end) =>
    seq(
      field("name", name),
      optional(seq(repeat($._space), field("prelude", prelude))),
      repeat($._space),
      choice(field("body", body), end),
    );
  return prec(
    1,
    choice(
      rule(atKeywordToken($), alias($._generic_block, $.block), statementEnd),
      rule(alias($._layer_keyword, $.at_keyword), groupBody, statementEnd),
      rule(alias($._group_keyword, $.at_keyword), groupBody, missingBody),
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

// Block contents read a declaration before a rule with the same text.
function blockRulePrelude(prelude) {
  return prec.dynamic(-1, prelude);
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

function functionValue($, inner, references = true, retokenized = false) {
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
    choice(")", unclosed($, "functionEnd", retokenized)),
  );
}

function simpleBlock(
  $,
  open,
  close,
  missing,
  inner,
  retokenized = false,
  closer = close,
) {
  return seq(
    open,
    repeat(componentBefore($, inner, close)),
    choice(closer, unclosed($, missing, retokenized)),
  );
}

function squareOrRoundBlock($, inner, retokenized = false) {
  return choice(
    simpleBlock($, "(", ")", "parenthesis", inner, retokenized),
    simpleBlock($, "[", "]", "bracket", inner, retokenized),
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
        prec.dynamic(-1, issue($, "partialColumn")),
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
  const leadingCombinator = issue($, "leadingCombinator");
  return choice(
    recoverSelectorItem(
      $,
      selector,
      context,
      firstProblem,
      choice($[context.problem], leadingCombinator),
    ),
    seq(
      leadingCombinator,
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
  problem = $[context.problem],
) {
  return choice(
    selector,
    prec.dynamic(
      -1,
      seq(
        list($, problem, firstProblem),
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
    $._pseudo_function_end,
  );
}

function escapableToken(type, eof) {
  return ($, retokenized = false) =>
    choice($[type], trailingEscape($, $[eof], $[type], retokenized));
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
    seq(
      repeat1(issue($, "encoding")),
      choice(field("name", identifierToken($)), $._name_boundary, $._end),
    ),
  );
}

function selectorOperand(
  $,
  operand,
  missing,
  end,
  boundary = $[issues[missing][0]],
) {
  return choice(
    operand,
    prec.dynamic(-1, issue($, missing)),
    issue($, end),
    seq(
      issue($, "encoding"),
      repeat($._operand_gap),
      choice(operand, boundary, $[issues[end][0]]),
    ),
  );
}

function attributeModifiers($) {
  const followedByGap = (modifier) => seq(modifier, repeat($._operand_gap));
  const invalid = choice(
    issue($, "badAttributeModifier"),
    issue($, "partialAttributeComment"),
  );
  return seq(
    repeat(followedByGap(invalid)),
    optional(issue($, "partialModifier")),
    optional(
      seq(
        followedByGap(field("modifier", $._attribute_modifier)),
        repeat(followedByGap(choice(issue($, "extraModifier"), invalid))),
      ),
    ),
  );
}

// Pseudo-class arguments that form no valid argument lose to a valid reading.
function invalidComponents($, component) {
  return prec.dynamic(-1, list($, componentBefore($, component, ")")));
}

function requiredArgument($, rule, ...recovery) {
  return choice(
    field("argument", rule),
    ...recovery,
    issue($, "argumentBoundary"),
    issue($, "argumentEnd"),
  );
}

function nthArgument($, invalid) {
  return requiredArgument(
    $,
    $.an_plus_b,
    issue($, invalid),
    prec.dynamic(1, seq(issue($, "partialNth"), repeat($._space), $._end)),
  );
}

function pseudoClass($, insideHas) {
  const list = insideHas ? $._has_logical_list : $._real_selector_list;
  const strict = alias(list, $.selector_list);
  const forgiving = alias(list, $.forgiving_selector_list);
  return seq(
    ":",
    optional($._selector_name_comments),
    choice(
      issue($, "pseudoUrlName"),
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
      $._value_pseudo_function,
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
    $._name_error,
    $._last_name_error,
    $._bad_name_escape,
    $._last_bad_name_escape,
    $._escaped_decode_error,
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
    $._nth_word_prefix,
    $._nth_n_prefix,
    $._nth_negative_prefix,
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
    $.descendant_combinator,
    $._column_bar,
    $._final_bar,
    $._before_comma,
    $._name_boundary,
    $._selector_name_comments,
    $._pseudo_url_name_boundary,
    $._after_pseudo_url_boundary,
    $._type_name_boundary,
    $._type_name_gap_boundary,
    $._attribute_name_boundary,
    $._at_bracket,
    $._at_parenthesis,
    $._missing_matcher,
    $._layout_end,
    $._matcher_gap,
    $._matcher_equals_boundary,
    $.unicode_range,
    $._empty_value,
    $._bounded_start,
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
    $._rule_boundary,
    $._before_rule_body,
    $._cdc,
    $._url_escape_eof,
    $._invalid_escape_token,
    $._error_sentinel,
  ],
  extras: ($) => [$.comment],
  inline: ($) => [
    $._non_range_atom,
    $._simple_atom,
    $._non_ident_atom,
    $._selector_unit,
    $._bad_selector_token,
  ],
  precedences: ($) => [[$.namespace_prefix, $.type_selector]],
  conflicts: ($) => [
    [$._partial_priority],
    [$._partial_nth],
    [$._nth_child_formula, $._partial_nth],
    [$.an_plus_b, $._partial_nth],
    [$._nth_non_of_component, $._nth_dash],
    [$._nth_non_of_component, $._nth_coefficient],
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
    [$._direction_argument, $._component_atom],
    [$._invalid_argument],
    [$._invalid_language_range],
    [$.language_range_list, $._invalid_language_range],
    [$._pseudo_function_end],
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
        alias($._nth_name, $.identifier),
        trailingEscape($, $._ident_eof, $.identifier),
        atKeywordToken($),
        $.function,
        $.simple_block,
        alias($._curly_block, $.simple_block),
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
    _invalid_argument: ($) =>
      invalidComponents(
        $,
        choice($._component, alias($._curly_block, $.simple_block), ";"),
      ),
    _initial_bad_selector_tokens: ($) =>
      prec.right(
        seq(
          $._bad_selector_token,
          repeat(choice(atKeywordToken($), $._bad_selector_token)),
        ),
      ),
    _bad_selector_tokens: ($) =>
      prec.right(repeat1(choice(atKeywordToken($), $._bad_selector_token))),
    _partial_selector_url: ($) => seq($._after_pseudo_url_boundary, $.url),
    _bad_selector_token: ($) =>
      choice(
        $.number,
        $.percentage,
        $._dimension_token,
        $.string,
        $.url,
        $.function,
        alias($._round_block, $.simple_block),
        alias($._bad_selector_delimiter, $.delimiter),
      ),
    _selector_unit: ($) =>
      selectorUnit($.compound_selector, $.pseudo_compound_selector),
    _post_pseudo_subclass: ($) => choice(...nonPseudoSubclasses($)),
    compound_selector: ($) => compoundSelector($, $.pseudo_class_selector),
    _has_compound: ($) =>
      compoundSelector($, alias($._has_pseudo, $.pseudo_class_selector)),
    pseudo_compound_selector: ($) => pseudoCompound($, $.pseudo_class_selector),
    _has_pseudo_compound: ($) =>
      pseudoCompound($, alias($._has_pseudo, $.pseudo_class_selector)),
    combinator: ($) =>
      choice(">", "+", "~", seq(alias($._column_bar, "|"), "|")),
    _unexpected_combinator: ($) => $.combinator,
    namespace_prefix: ($) =>
      choice(
        seq(optional(choice(identifierToken($), "*")), "|"),
        seq(choice(identifierToken($), "*"), alias($._final_bar, "|")),
      ),
    type_selector: ($) => {
      const name = field(
        "name",
        choice(
          identifierToken($),
          alias($._unicode_range_name, $.identifier),
          "*",
        ),
      );
      return choice(
        name,
        issue($, "partialType"),
        seq(
          $.namespace_prefix,
          repeat(issue($, "namespaceSpace")),
          selectorOperand(
            $,
            choice(name, issue($, "partialName")),
            "typeName",
            "localNameEnd",
            $._type_name_gap_boundary,
          ),
        ),
      );
    },
    // A bar at EOF after a compound can still become a column combinator.
    _misplaced_bar: ($) => alias($._final_bar_type, $.type_selector),
    _final_bar_type: ($) =>
      seq(
        alias($._final_bar_prefix, $.namespace_prefix),
        choice(
          prec.dynamic(-1, issue($, "typeName")),
          issue($, "localNameEnd"),
        ),
      ),
    _final_bar_prefix: ($) => alias($._final_bar, "|"),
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
    _unrestricted_hash: ($) => $._hash_token,
    attribute_selector: ($) =>
      seq(
        "[",
        repeat($._space),
        $._attribute_name,
        repeat($._operand_gap),
        optional(
          choice($._attribute_comparison, issue($, "partialValueComment")),
        ),
        choice("]", issue($, "bracket")),
      ),
    _operand_gap: ($) => choice($._space, issue($, "encoding")),
    _attribute_name: ($) =>
      selectorOperand(
        $,
        choice(
          $._attribute_name_token,
          issue($, "partialAttributeStar"),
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
      selectorOperand(
        $,
        prec.dynamic(1, $._attribute_name_token),
        "attributeName",
        "localNameEnd",
      ),
    _attribute_name_token: ($) =>
      choice(
        field("name", identifierToken($)),
        issue($, "badAttributeName"),
        issue($, "partialAttributeName"),
        issue($, "partialNameComment"),
      ),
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
          field("value", choice(identifierToken($), $.string)),
          issue($, "badAttributeValue"),
          issue($, "partialAttributeValue"),
          issue($, "partialValueComment"),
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
        atKeywordToken($),
        $.delimiter,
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
      choice(identifierToken($), $.string, $._bad_attribute_value),
    attribute_matcher: ($) =>
      choice(
        "=",
        seq(
          choice("~", "|", "^", "$", "*"),
          choice(
            prec.dynamic(1, "="),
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
    _value_pseudo_function: ($) =>
      choice(
        pseudoFunction(
          $,
          $._lang_open,
          requiredArgument($, $.language_range_list),
        ),
        pseudoFunction($, $._dir_open, $._direction_argument),
        pseudoFunction($, $._nth_open, nthArgument($, "invalidNth")),
      ),
    _pseudo_function_end: ($) =>
      seq(repeat($._space), choice(")", issue($, "functionEnd"))),
    _nested_has_name: ($) => alias($._has_open, $.function_token),
    pseudo_element_selector: ($) =>
      seq(
        ":",
        optional($._selector_name_comments),
        choice(
          field("name", alias($._legacy_pseudo, $.identifier)),
          seq(
            ":",
            optional($._selector_name_comments),
            choice(
              identField($),
              issue($, "pseudoUrlName"),
              alias($._pseudo_function, $.function),
            ),
          ),
        ),
      ),
    _direction_argument: ($) =>
      requiredArgument(
        $,
        identifierToken($),
        issue($, "invalidArgument"),
        issue($, "partialArgument"),
        seq(
          optional(
            seq(field("argument", identifierToken($)), repeat($._space)),
          ),
          issue($, "partialArgumentComment"),
        ),
      ),
    language_range_list: ($) => {
      const item = choice(
        $._language_range,
        seq(
          optional(seq($._language_range, repeat($._space))),
          issue($, "partialArgumentComment"),
        ),
        issue($, "invalidLanguageRange"),
        issue($, "partialArgument"),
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
    _language_range: ($) => choice(identifierToken($), $.string),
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
          atKeywordToken($),
          $.function,
          $.simple_block,
          alias($._curly_block, $.simple_block),
          ";",
        ),
        ")",
      ),
    _nth_child_formula: ($) =>
      choice(
        nthArgument($, "invalidNthChild"),
        seq(
          field("argument", $.an_plus_b),
          repeat($._space),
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
        alias($._n_digits_dimension, $.dimension),
        seq(
          optional(alias($._nth_plus, "+")),
          alias($._n_digits, $.identifier),
        ),
        alias($._negative_n_digits, $.identifier),
        seq(
          $._nth_coefficient,
          optional(
            seq(
              repeat($._space),
              choice(
                alias($._signed_integer, $.number),
                seq(
                  choice(alias($._nth_plus, "+"), "-"),
                  repeat($._space),
                  alias($._signless_integer, $.number),
                ),
              ),
            ),
          ),
        ),
        seq(
          $._nth_dash,
          repeat($._space),
          alias($._signless_integer, $.number),
        ),
      ),
    _nth_coefficient: ($) =>
      choice(
        alias($._n_dimension, $.dimension),
        seq(optional(alias($._nth_plus, "+")), alias($._n, $.identifier)),
        alias($._negative_n, $.identifier),
      ),
    _nth_dash: ($) =>
      choice(
        alias($._n_dash_dimension, $.dimension),
        seq(optional(alias($._nth_plus, "+")), alias($._n_dash, $.identifier)),
        alias($._negative_n_dash, $.identifier),
      ),
    _partial_nth: ($) =>
      choice(
        alias($._final_plus, $.delimiter),
        $._partial_name,
        seq($._nth_word_prefix, identifierToken($)),
        seq(
          optional(alias($._nth_plus, "+")),
          $._nth_n_prefix,
          identifierToken($),
        ),
        seq($._nth_negative_prefix, identifierToken($)),
        seq($._nth_n_prefix, $._dimension_token),
        seq(optional(seq($.an_plus_b, repeat($._space))), $._partial_comment),
        seq(
          choice(
            $._nth_dash,
            seq(
              $._nth_coefficient,
              repeat($._space),
              alias(
                choice("-", $._nth_plus, $._final_plus, $._final_dash),
                $.delimiter,
              ),
            ),
          ),
          optional(seq(repeat($._space), $._partial_comment)),
        ),
        seq(alias($._nth_plus, $.delimiter), $._partial_comment),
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
          issue($, "initialBadSelector"),
          issue($, "partialSelectorComment"),
          issue($, "partialAt"),
          issue($, "invalidEscape"),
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
      blockRulePrelude(
        seq(
          componentBefore($, $._non_at_component, "}"),
          repeat(seq(repeat($._space), componentBefore($, $._component, "}"))),
        ),
      ),
    _stylesheet_at_rule: ($) =>
      atRules($, alias($._group_block, $.block), true),
    _stylesheet_at_prelude: ($) =>
      list($, choice(componentBefore($, $._component, "}"), "}")),
    at_rule: ($) => atRules($, alias($._group_block, $.block)),
    _nested_at_rule: ($) => atRules($, $.block),
    at_rule_prelude: ($) => list($, componentBefore($, $._component, "}")),
    declaration: ($) => {
      const valueWithPriority = (node, priority) =>
        seq(field("value", node), optional(priority));
      const unicodeRangeTail = choice(
        seq(
          $._empty_value,
          optional(seq(repeat($._space), field("priority", $.important))),
        ),
        seq(
          $._bounded_start,
          repeat($._space),
          field("value", alias($._unicode_value, $.declaration_value)),
          $._bounded_end,
          optional($._trailing_priority_or_issue),
        ),
      );
      return seq(
        optional($._declaration_start),
        choice(
          ordinaryDeclaration(
            $,
            identifierToken($),
            valueWithPriority($.declaration_value, $._trailing_priority),
            valueWithPriority(
              alias($._curly_value, $.declaration_value),
              $._trailing_priority_or_issue,
            ),
          ),
          seq(
            field("name", alias($._unicode_range_name, $.identifier)),
            $._declaration_separator,
            unicodeRangeTail,
          ),
          ordinaryDeclaration(
            $,
            alias($._custom_name, $.identifier),
            valueWithPriority(
              alias($._custom_value, $.declaration_value),
              $._trailing_priority,
            ),
          ),
        ),
      );
    },
    _declaration_separator: ($) =>
      seq(
        repeat(choice($._space, issue($, "encoding"))),
        choice(
          ":",
          alias($._declaration_colon, ":"),
          issue($, "colon"),
          issue($, "colonEnd"),
        ),
      ),
    _declaration_start: ($) => $._item_start,
    declaration_value: ($) => list($, componentBefore($, $._component, "}")),
    _curly_value: ($) => alias($._curly_block, $.simple_block),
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
    _unicode_value: ($) =>
      seq(
        list(
          $,
          componentBefore(
            $,
            choice(
              $._unicode_component,
              alias($._value_semicolon, ";"),
              alias($._unicode_curly, $.simple_block),
            ),
            null,
          ),
        ),
        repeat($._space),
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
      seq(
        alias($._important_bang, "!"),
        repeat($._space),
        field("name", $.identifier),
      ),
    _component: ($) => choice(atKeywordToken($), $._non_at_component),
    _non_at_component: ($) =>
      choice($._component_atom, $.function, $.simple_block),
    _component_atom: ($) =>
      choice(
        identifierToken($),
        alias($._unicode_range_name, $.identifier),
        $._non_ident_atom,
      ),
    _non_ident_atom: ($) => choice($._non_range_atom, $.string, ","),
    _non_range_atom: ($) =>
      choice($._dimension_token, $._hash_token, $.url, $._simple_atom),
    _simple_atom: ($) =>
      choice(
        $.number,
        $.percentage,
        $._html_comment_marker,
        $.delimiter,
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
        identifierToken($, true),
        alias($._unicode_range_name, $.identifier),
        dimensionToken($, true),
        hashToken($, true),
        alias($._unicode_url, $.url),
        $._simple_atom,
        alias($._unicode_string, $.string),
        ",",
        atKeywordToken($, true),
        $.unicode_range,
        alias($._unicode_function, $.function),
        alias($._unicode_block, $.simple_block),
      ),
    _unicode_inner: ($) =>
      choice(
        $._unicode_component,
        alias($._unicode_curly, $.simple_block),
        alias($._value_semicolon, ";"),
        $._space,
      ),
    _unicode_block: ($) => squareOrRoundBlock($, $._unicode_inner, true),
    _unicode_curly: ($) =>
      simpleBlock(
        $,
        "{",
        "}",
        "brace",
        $._unicode_inner,
        true,
        alias($._value_right_brace, "}"),
      ),
    _unicode_function: ($) => functionValue($, $._unicode_inner, true, true),
    string: ($) => string($),
    _unicode_string: ($) => string($, true),
    url: ($) => url($),
    _unicode_url: ($) => url($, true),
    _bad_url_space_tail: ($) => badUrlTail($, "urlSpace"),
    _bad_url_character_tail: ($) => badUrlTail($, "urlCharacter"),
    comment: ($) =>
      seq(
        alias($._comment_open, "/*"),
        repeat(choice($.comment_content, issue($, "encoding"))),
        choice(alias($._comment_close, "*/"), unclosed($, "commentEnd", true)),
      ),
    delimiter: () =>
      token(prec(-1, choice(...asciiDelimiters, outsidePrintableAscii))),
    _bad_selector_delimiter: () =>
      token(
        prec(-1, choice(...invalidSelectorDelimiters, outsidePrintableAscii)),
      ),
    _space: () => token(repeat1(choice(...cssWhitespace))),
    _dimension_token: ($) => dimensionToken($),
    _hash_token: ($) => hashToken($),
    _invalid_escape_delimiter: ($) =>
      alias($._invalid_escape_token, $.delimiter),
    _comment_open: () => /\/\*/,
    _comment_close: () => /\*\//,
    _cdo: () => /<!--/,
    _right_paren: () => ")",
    _html_comment_marker: ($) =>
      choice(alias($._cdo, "<!--"), alias($._cdc, "-->")),
    _semicolon: () => ";",
    _value_semicolon: () => /;/,
    _right_bracket: () => "]",
    _right_brace: ($) => alias($._value_right_brace, "}"),
    _value_right_brace: () => /[}]/,
    _name_spelling: ($) =>
      seq(
        repeat(
          choice(
            alias($._name_text, $.identifier_content),
            alias($._name_escape, $.escape),
            issue($, "nameEncoding"),
            alias($._name_escape_with_error, $.escape),
          ),
        ),
        choice(
          alias($._last_name_text, $.identifier_content),
          alias($._last_name_escape, $.escape),
          issue($, "lastNameEncoding"),
          alias($._last_name_escape_with_error, $.escape),
        ),
      ),
    _name_escape_with_error: ($) =>
      seq(alias($._bad_name_escape, "\\"), issue($, "escapedEncoding")),
    _last_name_escape_with_error: ($) =>
      seq(alias($._last_bad_name_escape, "\\"), issue($, "escapedEncoding")),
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
