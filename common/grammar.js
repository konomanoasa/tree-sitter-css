const cssWhitespace = [" ", "\t", "\n", "\r", "\f"];
const outsidePrintableAscii = new RegExp(
  `[^\\u{0} -~${cssWhitespace.join("")}\\u{10000}-\\u{10FFFF}]`,
  "u",
);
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
  common: {
    invalidEscape: ["_invalid_escape_delimiter", "invalid_escape"],
    escapedEnd: ["_end", "missing_escaped_code_point"],
    escapedEndSegment: ["_line_segment_end", "missing_escaped_code_point"],
    strayParen: ["_right_paren", "unexpected_closing_delimiter"],
    strayBracket: ["_right_bracket", "unexpected_closing_delimiter"],
    strayBrace: ["_right_brace", "unexpected_closing_delimiter"],
    colonEnd: ["_layout_end", "missing_colon"],
    colon: ["_missing_colon", "missing_colon"],
    parenthesis: ["_end", "missing_parenthesis"],
    parenthesisSegment: ["_segment_end", "missing_parenthesis"],
    bracket: ["_end", "missing_bracket"],
    bracketSegment: ["_segment_end", "missing_bracket"],
    brace: ["_end", "missing_brace"],
    braceSegment: ["_segment_end", "missing_brace"],
    encoding: ["_decode_error", "invalid_encoding"],
    undecodableProperty: ["_undecodable_property", "invalid_encoding"],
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
    urlSpace: ["_unexpected_space", "unexpected_url_whitespace"],
    functionEnd: ["_end", "missing_function_close"],
    functionEndSegment: ["_segment_end", "missing_function_close"],
    disallowedRule: ["_disallowed_rule", "disallowed_rule"],
  },
  css: {
    attributeName: ["_attribute_name_boundary", "missing_identifier"],
    badAttributeName: ["bad_attribute_name", "invalid_attribute_name"],
    attributeValue: ["_at_bracket", "missing_attribute_value"],
    attributeValueEnd: ["_end", "missing_attribute_value"],
    attributeMatcher: ["_missing_matcher", "missing_attribute_matcher"],
    matcherEquals: [
      "_matcher_equals_boundary",
      "missing_attribute_matcher_equals",
    ],
    matcherEqualsEnd: ["_layout_end", "missing_attribute_matcher_equals"],
    matcherSpace: ["_unexpected_space", "unexpected_matcher_whitespace"],
    namespaceSpace: ["_unexpected_space", "unexpected_namespace_whitespace"],
    dashedAttributeName: ["_dashed_token", "invalid_attribute_name"],
    badAttributeValue: ["bad_attribute_value", "invalid_attribute_value"],
    extraModifier: ["_attribute_modifier", "extra_attribute_modifier"],
    badAttributeModifier: [
      "bad_attribute_modifier",
      "invalid_attribute_modifier",
    ],
    argumentBoundary: ["_at_parenthesis", "missing_pseudo_argument"],
    argumentComma: ["_before_comma", "missing_pseudo_argument"],
    argumentEnd: ["_end", "missing_pseudo_argument"],
    argumentBeforeOf: ["_lex_of", "missing_pseudo_argument"],
    languageRangeComma: ["_before_comma", "missing_language_range"],
    languageRangeClose: ["_at_parenthesis", "missing_language_range"],
    languageRangeEnd: ["_end", "missing_language_range"],
    invalidLanguageRange: ["invalid_language_range", "invalid_pseudo_argument"],
    invalidNth: ["invalid_nth_argument", "invalid_pseudo_argument"],
    invalidNthChild: ["invalid_nth_child_argument", "invalid_pseudo_argument"],
    invalidArgument: ["invalid_argument", "invalid_pseudo_argument"],
    badCompound: ["invalid_compound_argument", "invalid_pseudo_argument"],
    extraSubclass: ["extra_subclass_argument", "invalid_pseudo_argument"],
    extraType: ["extra_type_argument", "invalid_pseudo_argument"],
    badPart: ["_invalid_part", "invalid_pseudo_argument"],
    compoundComma: ["_compound_comma_tail", "invalid_pseudo_argument"],
    badLevel: ["invalid_heading_level", "invalid_pseudo_argument"],
    badSelector: ["bad_selector_tokens", "invalid_selector_token"],
    initialBadSelector: [
      "initial_bad_selector_tokens",
      "invalid_selector_token",
    ],
    selectorHtmlMarker: ["_html_comment_marker", "invalid_selector_token"],
    selectorSemicolon: ["_semicolon", "invalid_selector_token"],
    selectorBraceBlock: ["_curly_block", "invalid_selector_token"],
    misplacedType: ["_misplaced_type", "invalid_selector_token"],
    misplacedSubclass: ["_post_pseudo_subclass", "invalid_selector_token"],
    argumentSelectorBoundary: [
      "_argument_selector_boundary",
      "missing_selector",
    ],
    emptySelectorArgument: ["_at_parenthesis", "missing_selector"],
    pseudoInReal: ["_disallowed_pseudo", "disallowed_pseudo_element"],
    customRule: ["custom_property_prefix", "custom_property_rule_prefix"],
    disallowedDeclaration: [
      "_disallowed_declaration",
      "disallowed_declaration",
    ],
    ruleSemicolon: ["_before_semicolon", "missing_rule_block"],
    ruleClose: ["_before_right_brace", "missing_rule_block"],
    ruleEnd: ["_end", "missing_rule_block"],
    preludeEnd: ["_end", "missing_prelude_component"],
    preludeBoundary: ["_prelude_boundary", "missing_prelude_component"],
    preludeClose: ["_before_right_brace", "missing_prelude_component"],
    badPrelude: ["_invalid_prelude_component", "invalid_prelude_component"],
    badScopeBound: ["_extra_scope_bound", "invalid_prelude_component"],
    badTopBrace: ["_top_brace", "invalid_prelude_component"],
    unexpectedPrelude: ["_unexpected_prelude", "unexpected_rule_prelude"],
    unexpectedTopPrelude: [
      "_unexpected_top_prelude",
      "unexpected_rule_prelude",
    ],
    ruleSelector: ["_before_rule_body", "missing_selector"],
    leadingCombinator: ["_unexpected_combinator", "unexpected_combinator"],
    idHash: ["unrestricted_hash", "invalid_id_hash"],
    selectorBoundary: ["_rule_selector_boundary", "missing_selector"],
    stylesheetBoundary: ["_stylesheet_selector_boundary", "missing_selector"],
    listStart: ["_before_comma", "missing_selector"],
    selectorEnd: ["_end", "missing_selector"],
    nameBoundary: ["_name_boundary", "missing_identifier"],
    typeName: ["_type_name_boundary", "missing_identifier"],
    localNameEnd: ["_layout_end", "missing_identifier"],
    nameEnd: ["_end", "missing_identifier"],
    undecodableSelector: ["_undecodable_selector", "invalid_encoding"],
    undecodableOperand: ["_undecodable_operand", "invalid_encoding"],
    blockEnd: ["_end", "missing_block_close"],
  },
  inline_css: {
    badDeclaration: ["bad_declaration", "invalid_declaration"],
    missingProperty: ["_missing_property_name", "missing_property_name"],
  },
};
const unfinishedIssues = {
  common: {
    priority: ["partial_priority", "incomplete_priority"],
  },
  css: {
    pseudoUrlName: ["_pseudo_url_name_boundary", "missing_identifier"],
    pseudoUrlToken: ["_partial_selector_url", "invalid_selector_token"],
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
    partialNth: ["partial_nth", "invalid_pseudo_argument"],
    partialModifier: ["partial_modifier", "invalid_attribute_modifier"],
    partialArgumentComment: ["_partial_comment", "invalid_pseudo_argument"],
    partialValueComment: ["_partial_comment", "invalid_attribute_value"],
    partialNameComment: ["_partial_comment", "invalid_attribute_name"],
    partialSelectorComment: ["_partial_comment", "invalid_selector_token"],
    partialAttributeComment: ["_partial_comment", "invalid_attribute_modifier"],
    partialOf: ["partial_of_word", "invalid_pseudo_argument"],
    partialPseudo: ["_partial_pseudo", "disallowed_pseudo_element"],
  },
  inline_css: {
    partialDeclaration: ["_partial_declaration", "invalid_declaration"],
  },
};
const itemIssues = [
  "encoding",
  "nameEncoding",
  "misplacedSubclass",
  "strayParen",
  "strayBracket",
  "strayBrace",
];

function forGrammar(table, name) {
  return { ...table.common, ...table[name] };
}

function diagnosticRules(name) {
  const unfinished = forGrammar(unfinishedIssues, name);
  const rules = {};
  for (const [key, [symbol, reason]] of Object.entries({
    ...forGrammar(issues, name),
    ...unfinished,
  })) {
    const outcome =
      key in unfinished || ["_end", "_layout_end"].includes(symbol)
        ? "incomplete_syntax"
        : "invalid_syntax";
    rules[`_${key}_reason`] = ($) => alias($[symbol], $[reason]);
    rules[`_${key}_outcome`] = ($) => alias($[`_${key}_reason`], $[outcome]);
    if (itemIssues.includes(key))
      rules[`_${key}_issue`] = ($) => issueField($, key);
  }
  return rules;
}

function escapes($, simple = $.escape) {
  return [
    simple,
    alias($.hex_escape, $.escape),
    alias($.escape_with_error, $.escape),
  ];
}

function nameParts($, ...others) {
  return repeat(
    choice(
      alias($._name_text, $.identifier_content),
      ...escapes($, alias($._name_escape, $.escape)),
      ...others,
    ),
  );
}

function lastNamePart($, ...others) {
  return choice(
    alias($._last_name_text, $.identifier_content),
    alias($._last_name_escape, $.escape),
    $._name_end,
    ...others,
  );
}

function numberSpelling($) {
  return seq(
    optional(alias($._sign, $.number_sign)),
    optional($._number_start),
    alias($._last_digits, $.number_digits),
  );
}

const numberForm = ($, start) => seq(start, numberSpelling($));
const identifierForm = ($, start) =>
  choice(alias($._plain_identifier, $.identifier_content), nameForm($, start));
const nameForm = ($, start) => seq(start, $._name_spelling);
const nthForm = ($, start) => seq(start, $._nth_spelling);
const functionForm = ($, start) => seq(start, $._function_spelling);
const urlForm = ($, start) =>
  seq(functionForm($, start), optional($._url_start_space));
const prefixedForm = (prefix) => ($, start) =>
  nameForm($, alias(start, prefix));
const dimensionForm = (unit) => ($, start) =>
  seq(
    start,
    field("value", alias($._number_spelling, $.number)),
    field("unit", alias($[unit], $.identifier)),
  );
const spellingForms = {
  common: {
    number: numberForm,
    identifier: identifierForm,
    identifier_eof: nameForm,
    custom_name: nameForm,
    unicode_range_name: nameForm,
    _ordinary_open: functionForm,
    var_reference_open: functionForm,
    url_start: urlForm,
    _quoted_url_open: urlForm,
    dimension: dimensionForm("name_spelling"),
    dimension_eof: dimensionForm("name_spelling"),
    hash: prefixedForm("#"),
    hash_eof: prefixedForm("#"),
    at_keyword: prefixedForm("@"),
    at_keyword_eof: prefixedForm("@"),
  },
  css: {
    _signed_integer: numberForm,
    _signless_integer: numberForm,
    _dashed_number: numberForm,
    modifier: nameForm,
    element_name_eof: nameForm,
    of: nameForm,
    nth_name: nameForm,
    odd_even: nameForm,
    n: nthForm,
    negative_n: nthForm,
    n_dash: nthForm,
    negative_n_dash: nthForm,
    n_digits: nthForm,
    negative_n_digits: nthForm,
    forgiving_open: functionForm,
    not_open: functionForm,
    has_open: functionForm,
    host_open: functionForm,
    slotted_open: functionForm,
    part_open: functionForm,
    lang_open: functionForm,
    ident_argument_open: functionForm,
    current_open: functionForm,
    heading_open: functionForm,
    nth_child_open: functionForm,
    nth_open: functionForm,
    n_dimension: dimensionForm("nth_spelling"),
    n_dash_dimension: dimensionForm("nth_spelling"),
    n_digits_dimension: dimensionForm("nth_spelling"),
    id_hash: prefixedForm("#"),
    id_hash_eof: prefixedForm("#"),
    conditional_keyword: prefixedForm("@"),
    function_keyword: prefixedForm("@"),
    layer_keyword: prefixedForm("@"),
    scope_keyword: prefixedForm("@"),
    scope_to: nameForm,
    starting_style_keyword: prefixedForm("@"),
  },
};

function spellingStart(name) {
  return `_lex_${name.replace(/^_/, "")}`;
}

function spellingRules(forms) {
  return Object.fromEntries(
    Object.entries(forms).map(([name, form]) => [
      name,
      ($) => form($, $[spellingStart(name)]),
    ]),
  );
}

function issueField($, key) {
  return field("issue", alias($[`_${key}_outcome`], $.syntax_issue));
}

function issue($, key) {
  return itemIssues.includes(key) ? $[`_${key}_issue`] : issueField($, key);
}

function unclosed($, key) {
  return choice(issue($, key), issue($, `${key}Segment`));
}

function trailingEscape($, token, type) {
  return seq(alias(token, type), unclosed($, "escapedEnd"));
}

function nodesAndIssues1(node, withIssue) {
  const part = seq(withIssue, repeat(node));
  return choice(seq(repeat1(node), repeat(part)), repeat1(part));
}

function nodesAndIssues(node, withIssue) {
  return optional(nodesAndIssues1(node, withIssue));
}

function nodesBeforeIssues(node, withIssue) {
  const nodes = repeat(node);
  return seq(repeat(seq(nodes, withIssue)), nodes);
}

function list(node, withIssue, first = choice(node, withIssue)) {
  return seq(first, nodesAndIssues(node, withIssue));
}

function componentList($, node, closing, first) {
  return list(node, componentWithIssue($, closing), first);
}

function componentWithIssue($, closing) {
  return choice($._component_with_issue, ...unexpectedClosers($, closing));
}

function badUrlTail($, reason) {
  return seq(
    issue($, reason),
    nodesAndIssues(
      choice($.bad_url_remnants, alias($.escape_with_error, $.escape)),
      issue($, "encoding"),
    ),
  );
}

const declarationColon = ($) => choice(":", alias($._declaration_colon, ":"));

function declarationSeparator($) {
  return choice(declarationColon($), $._separator_with_issue);
}

function declarationTail($, value, ...alternatives) {
  const priority = field("priority", $.important);
  return optional(
    choice(
      seq(field("value", value), optional(priority)),
      ...alternatives,
      priority,
    ),
  );
}

function priorityOrIssue($) {
  return choice(field("priority", $.important), issue($, "priority"));
}

function closeBlock($, open) {
  return seq(open, choice("}", issue($, "blockEnd")));
}

function block($, node, lastDeclaration, ...withIssue) {
  return seq(
    "{",
    nodesBeforeIssues(
      choice(";", node),
      choice(issue($, "encoding"), ...withIssue),
    ),
    optional(lastDeclaration),
  );
}

function anyDeclaration($) {
  return choice($.declaration, $._unicode_declaration_with_comment);
}

function mixedBlock($, item, atRule) {
  const declaration = anyDeclaration($);
  return block(
    $,
    choice(atRule, seq(optional($._item_start), item), seq(declaration, ";")),
    declaration,
  );
}

function groupBlock($, styleRule, atRule) {
  const declaration = issue($, "disallowedDeclaration");
  return block(
    $,
    choice(
      alias(styleRule, $.style_rule),
      alias($.group_qualified_rule, $.qualified_rule),
      atRule,
    ),
    declaration,
    seq(declaration, ";"),
  );
}

function atRuleForms($, context) {
  const stylesheet = context === "stylesheet";
  const scopeBody =
    context === "style" ? $.block : alias($.scoped_block, $.block);
  const groupBody =
    context === "style" || context === "scope"
      ? scopeBody
      : alias($.group_block, $.block);
  const prelude = stylesheet
    ? alias($.stylesheet_at_prelude, $.at_rule_prelude)
    : $.at_rule_prelude;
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
  const rule = (name, body, end, head = field("prelude", prelude)) =>
    seq(field("name", name), optional(head), choice(field("body", body), end));
  const functionBody = alias($.function_block, $.block);
  const conditional = rule(
    alias($.conditional_keyword, $.at_keyword),
    context === "function" ? functionBody : groupBody,
    missingBody,
  );
  const other = choice(
    rule($.at_keyword, alias($.generic_block, $.block), statementEnd),
    seq(field("name", escapedAtKeyword($)), $._end),
    rule(alias($.layer_keyword, $.at_keyword), groupBody, statementEnd),
    rule(alias($.function_keyword, $.at_keyword), functionBody, missingBody),
    rule(
      alias($.scope_keyword, $.at_keyword),
      scopeBody,
      missingBody,
      field(
        "prelude",
        alias(
          stylesheet ? $.stylesheet_scope_prelude : $.scope_prelude,
          $.at_rule_prelude,
        ),
      ),
    ),
    rule(
      alias($.starting_style_keyword, $.at_keyword),
      groupBody,
      missingBody,
      issue($, stylesheet ? "unexpectedTopPrelude" : "unexpectedPrelude"),
    ),
  );
  return { conditional, other };
}

function atRules($, context) {
  const { conditional, other } = atRuleForms($, context);
  return choice(conditional, other);
}

function scopePrelude($, stylesheet) {
  const bound = alias($.scope_bound, $.simple_block);
  const invalid = stylesheet
    ? choice($._scope_problem, issue($, "badTopBrace"))
    : $._scope_problem;
  const rest = repeat(choice(invalid, issue($, "badScopeBound")));
  const end = seq(
    field("keyword", alias($.scope_to, $.identifier)),
    choice(
      seq(repeat(invalid), field("end", bound), rest),
      repeat1(invalid),
      issue($, "preludeEnd"),
      issue($, "preludeBoundary"),
      ...(stylesheet ? [] : [issue($, "preludeClose")]),
    ),
  );
  return choice(
    repeat1(invalid),
    seq(
      repeat(invalid),
      choice(seq(field("start", bound), rest, optional(end)), end),
    ),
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
      optional(choice($._space_before_brace, $._space)),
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

function qualifiedRuleWithEnd($, prelude, end, ...gap) {
  return seq(
    field("prelude", alias(prelude, $.qualified_rule_prelude)),
    ...gap,
    choice(field("body", $.block), end),
  );
}

function openBlock($, open, inner, closing) {
  return seq(open, nodesAndIssues(inner, componentWithIssue($, closing)));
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

function openString($, quote, text) {
  return seq(
    quote,
    nodesAndIssues(
      choice(alias(text, $.string_content), ...escapes($)),
      issue($, "encoding"),
    ),
  );
}

function closeString($, open, close) {
  return seq(
    open,
    choice(close, issue($, "stringNewline"), unclosed($, "stringEnd")),
  );
}

function afterCombinator($, target) {
  return seq($.combinator, repeat(issue($, "leadingCombinator")), target);
}

function relativeSelector($, selector, problem, context = ruleSelectors) {
  return choice(
    selector,
    afterCombinator(
      $,
      choice(
        expectedSelector($, selector, context),
        alias(problem, $.complex_selector),
      ),
    ),
  );
}

function problemGap($, context) {
  return optional(
    context === argumentSelectors
      ? choice($._space_before_brace, $._space)
      : $._space,
  );
}

function selectorOperand($, unit) {
  return choice(unit, issue($, "undecodableOperand"));
}

function invalidOperand($, unit, context) {
  return seq($[context.problem], optional(unit));
}

function combinedOperand($, context = ruleSelectors, unit = selectorUnit($)) {
  const invalid = invalidOperand($, unit, context);
  const operand = expectedSelector($, selectorOperand($, unit), context);
  return choice(
    seq($.descendant_combinator, unit),
    seq(problemGap($, context), invalid),
    seq(
      optional($._space_before_combinator),
      afterCombinator($, choice(operand, invalid)),
    ),
  );
}

function selectorUnit($) {
  return choice(
    $.compound_selector,
    $._unit_with_pseudo_element,
    $._selector_unit_with_issue,
  );
}

function realUnit($) {
  return choice($.compound_selector, $._real_unit_with_issue);
}

function complexSelector($, combined, unit = selectorUnit($)) {
  return seq(selectorOperand($, unit), repeat(combined));
}

function invalidComplexSelector($, combined, context = ruleSelectors) {
  return seq(invalidOperand($, selectorUnit($), context), repeat(combined));
}

function selectorList($, first, next) {
  return seq(choice(first, issue($, "listStart")), repeat(next));
}

function relativeRuleSelectors($, firstProblem) {
  const relative = alias($.nested_relative_selector, $.relative_selector);
  return selectorList(
    $,
    choice(
      relative,
      relativeWithIssue($, relative, ruleSelectors, firstProblem),
    ),
    $._next_nested_selector,
  );
}

function nextSelector($, item, context = ruleSelectors) {
  return seq(optional($._space), ",", expectedSelector($, item, context));
}

function requiredSelectorArgument($, list, fieldName = "argument") {
  return choice(
    seq(field(fieldName, list), optional($._space)),
    issue($, "emptySelectorArgument"),
    issue($, "selectorEnd"),
  );
}

function selectorWithIssue(
  $,
  selector,
  context = ruleSelectors,
  firstProblem = $[context.problem],
) {
  const leadingCombinator = issue($, "leadingCombinator");
  return relativeWithIssue(
    $,
    selector,
    context,
    choice(firstProblem, leadingCombinator),
    choice($[context.problem], leadingCombinator),
  );
}

function relativeWithIssue(
  $,
  selector,
  context,
  firstProblem = $[context.problem],
  problem = $[context.problem],
) {
  return seq(
    firstProblem,
    repeat(seq(problemGap($, context), problem)),
    optional(seq(optional($._space), selector)),
  );
}

function pseudoFunction($, token, argument) {
  return seq(field("name", alias(token, $.function_token)), argument);
}

const escapedAtKeyword = ($) =>
  trailingEscape($, $.at_keyword_eof, $.at_keyword);
const escapedIdentifier = ($) =>
  trailingEscape($, $.identifier_eof, $.identifier);
const escapedDimension = ($) => trailingEscape($, $.dimension_eof, $.dimension);
const escapedHash = ($) => trailingEscape($, $.hash_eof, $.hash);
const identifierToken = ($) => choice($.identifier, escapedIdentifier($));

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
      choice(operand, $[issues.css[missing][0]], $._end, ...boundaries),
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

function badSelectorTokens($, tokens, onlyToken) {
  const last = choice(escapedAtKeyword($), escapedDimension($));
  return prec.right(choice(seq(tokens, optional(last)), onlyToken ?? last));
}

function badAttributeValues($) {
  return [
    $._attribute_atom,
    $._attribute_atom_with_issue,
    $._attribute_boundary,
    issue($, "invalidEscape"),
  ];
}

function roundBlock($) {
  return seq($._open_round, choice(")", issue($, "parenthesis")));
}

function squareBlock($) {
  return seq($._open_square, choice("]", issue($, "bracket")));
}

function invalidComponents($, node, ...valid) {
  const component = choice(...valid, node);
  const withIssue = choice(
    seq(decodeErrors($), $._argument_with_issue),
    seq($._decode_errors, component),
  );
  return prec.dynamic(
    -1,
    choice(
      list(component, withIssue, choice(node, $._argument_with_issue)),
      ...valid.map((first) =>
        seq(first, nodesAndIssues1(component, withIssue)),
      ),
    ),
  );
}

function pseudoName($) {
  return choice(identField($), issue($, "pseudoUrlName"));
}

function decodeErrors($) {
  return optional($._decode_errors);
}

function pseudoValue($, ...rules) {
  return choice(
    $._decode_errors,
    seq(decodeErrors($), choice(...rules), decodeErrors($)),
  );
}

function compoundItem($, compound) {
  const invalid = issue($, "badCompound");
  const extra = choice(invalid, issue($, "extraType"));
  return choice(
    seq(
      compound,
      optional(
        choice(
          extra,
          seq($._space, optional(choice(extra, issue($, "extraSubclass")))),
        ),
      ),
    ),
    invalid,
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
      seq(issue($, "partialNth"), decodeErrors($), $._end),
    ),
  );
}

function nthPlus($, type) {
  return seq(alias($._nth_sign, type), decodeErrors($));
}

function nthTerm($, name, plus) {
  return choice(
    alias($[`${name}_dimension`], $.dimension),
    seq(optional(nthPlus($, plus)), alias($[name], $.identifier)),
    alias($[`negative_${name}`], $.identifier),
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

function misplacedTypes($, unit) {
  const column = issue($, "partialColumn");
  return choice(
    seq(
      repeat1(seq(issue($, "misplacedType"), optional(unit))),
      optional(column),
    ),
    column,
  );
}

const stylesheetRules = {
  stylesheet: ($) =>
    nodesAndIssues(
      choice(
        $.style_rule,
        alias($.stylesheet_qualified_rule, $.qualified_rule),
        alias($.stylesheet_at_rule, $.at_rule),
        $._html_comment_marker,
      ),
      issue($, "encoding"),
    ),
  style_rule: ($) =>
    styleRule(
      $,
      alias($.stylesheet_selector_list, $.selector_list),
      issue($, "ruleEnd"),
    ),
  stylesheet_selector_list: ($) => {
    const complex = alias($.stylesheet_complex, $.complex_selector);
    return selectorList(
      $,
      choice(
        complex,
        selectorWithIssue(
          $,
          complex,
          stylesheetSelectors,
          choice($._initial_selector_problem, issue($, "partialCdo")),
        ),
      ),
      $._next_stylesheet_selector,
    );
  },
  _next_stylesheet_selector: ($) =>
    nextSelector(
      $,
      choice(
        alias($.stylesheet_complex, $.complex_selector),
        $._stylesheet_selector_with_issue,
      ),
      stylesheetSelectors,
    ),
  _stylesheet_selector_with_issue: ($) =>
    selectorWithIssue(
      $,
      alias($.stylesheet_complex, $.complex_selector),
      stylesheetSelectors,
    ),
  stylesheet_complex: ($) => complexSelector($, $._combined_stylesheet_operand),
  _combined_stylesheet_operand: ($) => combinedOperand($, stylesheetSelectors),
  group_style_rule: ($) => styleRule($, $.selector_list, nestedRuleEnd($)),
  scoped_style_rule: ($) =>
    styleRule(
      $,
      alias($.scoped_selector_list, $.relative_selector_list),
      nestedRuleEnd($),
    ),
  scoped_selector_list: ($) =>
    relativeRuleSelectors(
      $,
      choice($._initial_selector_problem, issue($, "selectorHtmlMarker")),
    ),
  nested_style_rule: ($) =>
    styleRule(
      $,
      alias($.nested_selector_list, $.relative_selector_list),
      nestedRuleEnd($),
    ),
  nested_selector_list: ($) =>
    blockRulePrelude(relativeRuleSelectors($, issue($, "undecodableSelector"))),
  _next_nested_selector: ($) =>
    nextSelector(
      $,
      choice(
        alias($.nested_relative_selector, $.relative_selector),
        $._nested_selector_with_issue,
      ),
    ),
  _nested_selector_with_issue: ($) =>
    relativeWithIssue(
      $,
      alias($.nested_relative_selector, $.relative_selector),
      ruleSelectors,
    ),
  nested_relative_selector: ($) =>
    relativeSelector($, $.complex_selector, $.problem_complex),
  problem_complex: ($) => invalidComplexSelector($, $._combined_operand),
  nesting_selector: () => "&",
  selector_list: ($) =>
    selectorList(
      $,
      choice(
        $.complex_selector,
        selectorWithIssue(
          $,
          $.complex_selector,
          ruleSelectors,
          choice($._initial_selector_problem, issue($, "selectorHtmlMarker")),
        ),
      ),
      $._next_selector,
    ),
  _next_selector: ($) =>
    nextSelector($, choice($.complex_selector, $._group_selector_with_issue)),
  _group_selector_with_issue: ($) => selectorWithIssue($, $.complex_selector),
  real_selector_list: ($) =>
    selectorList($, $._real_selector_item, $._next_real_selector),
  _next_real_selector: ($) =>
    nextSelector($, $._real_selector_item, argumentSelectors),
  _real_selector_item: ($) =>
    choice(
      alias($.real_complex, $.complex_selector),
      $._real_selector_with_issue,
    ),
  _real_selector_with_issue: ($) =>
    selectorWithIssue(
      $,
      alias($.real_complex, $.complex_selector),
      argumentSelectors,
    ),
  relative_selector_list: ($) =>
    selectorList($, $._relative_selector_item, $._next_relative_selector),
  _next_relative_selector: ($) =>
    nextSelector($, $._relative_selector_item, argumentSelectors),
  _relative_selector_item: ($) =>
    choice($.relative_selector, $._relative_selector_with_issue),
  _relative_selector_with_issue: ($) =>
    relativeWithIssue($, $.relative_selector, argumentSelectors),
  relative_selector: ($) =>
    relativeSelector(
      $,
      alias($.has_complex, $.complex_selector),
      $.has_problem_complex,
      argumentSelectors,
    ),
  has_problem_complex: ($) =>
    invalidComplexSelector($, $._combined_argument_operand, argumentSelectors),
  complex_selector: ($) => complexSelector($, $._combined_operand),
  _combined_operand: ($) => combinedOperand($),
  real_complex: ($) =>
    complexSelector($, $._combined_real_operand, realUnit($)),
  _combined_real_operand: ($) =>
    combinedOperand($, argumentSelectors, realUnit($)),
  _real_unit_with_issue: ($) => {
    const pseudos = repeat1(
      choice(issue($, "pseudoInReal"), issue($, "partialPseudo")),
    );
    const types = misplacedTypes(
      $,
      choice(seq($.compound_selector, optional(pseudos)), pseudos),
    );
    return choice(
      seq(optional($.compound_selector), pseudos, optional(types)),
      seq($.compound_selector, types),
    );
  },
  has_complex: ($) => complexSelector($, $._combined_argument_operand),
  _combined_argument_operand: ($) => combinedOperand($, argumentSelectors),
  _disallowed_pseudo: ($) => $.pseudo_compound_selector,
  _partial_pseudo: ($) =>
    alias($.partial_pseudo_compound, $.pseudo_compound_selector),
  partial_pseudo_compound: ($) =>
    alias($.partial_pseudo_element, $.pseudo_element_selector),
  partial_pseudo_element: ($) =>
    seq(
      alias($._element_colon, ":"),
      field("name", alias($.element_name_eof, $.identifier)),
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
      issue($, "invalidEscape"),
      issue($, "undecodableSelector"),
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
  _misplaced_type: ($) => $.type_selector,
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
  _partial_id_hash: ($) => alias($.hash_dash, $.hash),
  hash_dash: ($) => seq(alias($._hash_dash_prefix, "#"), $._name_spelling),
  _partial_name: ($) => alias($._final_dash, $.delimiter),
  _partial_star: ($) => seq($._final_star, alias("*", $.delimiter)),
  _partial_comment: ($) => alias($._final_slash, $.delimiter),
  partial_modifier: ($) => seq($._modifier_prefix, identifierToken($)),
  partial_of_word: ($) => seq($._of_prefix, identifierToken($)),
  invalid_nth_argument: ($) => invalidComponents($, $._nth_component),
  invalid_nth_child_argument: ($) =>
    invalidComponents($, $._nth_non_of_component),
  _nth_component: ($) =>
    choice($._nth_non_of_component, alias($.of, $.identifier)),
  _nth_non_of_component: ($) =>
    choice(
      $._non_ident_atom,
      alias($.nth_name, $.identifier),
      $.at_keyword,
      $.function,
      $.simple_block,
      $._curly_block,
      ";",
      alias($._nth_sign, $.delimiter),
      alias($._nth_plus, $.delimiter),
      alias("-", $.delimiter),
      ...[
        $.odd_even,
        $.n,
        $.negative_n,
        $.n_dash,
        $.negative_n_dash,
        $.n_digits,
        $.negative_n_digits,
      ].map((token) => alias(token, $.identifier)),
      ...[$._signed_integer, $._signless_integer].map((token) =>
        alias(token, $.number),
      ),
      ...[$.n_dimension, $.n_dash_dimension, $.n_digits_dimension].map(
        (token) => alias(token, $.dimension),
      ),
    ),
  invalid_argument: ($) =>
    invalidComponents(
      $,
      choice($.string, $._non_range_component, ","),
      $.identifier,
    ),
  initial_bad_selector_tokens: ($) =>
    badSelectorTokens(
      $,
      seq($._bad_selector_token, repeat($._later_bad_selector_token)),
      escapedDimension($),
    ),
  bad_selector_tokens: ($) =>
    badSelectorTokens($, repeat1($._later_bad_selector_token)),
  _later_bad_selector_token: ($) =>
    choice($.at_keyword, $._partial_at, $._bad_selector_token),
  _partial_selector_url: ($) => seq($._after_pseudo_url_boundary, $.url),
  _bad_selector_token: ($) =>
    choice(
      $.number,
      seq(alias($._dashed_number, $.number), $._partial_name),
      $.percentage,
      $.dimension,
      $.string,
      $.url,
      $.function,
      alias($.round, $.simple_block),
      alias($._bad_selector_delimiter, $.delimiter),
    ),
  round: ($) => roundBlock($),
  square: ($) => squareBlock($),
  _bad_selector_delimiter: () =>
    token(choice(...invalidSelectorDelimiters, outsidePrintableAscii)),
  _semicolon: () => ";",
  _unit_with_pseudo_element: ($) =>
    seq(optional($.compound_selector), repeat1($.pseudo_compound_selector)),
  _selector_unit_with_issue: ($) => {
    const unit = choice($.compound_selector, $._unit_with_pseudo_element);
    return seq(unit, misplacedTypes($, unit));
  },
  _post_pseudo_subclass: ($) => choice(...nonPseudoSubclasses($)),
  compound_selector: ($) => {
    const subclass = choice(...nonPseudoSubclasses($), $.pseudo_class_selector);
    const partial = issue($, "partialId");
    return choice(
      partial,
      seq(
        choice($.type_selector, subclass),
        repeat(subclass),
        optional(partial),
      ),
    );
  },
  pseudo_compound_selector: ($) =>
    seq(
      $.pseudo_element_selector,
      nodesAndIssues($.pseudo_class_selector, issue($, "misplacedSubclass")),
    ),
  combinator: ($) =>
    choice(
      ">",
      "+",
      "~",
      alias($._column_operator, "||"),
      seq(alias($._column_bar, "|"), "|"),
      seq(
        alias($._reference_slash, "/"),
        optional($.namespace_prefix),
        field("name", $.identifier),
        "/",
      ),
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
  _misplaced_bar: ($) => alias($.final_bar_type, $.type_selector),
  final_bar_type: ($) =>
    seq(
      alias($._final_bar_prefix, $.namespace_prefix),
      // Keep typeName for EOF lookahead past comments.
      choice(issue($, "typeName"), issue($, "localNameEnd")),
    ),
  _final_bar_prefix: ($) => alias($._final_bar, "|"),
  _undecodable_name: ($) =>
    seq(
      issue($, "encoding"),
      repeat(seq($._selector_name_comments, issue($, "encoding"))),
      $._undecodable_name_end,
    ),
  _undecodable_name_end: ($) =>
    choice(
      seq(
        optional($._selector_name_comments),
        choice(field("name", identifierToken($)), issue($, "partialName")),
      ),
      $._name_boundary,
      $._end,
    ),
  class_selector: ($) =>
    seq(".", optional($._selector_name_comments), identField($)),
  id_selector: ($) =>
    choice(
      field(
        "name",
        choice(
          alias($.id_hash, $.hash),
          trailingEscape($, $.id_hash_eof, $.hash),
        ),
      ),
      issue($, "idHash"),
      issue($, "partialIdHash"),
    ),
  unrestricted_hash: ($) => choice($.hash, escapedHash($)),
  attribute_selector: ($) =>
    prec.dynamic(
      -(namespaceWeight + attributeWeight),
      seq(
        "[",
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
    choice(alias($._dashed_number, $.number), alias($._at_prefix, $.delimiter)),
  bad_attribute_name: ($) =>
    choice(alias("*", $.delimiter), $.string, ...badAttributeValues($)),
  _attribute_comparison: ($) =>
    seq(
      $._attribute_operator,
      $._attribute_value,
      repeat($._gap),
      attributeModifiers($),
    ),
  _attribute_operator: ($) =>
    choice(
      field("operator", $.attribute_matcher),
      attributeIssue($, "attributeMatcher"),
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
  bad_attribute_value: ($) => choice(...badAttributeValues($)),
  _attribute_atom: ($) =>
    choice(
      $.number,
      $.dimension,
      $.percentage,
      $.hash,
      $.at_keyword,
      $.delimiter,
    ),
  _attribute_atom_with_issue: ($) =>
    choice(escapedDimension($), escapedHash($), escapedAtKeyword($)),
  _attribute_boundary: ($) =>
    choice(
      $._html_comment_marker,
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
  _attribute_modifier: ($) => alias($.modifier, $.identifier),
  bad_attribute_modifier: ($) =>
    choice(
      $.string,
      $._attribute_boundary,
      issue($, "invalidEscape"),
      prec.right(
        seq(
          choice(
            seq(
              repeat1(choice($.identifier, $._attribute_atom)),
              optional(
                choice(escapedIdentifier($), $._attribute_atom_with_issue),
              ),
            ),
            escapedIdentifier($),
            $._attribute_atom_with_issue,
          ),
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
  pseudo_class_selector: ($) =>
    seq(
      $._pseudo_colon,
      choice(
        pseudoName($),
        alias($.pseudo_function, $.function),
        seq($._open_pseudo, choice(")", issue($, "functionEnd"))),
      ),
    ),
  _open_pseudo: ($) => {
    const strict = alias($.real_selector_list, $.selector_list);
    const forgiving = alias($.real_selector_list, $.forgiving_selector_list);
    return choice(
      pseudoFunction(
        $,
        $.forgiving_open,
        optional(seq(field("argument", forgiving), optional($._space))),
      ),
      pseudoFunction($, $.not_open, requiredSelectorArgument($, strict)),
      pseudoFunction($, $.host_open, $._compound_argument),
      pseudoFunction(
        $,
        $.has_open,
        requiredSelectorArgument($, $.relative_selector_list),
      ),
      pseudoFunction(
        $,
        $.lang_open,
        requiredArgument($, field("argument", $.language_range_list)),
      ),
      pseudoFunction($, $.ident_argument_open, $._identifier_argument),
      pseudoFunction(
        $,
        $.current_open,
        requiredArgument($, field("argument", $.compound_selector_list)),
      ),
      pseudoFunction(
        $,
        $.heading_open,
        requiredArgument($, field("argument", $.heading_level_list)),
      ),
      pseudoFunction($, $.nth_open, $._nth_argument),
      pseudoFunction(
        $,
        $.nth_child_open,
        choice(
          $._nth_child_formula,
          seq($._nth_child_of, requiredSelectorArgument($, strict, "of")),
        ),
      ),
    );
  },
  pseudo_element_selector: ($) =>
    choice(
      seq(alias($._element_colon, ":"), field("name", $.identifier)),
      seq(
        choice(
          seq("::", optional($._selector_name_comments)),
          seq(alias($._element_colon, ":"), $._pseudo_colon),
        ),
        choice(
          pseudoName($),
          alias($.pseudo_function, $.function),
          seq($._open_pseudo_element, choice(")", issue($, "functionEnd"))),
        ),
      ),
    ),
  _open_pseudo_element: ($) =>
    choice(
      pseudoFunction($, $.slotted_open, $._compound_argument),
      pseudoFunction(
        $,
        $.part_open,
        requiredArgument(
          $,
          repeat1(
            choice(
              field("argument", identifierToken($)),
              issue($, "badPart"),
              escapedDimension($),
              escapedHash($),
              escapedAtKeyword($),
              ...unexpectedClosers($, ")"),
              issue($, "invalidEscape"),
              issue($, "encoding"),
            ),
          ),
        ),
      ),
    ),
  _invalid_part: ($) => choice($.string, $._non_range_component, ","),
  _compound_argument: ($) =>
    requiredArgument(
      $,
      choice(
        seq(
          compoundItem($, field("argument", $.compound_selector)),
          optional(issue($, "compoundComma")),
        ),
        issue($, "compoundComma"),
      ),
    ),
  _compound_comma_tail: ($) => componentList($, $._inner_component, ")", ","),
  compound_selector_list: ($) => {
    const item = choice(
      compoundItem($, $.compound_selector),
      issue($, "listStart"),
    );
    return seq(
      item,
      repeat(
        seq(
          ",",
          choice(
            item,
            issue($, "emptySelectorArgument"),
            issue($, "selectorEnd"),
          ),
        ),
      ),
    );
  },
  invalid_compound_argument: ($) =>
    componentList(
      $,
      $._non_comma_component,
      ")",
      choice(
        $.combinator,
        $.pseudo_element_selector,
        $._bad_selector_token,
        $.at_keyword,
        escapedAtKeyword($),
        escapedDimension($),
        $._curly_block,
        ";",
        $._html_comment_marker,
        ...unexpectedClosers($, ")"),
        issue($, "invalidEscape"),
        issue($, "encoding"),
      ),
    ),
  extra_subclass_argument: ($) =>
    componentList(
      $,
      $._non_comma_component,
      ")",
      choice(...nonPseudoSubclasses($), $.pseudo_class_selector),
    ),
  extra_type_argument: ($) =>
    componentList($, $._non_comma_component, ")", $.type_selector),
  pseudo_function: ($) =>
    seq($._open_pseudo_function, choice(")", issue($, "functionEnd"))),
  _open_pseudo_function: ($) =>
    seq(
      field("name", $.function_token),
      requiredArgument(
        $,
        choice(
          $._space,
          seq(
            optional($._space),
            list($._inner_component, componentWithIssue($, ")")),
          ),
        ),
      ),
    ),
  heading_level_list: ($) => {
    const item = choice(
      $._integer_level,
      issue($, "badLevel"),
      issue($, "argumentComma"),
    );
    return seq(item, repeat(seq(",", requiredArgument($, item))));
  },
  _integer_level: ($) =>
    choice(
      alias($._signed_integer, $.number),
      alias($._signless_integer, $.number),
    ),
  invalid_heading_level: ($) =>
    invalidComponents($, $._non_comma_component, $._integer_level),
  _non_comma_component: ($) =>
    choice($.identifier, $.string, $._non_range_component),
  _identifier_argument: ($) =>
    requiredArgument(
      $,
      pseudoValue(
        $,
        field("argument", identifierToken($)),
        issue($, "invalidArgument"),
        issue($, "partialArgument"),
        seq(
          optional(seq(field("argument", $.identifier), decodeErrors($))),
          issue($, "partialArgumentComment"),
        ),
      ),
    ),
  _language_range_with_issue: ($) => {
    const range = choice($._identifier_or_string, escapedIdentifier($));
    return choice(
      pseudoValue(
        $,
        escapedIdentifier($),
        seq(
          optional(seq(range, decodeErrors($))),
          issue($, "partialArgumentComment"),
        ),
        issue($, "invalidLanguageRange"),
        issue($, "partialArgument"),
      ),
      seq($._decode_errors, $._identifier_or_string, decodeErrors($)),
      seq($._identifier_or_string, $._decode_errors),
    );
  },
  language_range_list: ($) =>
    seq($._language_range_item, repeat($._next_language_range)),
  _next_language_range: ($) =>
    seq(
      ",",
      choice(
        $._language_range_item,
        issue($, "languageRangeClose"),
        issue($, "languageRangeEnd"),
      ),
    ),
  _language_range_item: ($) =>
    choice(
      $._identifier_or_string,
      $._language_range_with_issue,
      issue($, "languageRangeComma"),
    ),
  _identifier_or_string: ($) => choice($.identifier, $.string),
  invalid_language_range: ($) =>
    invalidComponents($, $._non_range_component, $._identifier_or_string),
  _non_range_component: ($) =>
    choice(
      $._non_range_atom,
      $.at_keyword,
      $.function,
      $.simple_block,
      $._curly_block,
      ";",
    ),
  _argument_with_issue: ($) =>
    choice(
      $._atom_with_issue,
      escapedAtKeyword($),
      ...unexpectedClosers($, ")"),
    ),
  _nth_argument: ($) => nthArgument($, "invalidNth"),
  _nth_child_formula: ($) =>
    nthArgument(
      $,
      "invalidNthChild",
      seq(
        field("argument", $.an_plus_b),
        decodeErrors($),
        issue($, "partialOf"),
      ),
    ),
  _nth_child_of: ($) =>
    choice(
      seq($._nth_child_formula, alias($.of, $.identifier)),
      seq(issue($, "argumentBeforeOf"), alias($.name_spelling, $.identifier)),
    ),
  an_plus_b: ($) =>
    choice(
      alias($.odd_even, $.identifier),
      alias($._signed_integer, $.number),
      alias($._signless_integer, $.number),
      nthTerm($, "n_digits", "+"),
      seq(nthTerm($, "n", "+"), optional($._nth_offset)),
      seq(nthTerm($, "n_dash", "+"), $._nth_unsigned_offset),
    ),
  _nth_offset: ($) =>
    seq(
      decodeErrors($),
      choice(
        alias($._signed_integer, $.number),
        seq(choice(alias($._nth_plus, "+"), "-"), $._nth_unsigned_offset),
      ),
    ),
  _nth_unsigned_offset: ($) =>
    seq(decodeErrors($), alias($._signless_integer, $.number)),
  _partial_nth_offset: ($) =>
    seq(
      decodeErrors($),
      alias(
        choice("-", $._nth_plus, $._final_plus, $._final_dash),
        $.delimiter,
      ),
    ),
  partial_nth: ($) =>
    choice(
      $._partial_name,
      seq(
        $._nth_prefix,
        choice(identifierToken($), $.dimension, escapedDimension($)),
      ),
      seq(nthPlus($, $.delimiter), $._nth_n_prefix, identifierToken($)),
      seq(optional(seq($.an_plus_b, decodeErrors($))), $._partial_comment),
      seq(
        choice(
          alias($._final_plus, $.delimiter),
          nthTerm($, "n_dash", $.delimiter),
          seq(nthTerm($, "n", $.delimiter), $._partial_nth_offset),
        ),
        optional(seq(decodeErrors($), $._partial_comment)),
      ),
    ),
  _nth_spelling: ($) =>
    seq(
      nameParts(
        $,
        alias($._nth_dash, "-"),
        alias($._nth_digits, $.number_digits),
      ),
      lastNamePart(
        $,
        alias($._last_nth_dash, "-"),
        alias($._last_nth_digits, $.number_digits),
      ),
    ),
  nth_spelling: ($) => $._nth_spelling,
  block: ($) => closeBlock($, $._open_block),
  _open_block: ($) =>
    mixedBlock(
      $,
      choice(
        alias($.nested_style_rule, $.style_rule),
        alias($.nested_qualified_rule, $.qualified_rule),
      ),
      alias($.nested_at_rule, $.at_rule),
    ),
  generic_block: ($) => closeBlock($, $._open_generic_block),
  _open_generic_block: ($) => mixedBlock($, $.qualified_rule, $.at_rule),
  function_block: ($) => closeBlock($, $._open_function_block),
  _open_function_block: ($) => {
    const declaration = anyDeclaration($);
    return block(
      $,
      choice(alias($.function_condition, $.at_rule), seq(declaration, ";")),
      declaration,
      issue($, "disallowedRule"),
    );
  },
  function_condition: ($) => atRuleForms($, "function").conditional,
  _disallowed_rule: ($) =>
    choice(
      alias($.nonconditional_at_rule, $.at_rule),
      seq(optional($._item_start), $.qualified_rule),
    ),
  nonconditional_at_rule: ($) => atRuleForms($, "function").other,
  group_block: ($) => closeBlock($, $._open_group_block),
  _open_group_block: ($) => groupBlock($, $.group_style_rule, $.at_rule),
  scoped_block: ($) => closeBlock($, $._open_scoped_block),
  _open_scoped_block: ($) =>
    groupBlock($, $.scoped_style_rule, alias($.scoped_at_rule, $.at_rule)),
  _disallowed_declaration: ($) => alias($.custom_declaration, $.declaration),
  custom_declaration: ($) => $._custom_declaration,
  custom_property_prefix: ($) => $._custom_property_prefix,
  stylesheet_qualified_rule: ($) =>
    qualifiedRuleWithEnd($, $.stylesheet_rule_prelude, issue($, "ruleEnd")),
  stylesheet_rule_prelude: ($) =>
    componentList(
      $,
      choice($._component, ";"),
      undefined,
      choice(
        issue($, "customRule"),
        ...unexpectedClosers($),
        issue($, "selectorSemicolon"),
      ),
    ),
  group_qualified_rule: ($) =>
    qualifiedRuleWithEnd($, $.group_rule_prelude, nestedRuleEnd($)),
  group_rule_prelude: ($) =>
    componentList($, $._component, "}", choice(...unexpectedClosers($, "}"))),
  nested_qualified_rule: ($) =>
    choice(
      qualifiedRuleWithEnd($, $.nested_rule_prelude, nestedRuleEnd($)),
      qualifiedRuleWithEnd(
        $,
        $.nested_bad_prelude,
        nestedRuleEnd($),
        optional($._space),
      ),
    ),
  nested_rule_prelude: ($) =>
    componentList(
      $,
      $._component,
      "}",
      choice(
        ...unexpectedClosers($, "}"),
        seq(
          issue($, "initialBadSelector"),
          optional($._space),
          choice($._component, componentWithIssue($, "}")),
        ),
        issue($, "partialSelectorComment"),
        issue($, "partialAt"),
        issue($, "invalidEscape"),
        issue($, "selectorHtmlMarker"),
      ),
    ),
  nested_bad_prelude: ($) => issue($, "initialBadSelector"),
  qualified_rule: ($) => {
    const body = field("body", alias($.generic_block, $.block));
    return choice(
      body,
      seq(
        field("prelude", $.qualified_rule_prelude),
        choice(body, nestedRuleEnd($)),
      ),
    );
  },
  qualified_rule_prelude: ($) =>
    blockRulePrelude(
      componentList(
        $,
        $._component,
        "}",
        choice(
          $._non_at_component,
          $._atom_with_issue,
          ...unexpectedClosers($, "}"),
        ),
      ),
    ),
  stylesheet_at_rule: ($) => atRules($, "stylesheet"),
  stylesheet_at_prelude: ($) =>
    componentList($, choice($._component, "}"), "}"),
  at_rule: ($) => atRules($, "group"),
  scoped_at_rule: ($) => atRules($, "scope"),
  nested_at_rule: ($) => atRules($, "style"),
  at_rule_prelude: ($) => componentList($, $._component, "}"),
  stylesheet_scope_prelude: ($) => scopePrelude($, true),
  scope_prelude: ($) => scopePrelude($, false),
  scope_bound: ($) =>
    seq(
      "(",
      choice(
        seq(alias($.real_selector_list, $.selector_list), optional($._space)),
        alias($.empty_scope_selector_list, $.selector_list),
      ),
      choice(")", issue($, "parenthesis")),
    ),
  empty_scope_selector_list: ($) =>
    choice(issue($, "emptySelectorArgument"), issue($, "selectorEnd")),
  _prelude_boundary: ($) => choice($._before_rule_body, $._before_semicolon),
  _scope_problem: ($) =>
    choice(issue($, "badPrelude"), componentWithIssue($, "}")),
  _extra_scope_bound: ($) => alias($.scope_bound, $.simple_block),
  _top_brace: () => "}",
  _invalid_prelude_component: ($) =>
    choice(
      $.at_keyword,
      $.identifier,
      $._non_ident_atom,
      $.function,
      alias($.square, $.simple_block),
    ),
  _unexpected_prelude: ($) => field("prelude", $.at_rule_prelude),
  _unexpected_top_prelude: ($) =>
    field("prelude", alias($.stylesheet_at_prelude, $.at_rule_prelude)),
};

const inlineRules = {
  declaration_list: ($) =>
    seq(
      repeat($._items_with_issue),
      repeat($._item),
      optional(
        choice(
          anyDeclaration($),
          issue($, "badDeclaration"),
          issue($, "partialDeclaration"),
        ),
      ),
    ),
  _items_with_issue: ($) =>
    seq(
      repeat($._item),
      choice(
        issue($, "encoding"),
        ...unexpectedClosers($),
        issue($, "disallowedRule"),
        seq(issue($, "badDeclaration"), ";"),
      ),
    ),
  _item: ($) => seq(optional(anyDeclaration($)), ";"),
  _disallowed_rule: ($) => choice($.at_rule, $.qualified_rule),
  at_rule: ($) =>
    seq(
      $._at_rule_start,
      field("name", choice($.at_keyword, escapedAtKeyword($))),
      optional(
        field("prelude", alias($.qualified_rule_prelude, $.at_rule_prelude)),
      ),
      choice(field("body", $._curly_block), ";", $._end),
    ),
  qualified_rule: ($) =>
    seq(
      $._non_declaration,
      optional(field("prelude", $.qualified_rule_prelude)),
      field("body", $._curly_block),
    ),
  _inline_components: ($) => componentList($, $._component),
  qualified_rule_prelude: ($) => $._inline_components,
  bad_declaration: ($) => seq($._non_declaration, $._inline_components),
  _partial_declaration: ($) =>
    alias(choice($._final_dash, $._final_slash), $.delimiter),
};

const variants = {
  css: {
    externals: ($) => [
      $._nth_dash,
      $._nth_digits,
      $._last_nth_dash,
      $._last_nth_digits,
      $._undecodable_selector,
      $._undecodable_operand,
      $._nth_prefix,
      $._nth_n_prefix,
      $._of_prefix,
      $._modifier_prefix,
      $._at_prefix,
      $._cdo_prefix,
      $._hash_prefix,
      $._hash_dash_prefix,
      $._final_plus,
      $._nth_sign,
      $._nth_plus,
      $._final_star,
      $._partial_matcher,
      $.descendant_combinator,
      $._space_before_brace,
      $._space_before_combinator,
      $._column_operator,
      $._reference_slash,
      $._column_bar,
      $._final_bar,
      $._before_comma,
      $._before_comment,
      $._element_colon,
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
      $._matcher_gap,
      $._matcher_equals_boundary,
      $._before_semicolon,
      $._before_right_brace,
      $._before_rule_body,
    ],
    inline: ($) => [
      $._bad_selector_token,
      $._later_bad_selector_token,
      $._pseudo_colon,
      $._real_selector_item,
      $._relative_selector_item,
      $._initial_selector_problem,
      $._selector_problem,
      $._gap,
      $._language_range_item,
    ],
    precedences: ($) => [[$.namespace_prefix, $.type_selector]],
    conflicts: ($) => [
      [$.partial_nth],
      [$.an_plus_b, $.partial_nth],
      [$._nth_offset, $._partial_nth_offset],
      [$._nth_non_of_component, $.partial_nth],
      [$._nth_non_of_component, $.an_plus_b, $.partial_nth],
      [$._open_block, $._declaration_start],
      [$._open_generic_block, $._declaration_start],
      [$._disallowed_rule, $._declaration_start],
      [$._declaration_start],
      [$.type_selector, $.declaration],
      [$.declaration, $.qualified_rule_prelude],
      [$._separator_with_issue, $._component_with_issue],
      [$.namespace_prefix, $._attribute_name_token],
      [$.namespace_prefix, $.bad_attribute_name],
      [$._attribute_name, $._attributeName_reason],
      [$._attribute_name],
      [$.invalid_nth_argument],
      [$.invalid_nth_child_argument],
      [$._nth_non_of_component, $.an_plus_b],
      [$.nested_rule_prelude, $.nested_bad_prelude],
      [$._identifier_argument, $._atom_with_issue],
      [$.invalid_argument],
      [$.invalid_language_range],
      [$._language_range_with_issue, $._atom_with_issue],
      [$.has_complex],
      [$.nested_selector_list],
      [$.scoped_selector_list],
      [$.problem_complex],
      [$.relative_selector_list],
      [$.has_problem_complex],
      [$.real_selector_list],
      [$.real_complex],
      [$.complex_selector],
      [$.stylesheet_complex],
      [$.stylesheet_selector_list],
      [$.selector_list],
      [$._stylesheet_selector_with_issue],
      [$._group_selector_with_issue],
      [$._nested_selector_with_issue],
      [$._real_selector_with_issue],
      [$._relative_selector_with_issue],
    ],
    rules: stylesheetRules,
  },
  inline_css: {
    externals: ($) => [
      $._non_declaration,
      $._at_rule_start,
      $._missing_property_name,
    ],
    inline: () => [],
    precedences: () => [],
    conflicts: () => [],
    rules: inlineRules,
  },
};

export default function defineGrammar(name) {
  const stylesheet = name === "css";
  const variant = variants[name];
  const spellings = forGrammar(spellingForms, name);
  const closing = stylesheet ? "}" : undefined;
  return grammar({
    name,
    externals: ($) => [
      ...Object.keys(spellings).map((rule) => $[spellingStart(rule)]),
      $._plain_identifier,
      $._percentage_number,
      $._name_text,
      $._name_escape,
      $._last_name_text,
      $._last_name_escape,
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
      $._unexpected_space,
      $.bad_url_remnants,
      $._single_text,
      $._double_text,
      $._single_close,
      $._double_close,
      $.escape,
      $.comment_content,
      $._decode_error,
      $._undecodable_property,
      $._at_newline,
      $._end,
      $._final_slash,
      $._final_dash,
      $._layout_end,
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
      $._partial_bang,
      $._item_start,
      $._missing_colon,
      $._declaration_colon,
      $._cdc,
      $._url_escape_eof,
      $._invalid_escape_token,
      ...variant.externals($),
      $._error_sentinel,
    ],
    extras: ($) => [$.comment, $._space],
    inline: ($) => [
      $._component,
      $._non_at_component,
      $._inner_component,
      $._unicode_component,
      $._non_range_atom,
      $._non_ident_atom,
      $._function_start,
      $._ordinary_open,
      $._quoted_url_open,
      $._function_spelling,
      ...variant.inline($),
    ],
    precedences: variant.precedences,
    conflicts: variant.conflicts,
    rules: {
      ...variant.rules,
      declaration: ($) =>
        choice(
          seq(
            $._unicode_declaration,
            $._bounded_end,
            optional(priorityOrIssue($)),
          ),
          seq(
            $._unicode_declaration_start,
            $._empty_value,
            optional(field("priority", $.important)),
          ),
          seq(
            optional($._declaration_start),
            choice(
              seq(field("name", escapedIdentifier($)), issue($, "colonEnd")),
              seq(
                choice(
                  field("name", $.identifier),
                  issue($, "undecodableProperty"),
                  ...(stylesheet ? [] : [issue($, "missingProperty")]),
                ),
                declarationSeparator($),
                declarationTail(
                  $,
                  $.declaration_value,
                  seq(
                    field("value", alias($._curly_block, $.declaration_value)),
                    optional(priorityOrIssue($)),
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
          field("name", alias($.unicode_range_name, $.identifier)),
          declarationSeparator($),
        ),
      _unicode_declaration: ($) =>
        seq(
          $._unicode_declaration_start,
          $._bounded_start,
          field("value", alias($.unicode_value, $.declaration_value)),
        ),
      unicode_declaration: ($) => $._unicode_declaration,
      _unicode_declaration_with_comment: ($) =>
        seq(
          alias($.unicode_declaration, $.declaration),
          $._value_tail,
          $._bounded_end,
        ),
      _custom_property_prefix: ($) =>
        seq(
          field("name", alias($.custom_name, $.identifier)),
          decodeErrors($),
          ":",
        ),
      _custom_declaration: ($) =>
        seq(
          $._custom_property_prefix,
          declarationTail($, alias($.custom_value, $.declaration_value)),
        ),
      _separator_with_issue: ($) =>
        choice(
          seq($._decode_errors, declarationColon($)),
          seq(decodeErrors($), choice(issue($, "colon"), issue($, "colonEnd"))),
        ),
      _decode_errors: ($) => repeat1(issue($, "encoding")),
      _declaration_start: ($) => $._item_start,
      declaration_value: ($) => componentList($, $._component, closing),
      partial_priority: ($) => {
        const slash = alias($._final_slash, $.delimiter);
        return seq(
          alias($._partial_bang, "!"),
          optional(
            choice(
              identifierToken($),
              slash,
              ...(stylesheet ? [] : [seq($.identifier, slash)]),
            ),
          ),
        );
      },
      unicode_value: ($) => {
        const gap = optional($._value_gap);
        const withIssue = componentWithIssue($);
        return seq(
          choice($._unicode_component, withIssue),
          nodesBeforeIssues(
            seq(gap, $._unicode_component),
            seq(gap, withIssue),
          ),
        );
      },
      custom_value: ($) =>
        componentList($, choice($._component, $._curly_block), closing),
      important: ($) =>
        seq(alias($._important_bang, "!"), field("name", $.identifier)),
      _component: ($) => choice($.at_keyword, $._non_at_component),
      _non_at_component: ($) =>
        choice($.identifier, $._non_ident_atom, $.function, $.simple_block),
      _non_ident_atom: ($) => choice($._non_range_atom, $.string, ","),
      _non_range_atom: ($) =>
        choice(
          $.dimension,
          $.hash,
          $.url,
          $.number,
          $.percentage,
          $._html_comment_marker,
          $.delimiter,
          ":",
        ),
      _component_with_issue: ($) =>
        choice($._atom_with_issue, escapedAtKeyword($), issue($, "encoding")),
      _atom_with_issue: ($) =>
        choice(
          escapedIdentifier($),
          escapedDimension($),
          escapedHash($),
          issue($, "invalidEscape"),
        ),
      _inner_component: ($) => choice($._component, $._curly_block, ";"),
      simple_block: ($) => choice(roundBlock($), squareBlock($)),
      curly: ($) => seq($._open_curly, choice("}", issue($, "brace"))),
      _curly_block: ($) => alias($.curly, $.simple_block),
      function: ($) =>
        seq($._open_function, choice(")", issue($, "functionEnd"))),
      _open_round: ($) => openBlock($, "(", $._inner_component, ")"),
      _open_square: ($) => openBlock($, "[", $._inner_component, "]"),
      _open_curly: ($) => openBlock($, "{", $._inner_component, "}"),
      _open_function: ($) =>
        openBlock($, $._function_start, $._inner_component, ")"),
      _function_start: ($) =>
        choice(
          field("name", $.function_token),
          seq(
            field("name", alias($.var_reference_open, $.function_token)),
            field("reference", identifierToken($)),
          ),
        ),
      _unicode_component: ($) =>
        choice(
          $.at_keyword,
          $.identifier,
          $._non_ident_atom,
          $.unicode_range,
          alias($._value_semicolon, ";"),
          alias($.unicode_function, $.function),
          alias($.unicode_block, $.simple_block),
        ),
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
      unicode_block: ($) =>
        choice(
          seq($._open_unicode_round, choice(")", unclosed($, "parenthesis"))),
          seq($._open_unicode_square, choice("]", unclosed($, "bracket"))),
          seq(
            $._open_unicode_curly,
            choice(alias($._value_right_brace, "}"), unclosed($, "brace")),
          ),
        ),
      unicode_function: ($) =>
        seq($._open_unicode_function, choice(")", unclosed($, "functionEnd"))),
      _open_unicode_round: ($) => openBlock($, "(", $._unicode_component, ")"),
      _open_unicode_square: ($) => openBlock($, "[", $._unicode_component, "]"),
      _open_unicode_curly: ($) => openBlock($, "{", $._unicode_component, "}"),
      _open_unicode_function: ($) =>
        openBlock($, $._function_start, $._unicode_component, ")"),
      string: ($) =>
        choice(
          closeString($, $._open_single_string, alias($._single_close, "'")),
          closeString($, $._open_double_string, alias($._double_close, '"')),
        ),
      _open_single_string: ($) => openString($, "'", $._single_text),
      _open_double_string: ($) => openString($, '"', $._double_text),
      url: ($) => seq($._open_url, choice(")", unclosed($, "urlEnd"))),
      _open_url: ($) =>
        seq(
          $.url_start,
          optional($._space),
          optional(
            choice(
              seq(
                list(
                  choice($.url_content, ...escapes($)),
                  choice(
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
      _value_semicolon: () => /;/,
      _value_right_brace: () => /[}]/,
      _name_spelling: ($) =>
        seq(choice(nameParts($), $._name_with_issue), $._last_name_part),
      _last_name_part: ($) => lastNamePart($),
      _name_with_issue: ($) =>
        seq(repeat1(seq(nameParts($), issue($, "nameEncoding"))), nameParts($)),
      name_spelling: ($) => $._name_spelling,
      hex_escape: ($) => {
        const digits = field(
          "digits",
          alias($._hex_escape_digits, $.hex_digits),
        );
        return choice(
          seq(alias($._hex_escape_start, "\\"), digits),
          seq(
            alias($._terminated_hex_escape_start, "\\"),
            digits,
            field("terminator", $.escape_whitespace),
          ),
        );
      },
      escape_with_error: ($) =>
        seq(alias($._bad_escape, "\\"), issue($, "escapedEncoding")),
      _number_spelling: ($) => numberSpelling($),
      _number_start: ($) => {
        const fraction = seq(
          optional(alias($._before_fraction, $.number_digits)),
          $.decimal_point,
        );
        const exponent = seq(
          alias($._before_exponent, $.number_digits),
          $.exponent_marker,
          optional(alias($._sign, $.exponent_sign)),
        );
        return choice(seq(fraction, optional(exponent)), exponent);
      },
      _sign: () => token.immediate(choice("+", "-")),
      decimal_point: () => token.immediate("."),
      percentage: ($) =>
        seq(
          $._percentage_number,
          field("value", alias($._number_spelling, $.number)),
          "%",
        ),
      _function_spelling: ($) =>
        seq(field("name", alias($.name_spelling, $.identifier)), "("),
      function_token: ($) => choice($._ordinary_open, $._quoted_url_open),
      ...spellingRules(spellings),
      ...diagnosticRules(name),
    },
  });
}
