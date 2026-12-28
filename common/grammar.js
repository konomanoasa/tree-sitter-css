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
const ruleContexts = ["stylesheet", "group", "scope", "style", "function"];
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
    referenceBoundary: ["_argument_boundary", "missing_variable_reference"],
    referenceEnd: ["_end", "missing_variable_reference"],
    referenceEndSegment: ["_segment_end", "missing_variable_reference"],
    badReference: ["invalid_reference", "invalid_variable_reference"],
    missingValue: ["_before_value_end", "missing_value_component"],
    valueEnd: ["_end", "missing_value_component"],
    syntaxText: ["_invalid_syntax_text", "invalid_value_component"],
    syntaxGap: ["_syntax_gap", "missing_value_component"],
    listItem: ["_invalid_list_item", "invalid_value_component"],
    listComma: ["_before_comma", "missing_value_component"],
    termGap: ["_term_gap", "missing_value_component"],
    invalidTerm: ["_invalid_term", "invalid_value_component"],
    invalidFunctionTerm: ["_invalid_function_term", "invalid_value_component"],
    extraValue: ["extra_value", "invalid_value_component"],
    operandBoundary: ["_argument_boundary", "missing_operand"],
    operandEnd: ["_end", "missing_operand"],
    operandBeforeOperator: ["_before_math_operator", "missing_operand"],
    operandBeforeSign: ["_before_math_sign", "missing_operand"],
    badOperand: ["invalid_operand", "invalid_value_component"],
    extraOperand: ["extra_operand", "invalid_value_component"],
    extraArgument: ["extra_argument", "invalid_value_component"],
    badArgumentValue: ["invalid_reference", "invalid_value_component"],
    missingArgumentValue: ["_argument_boundary", "missing_value_component"],
    valueEndSegment: ["_segment_end", "missing_value_component"],
    argumentClose: ["_at_parenthesis", "missing_value_component"],
    operatorLeft: ["_no_left_space", "missing_operator_whitespace"],
    operatorRight: ["_no_right_space", "missing_operator_whitespace"],
    operatorEnd: ["_end", "missing_operator_whitespace"],
    disallowedRule: ["_disallowed_rule", "disallowed_rule"],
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
    badTransitionType: ["invalid_transition_type", "invalid_pseudo_argument"],
    badScrollDirection: ["_bad_scroll_direction", "invalid_pseudo_argument"],
    transitionGap: ["_transition_gap", "invalid_pseudo_argument"],
    compoundComma: ["_compound_comma_tail", "invalid_pseudo_argument"],
    badLevel: ["invalid_heading_level", "invalid_pseudo_argument"],
    badSelector: ["bad_selector_tokens", "invalid_selector_token"],
    selectorHtmlMarker: ["_html_comment_marker", "invalid_selector_token"],
    selectorSemicolon: ["_semicolon", "invalid_selector_token"],
    selectorBraceBlock: ["_curly_block", "invalid_selector_token"],
    misplacedType: ["_misplaced_type", "invalid_selector_token"],
    misplacedSubclass: ["_post_pseudo_subclass", "invalid_selector_token"],
    argumentSelectorBoundary: ["_argument_boundary", "missing_selector"],
    emptySelectorArgument: ["_at_parenthesis", "missing_selector"],
    pseudoInReal: ["_disallowed_pseudo", "disallowed_pseudo_element"],
    badQuery: ["bad_query_component", "invalid_prelude_component"],
    badExtension: ["_bad_extension", "invalid_prelude_component"],
    extraComparison: ["_extra_comparison", "invalid_prelude_component"],
    badTest: ["_extension_contents", "invalid_value_component"],
    argumentTail: ["_compound_comma_tail", "invalid_value_component"],
    argumentRest: ["_function_contents", "invalid_value_component"],
    testTail: ["_test_tail", "invalid_value_component"],
    extraCondition: ["extra_condition", "invalid_prelude_component"],
    conditionOperator: ["_before_logic", "missing_condition"],
    conditionBoundary: ["_condition_limit", "missing_condition"],
    branchStart: ["_before_colon", "missing_condition"],
    branchGap: ["_before_semicolon", "missing_condition"],
    branchClose: ["_at_parenthesis", "missing_condition"],
    branchColon: ["_before_branch_value", "missing_colon"],
    branchTest: ["bad_query_component", "invalid_value_component"],
    branchBang: ["_branch_bang", "invalid_value_component"],
    mediaComponent: ["_invalid_media_part", "invalid_value_component"],
    conditionEnd: ["_end", "missing_condition"],
    badAnd: ["unexpected_and", "unexpected_logical_operator"],
    badOr: ["unexpected_or", "unexpected_logical_operator"],
    rangeOperand: ["_at_parenthesis", "missing_operand"],
    leadingCombinator: ["_unexpected_combinator", "unexpected_combinator"],
    idHash: ["unrestricted_hash", "invalid_id_hash"],
    listStart: ["_before_comma", "missing_selector"],
    selectorEnd: ["_end", "missing_selector"],
    nameBoundary: ["_name_boundary", "missing_identifier"],
    typeName: ["_type_name_boundary", "missing_identifier"],
    localNameEnd: ["_layout_end", "missing_identifier"],
    nameEnd: ["_end", "missing_identifier"],
    undecodableOperand: ["_undecodable_operand", "invalid_encoding"],
  },
  css: {
    ...Object.fromEntries(
      ruleContexts.map((context) => [
        `${context}Else`,
        [`_misplaced_${context}_else`, "disallowed_rule"],
      ]),
    ),
    initialBadSelector: [
      "initial_bad_selector_tokens",
      "invalid_selector_token",
    ],
    customRule: ["custom_property_prefix", "custom_property_rule_prefix"],
    disallowedDeclaration: [
      "_disallowed_declaration",
      "disallowed_declaration",
    ],
    ruleSemicolon: ["_before_semicolon", "missing_rule_block"],
    ruleClose: ["_before_right_brace", "missing_rule_block"],
    ruleEnd: ["_end", "missing_rule_block"],
    unexpectedBlock: ["_unexpected_block", "unexpected_rule_block"],
    missingPrelude: ["_prelude_limit", "missing_rule_prelude"],
    missingPreludeEnd: ["_end", "missing_rule_prelude"],
    queryBoundary: ["_query_limit", "missing_prelude_component"],
    preludeEnd: ["_end", "missing_prelude_component"],
    queryComma: ["_before_comma", "missing_prelude_component"],
    badFeature: ["_feature_contents", "invalid_value_component"],
    badTestStart: ["_nested_test_argument", "invalid_value_component"],
    badQueryComma: ["_query_comma", "invalid_prelude_component"],
    preludeBoundary: ["_prelude_boundary", "missing_prelude_component"],
    preludeClose: ["_before_right_brace", "missing_prelude_component"],
    badPrelude: ["_invalid_prelude_component", "invalid_prelude_component"],
    badScopeBound: ["_extra_scope_bound", "invalid_prelude_component"],
    emptyLayer: ["_empty_layer_statement", "missing_rule_prelude"],
    layerStart: ["_before_layer_dot", "missing_prelude_component"],
    layerLimit: ["_layer_limit", "missing_prelude_component"],
    reservedLayer: ["_reserved_layer_part", "invalid_prelude_component"],
    layerSpace: ["_unexpected_space", "unexpected_layer_whitespace"],
    noFrames: ["_before_rule_body", "missing_keyframe_selector"],
    frameComma: ["_before_comma", "missing_keyframe_selector"],
    missingFrame: ["_query_limit", "missing_keyframe_selector"],
    frameEnd: ["_end", "missing_keyframe_selector"],
    badFrame: ["_invalid_frame", "invalid_keyframe_selector"],
    invalidFrameRule: ["_descriptor_at_rule", "disallowed_rule"],
    pageGap: ["_page_gap", "invalid_prelude_component"],
    pageSpace: ["_unexpected_space", "invalid_prelude_component"],
    badPage: ["_bad_page_class", "invalid_prelude_component"],
    keyframeDeclaration: ["_keyframe_problem", "disallowed_declaration"],
    positionDeclaration: ["_position_problem", "disallowed_declaration"],
    localRule: ["_local_rule", "disallowed_rule"],
    descriptorRule: ["_descriptor_rule", "disallowed_rule"],
    badParameter: ["_invalid_parameter", "invalid_value_component"],
    parameterColon: ["_before_colon", "missing_value_component"],
    lateImport: ["_late_import", "disallowed_rule"],
    lateNamespace: ["_late_namespace", "disallowed_rule"],
    nestedOrder: ["_nested_order", "disallowed_rule"],
    extraSource: ["_extra_source", "invalid_prelude_component"],
    missingUri: ["_prelude_limit", "missing_prelude_component"],
    badSource: ["_invalid_source", "invalid_prelude_component"],
    sourceIdentifier: ["_source_identifier", "invalid_prelude_component"],
    lateLayer: ["_import_layer", "invalid_prelude_component"],
    lateSupports: ["_import_supports", "invalid_prelude_component"],
    badSourceArgument: ["_invalid_source_argument", "invalid_value_component"],
    badSourceModifier: ["_invalid_source_modifier", "invalid_value_component"],
    badLayer: ["_invalid_layer_part", "invalid_prelude_component"],
    extraLayerPart: ["_extra_layer_part", "invalid_prelude_component"],
    extraLayers: ["_layer_tail", "invalid_prelude_component"],
    extraTopLayers: ["_top_layer_tail", "invalid_prelude_component"],
    badTopBrace: ["_top_brace", "invalid_prelude_component"],
    unexpectedPrelude: ["_unexpected_prelude", "unexpected_rule_prelude"],
    unexpectedTopPrelude: [
      "_unexpected_top_prelude",
      "unexpected_rule_prelude",
    ],
    ruleSelector: ["_before_rule_body", "missing_selector"],
    selectorBoundary: ["_rule_selector_boundary", "missing_selector"],
    stylesheetBoundary: ["_stylesheet_selector_boundary", "missing_selector"],
    undecodableSelector: ["_undecodable_selector", "invalid_encoding"],
    blockEnd: ["_end", "missing_block_close"],
  },
  inline_css: {
    badDeclaration: ["bad_declaration", "invalid_declaration"],
    missingProperty: ["_missing_property_name", "missing_property_name"],
  },
};
const unfinishedIssues = {
  common: {
    termEnd: ["_term_eof", "missing_value_component"],
    priority: ["partial_priority", "incomplete_priority"],
    partialReference: ["partial_reference", "invalid_variable_reference"],
    partialTerm: ["partial_term", "invalid_value_component"],
    partialSyntaxType: ["partial_type", "invalid_value_component"],
    pseudoUrlName: ["_pseudo_url_name_boundary", "missing_identifier"],
    pseudoUrlToken: ["_partial_selector_url", "invalid_selector_token"],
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
  css: {
    partialAt: ["_partial_at", "invalid_selector_token"],
    partialCdo: ["_partial_cdo", "invalid_selector_token"],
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
const descriptorKinds = [
  "face",
  "profile",
  "palette",
  "counter",
  "page",
  "viewport",
];
const spellingForms = {
  common: {
    number: numberForm,
    identifier: identifierForm,
    identifier_eof: nameForm,
    custom_name: nameForm,
    unicode_range_name: nameForm,
    link_name: nameForm,
    none_keyword: nameForm,
    param_open: functionForm,
    typed_name: ($, start) => seq(start, $._begin_value, $._name_spelling),
    line_name: nameForm,
    wide_keyword: nameForm,
    calc_keyword: nameForm,
    rounding_strategy: nameForm,
    no_limit: nameForm,
    unary_math_open: functionForm,
    binary_math_open: functionForm,
    list_math_open: functionForm,
    log_open: functionForm,
    round_open: functionForm,
    clamp_open: functionForm,
    _ordinary_open: functionForm,
    variable_open: functionForm,
    env_open: functionForm,
    attr_open: functionForm,
    random_item_open: functionForm,
    random_open: functionForm,
    progress_open: functionForm,
    media_progress_open: functionForm,
    container_progress_open: functionForm,
    sibling_open: functionForm,
    step_by: nameForm,
    progress_of: nameForm,
    if_open: functionForm,
    branch_else: nameForm,
    cache_name: nameForm,
    per_element: nameForm,
    attribute_prefix: nameForm,
    attr_name: nameForm,
    syntax_keyword: nameForm,
    environment_name: nameForm,
    _signed_integer: numberForm,
    _signless_integer: numberForm,
    variable_name: nameForm,
    variable_name_eof: nameForm,
    url_start: urlForm,
    _quoted_url_open: urlForm,
    dimension: dimensionForm("name_spelling"),
    dimension_eof: dimensionForm("name_spelling"),
    hash: prefixedForm("#"),
    hash_eof: prefixedForm("#"),
    at_keyword: prefixedForm("@"),
    at_keyword_eof: prefixedForm("@"),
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
    highlight_open: functionForm,
    cue_open: functionForm,
    transition_open: functionForm,
    transition_type_open: functionForm,
    scroll_button_open: functionForm,
    scroll_direction: nameForm,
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
    media_open: functionForm,
    supports_open: functionForm,
    selector_open: functionForm,
    at_rule_open: functionForm,
    font_tech_open: functionForm,
    font_format_open: functionForm,
    font_tech: nameForm,
    font_format: nameForm,
    condition_name: nameForm,
    important_keyword: nameForm,
    extension_name: nameForm,
    style_name: nameForm,
    style_open: functionForm,
    logic_not: nameForm,
    logic_and: nameForm,
    logic_or: nameForm,
    only: nameForm,
    media_type: nameForm,
  },
  css: {
    ...Object.fromEntries(
      descriptorKinds.map((kind) => [
        `${kind}_descriptor`,
        ($, start) => seq(start, $[`_begin_${kind}`], $._name_spelling),
      ]),
    ),
    when_keyword: prefixedForm("@"),
    else_keyword: prefixedForm("@"),
    media_keyword: prefixedForm("@"),
    custom_media_keyword: prefixedForm("@"),
    container_keyword: prefixedForm("@"),
    supports_keyword: prefixedForm("@"),
    supports_condition_keyword: prefixedForm("@"),
    media_boolean: nameForm,
    container_name: nameForm,
    scroll_state_open: functionForm,
    anchored_open: functionForm,
    property_keyword: prefixedForm("@"),
    keyframes_keyword: prefixedForm("@"),
    font_face_keyword: prefixedForm("@"),
    viewport_keyword: prefixedForm("@"),
    features_keyword: prefixedForm("@"),
    palette_keyword: prefixedForm("@"),
    profile_keyword: prefixedForm("@"),
    counter_keyword: prefixedForm("@"),
    view_keyword: prefixedForm("@"),
    position_keyword: prefixedForm("@"),
    page_keyword: prefixedForm("@"),
    margin_keyword: prefixedForm("@"),
    single_index_keyword: prefixedForm("@"),
    styleset_keyword: prefixedForm("@"),
    variants_keyword: prefixedForm("@"),
    frame_word: nameForm,
    timeline_range: nameForm,
    device_cmyk: nameForm,
    page_pseudo: nameForm,
    navigation: nameForm,
    page_name: nameForm,
    navigation_name: nameForm,
    types_name: nameForm,
    view_type: nameForm,
    position_name: nameForm,
    blocked_name: nameForm,
    keyframes_name: nameForm,
    counter_name: nameForm,
    family_word: nameForm,
    page_nth_open: functionForm,
    dashed_name: nameForm,
    signature_open: functionForm,
    type_function_open: functionForm,
    returns: nameForm,
    syntax_name: nameForm,
    inherits_name: nameForm,
    boolean_value: nameForm,
    function_keyword: prefixedForm("@"),
    layer_keyword: prefixedForm("@"),
    import_keyword: prefixedForm("@"),
    namespace_keyword: prefixedForm("@"),
    charset_keyword: prefixedForm("@"),
    layer_word: nameForm,
    layer_open: functionForm,
    src_open: functionForm,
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

function propertyDeclaration($) {
  return choice(
    anyDeclaration($),
    alias($.link_declaration, $.declaration),
    alias($.typed_declaration, $.declaration),
  );
}

function mixedBlock($, item, atRule, declaration) {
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

function statementEnd($, stylesheet) {
  return choice(";", $._end, ...(stylesheet ? [] : [$._before_right_brace]));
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
  const end = statementEnd($, stylesheet);
  const missingBody = choice(
    seq(issue($, "ruleSemicolon"), ";"),
    issue($, "ruleEnd"),
    ...(stylesheet ? [] : [issue($, "ruleClose")]),
  );
  const rule = (name, body, end, head = field("prelude", prelude)) =>
    seq(field("name", name), optional(head), choice(field("body", body), end));
  const functionBody = alias($.function_block, $.block);
  const conditionBody = field(
    "body",
    context === "function" ? functionBody : groupBody,
  );
  const conditionHead = stylesheet ? $._top_condition_head : $._condition_head;
  const definitionHead = stylesheet
    ? $._top_definition_head
    : $._definition_head;
  const elseHead = stylesheet ? $._top_else_head : $._else_head;
  const conditional = choice(
    seq(conditionHead, conditionBody),
    ...(stylesheet ? [] : [seq(definitionHead, field("body", $.block))]),
  );
  const otherwise = seq(elseHead, conditionBody);
  const missingConditionBody = seq(
    choice(conditionHead, definitionHead),
    missingBody,
  );
  const missingElseBody = seq(elseHead, missingBody);
  const other = choice(
    rule($.at_keyword, alias($.generic_block, $.block), end),
    seq(field("name", escapedAtKeyword($)), $._end),
    statementRule($, stylesheet, "custom_media"),
    ...(!stylesheet ? [layerStatement($, false)] : []),
    seq(
      typedHead($, stylesheet, $.layer_keyword, "layer", false),
      field("body", groupBody),
    ),
    stylesheet ? $._top_special : $._special,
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
  return {
    charset: rule(
      alias($.charset_keyword, $.at_keyword),
      alias($.generic_block, $.block),
      end,
    ),
    conditional,
    otherwise,
    other,
    missingConditionBody,
    missingElseBody,
  };
}

function atRuleList(context) {
  const conditional = `${context}_condition`;
  const otherwise = `${context}_else`;
  const other = `${context}_other`;
  const missingElse = ($) =>
    alias(
      context === "stylesheet" ? $.top_unclosed_else : $.unclosed_else,
      $.at_rule,
    );
  return {
    [`_${context}_at_rules`]: ($) =>
      choice(
        prec.right(
          seq(
            alias($[conditional], $.at_rule),
            repeat(alias($[otherwise], $.at_rule)),
            optional(missingElse($)),
          ),
        ),
        alias(
          context === "stylesheet"
            ? $.top_unclosed_condition
            : $.unclosed_condition,
          $.at_rule,
        ),
        issue($, `${context}Else`),
        issue($, "localRule"),
        ...(context === "stylesheet"
          ? [
              prec.right(
                1,
                seq(
                  alias($.stylesheet_definition, $.at_rule),
                  choice(
                    seq(
                      repeat1(alias($[otherwise], $.at_rule)),
                      optional(missingElse($)),
                    ),
                    missingElse($),
                  ),
                ),
              ),
            ]
          : [issue($, "nestedOrder")]),
        ...(context === "function" ? [] : [alias($[other], $.at_rule)]),
      ),
    [conditional]: ($) => atRuleForms($, context).conditional,
    [otherwise]: ($) => atRuleForms($, context).otherwise,
    [`_misplaced_${context}_else`]: ($) =>
      choice(alias($[otherwise], $.at_rule), missingElse($)),
    [other]: ($) => atRuleForms($, context).other,
  };
}

const identifierAlias = ($, node) => alias(node, $.identifier);

function typedHead($, stylesheet, name, kind, required = true) {
  const prelude = field(
    "prelude",
    alias($[`${stylesheet ? "top_" : ""}${kind}_prelude`], $.at_rule_prelude),
  );
  return seq(
    field("name", alias(name, $.at_keyword)),
    required
      ? choice(
          prelude,
          issue($, "missingPrelude"),
          issue($, "missingPreludeEnd"),
        )
      : optional(prelude),
  );
}

function layerStatement($, stylesheet) {
  return seq(
    field("name", alias($.layer_keyword, $.at_keyword)),
    choice(
      field(
        "prelude",
        alias(
          stylesheet ? $.top_layers_prelude : $.layers_prelude,
          $.at_rule_prelude,
        ),
      ),
      issue($, "emptyLayer"),
      issue($, "missingPreludeEnd"),
    ),
    statementEnd($, stylesheet),
  );
}

function conditionHead($, stylesheet) {
  return choice(
    typedHead($, stylesheet, $.when_keyword, "when"),
    typedHead($, stylesheet, $.media_keyword, "media", false),
    typedHead($, stylesheet, $.container_keyword, "container"),
    typedHead($, stylesheet, $.supports_keyword, "supports"),
  );
}

function definitionHead($, stylesheet) {
  return typedHead($, stylesheet, $.supports_condition_keyword, "definition");
}

function elseHead($, stylesheet) {
  return typedHead($, stylesheet, $.else_keyword, "when", false);
}

const logicalOperator = ($, node) =>
  field("operator", identifierAlias($, node));

function requiredCondition($, node) {
  return choice(
    node,
    issue($, "conditionBoundary"),
    issue($, "conditionEnd"),
    issue($, "conditionOperator"),
    issue($, "badQuery"),
  );
}

function logicalCondition($, atom, { allowOr = true, branch = false } = {}) {
  const required = requiredCondition($, field("operand", atom));
  const next = branch ? choice(required, issue($, "branchStart")) : required;
  const and = logicalOperator($, $.logic_and);
  const or = logicalOperator($, $.logic_or);
  const mixed = choice(issue($, "badAnd"), issue($, "badOr"));
  const sequence = (first, other) =>
    seq(first, next, repeat(seq(choice(first, other), next)));
  return choice(
    seq(logicalOperator($, $.logic_not), next, repeat(seq(mixed, next))),
    seq(
      field("operand", atom),
      optional(
        choice(
          sequence(and, issue($, "badOr")),
          allowOr
            ? sequence(or, issue($, "badAnd"))
            : sequence(issue($, "badOr"), and),
        ),
      ),
    ),
  );
}

function mediaQuery($, problem, missing) {
  const type = field("type", identifierAlias($, $.media_type));
  const only = field("modifier", identifierAlias($, $.only));
  const modifier = choice(
    only,
    field("modifier", identifierAlias($, $.logic_not)),
  );
  const condition = field(
    "condition",
    alias($.media_without_or, $.media_condition),
  );
  return choice(
    seq(
      optional(modifier),
      type,
      optional(
        seq(
          choice(logicalOperator($, $.logic_and), issue($, "badOr")),
          requiredCondition($, condition),
        ),
      ),
    ),
    seq(only, choice(missing, problem, issue($, "extraCondition"))),
    field("condition", $.media_condition),
  );
}

function queryList($, query) {
  const item = choice(query, issue($, "queryComma"));
  return seq(
    item,
    repeat(
      seq(
        ",",
        choice(query, issue($, "queryBoundary"), issue($, "preludeEnd")),
      ),
    ),
  );
}

function rangeTest($, start, middle, value) {
  const missing = choice(issue($, "rangeOperand"), issue($, "operandEnd"));
  const directed = (op) =>
    seq(
      op,
      choice(missing, seq(middle, optional(seq(op, choice(value, missing))))),
    );
  return seq(
    start,
    choice(
      directed(field("operator", choice("<", "<="))),
      directed(field("operator", choice(">", ">="))),
      seq(field("operator", "="), choice(middle, missing)),
    ),
  );
}

function featureTest($, media = false) {
  const name = field("name", $.identifier);
  const numeric = choice(
    $.number,
    $.dimension,
    $.ratio,
    alias($.math_function, $.function),
  );
  const value = field("value", choice(numeric, $.identifier));
  const missing = choice(issue($, "rangeOperand"), issue($, "operandEnd"));
  const testedName = media ? choice(name, issue($, "badExtension")) : name;
  return choice(
    name,
    ...(media ? [field("name", identifierAlias($, $.extension_name))] : []),
    seq(
      testedName,
      choice(":", field("operator", choice("<", "<=", ">", ">=", "="))),
      choice(value, missing),
    ),
    rangeTest($, field("value", numeric), testedName, value),
  );
}

function conditionFunction($, open, body, fallback = "badTest") {
  return seq(
    field("name", alias(open, $.function_token)),
    choice(
      body,
      issue($, fallback),
      issue($, "argumentClose"),
      issue($, "valueEnd"),
    ),
    $._function_close,
  );
}

function supportsArgument($, declaration) {
  return conditionFunction(
    $,
    $.supports_open,
    choice(
      seq(
        field("argument", $.supports_condition),
        optional(issue($, "argumentRest")),
      ),
      field("argument", alias(declaration, $.declaration)),
    ),
  );
}

function queryWithRecovery($, valid) {
  return seq(choice(valid, $._query_problem), optional($._query_tail));
}

function singleCondition($, condition) {
  const item = queryWithRecovery($, condition);
  const tail = seq(issue($, "badQueryComma"), optional(item));
  return choice(seq(item, repeat(tail)), repeat1(tail));
}

const testedSelector = ($) =>
  field("argument", alias($.has_complex, $.complex_selector));

function supportsFunction($, open, argument) {
  return prec(
    1,
    conditionFunction(
      $,
      open,
      seq(field("argument", argument), optional(issue($, "testTail"))),
    ),
  );
}

function extensionContents($, tail, math = false) {
  return prec(
    -1,
    seq(
      choice(
        $.identifier,
        $._non_ident_atom,
        $.at_keyword,
        alias($.square, $.simple_block),
        $._curly_block,
        ";",
        componentWithIssue($, ")"),
        ...(math ? [alias($.math_function, $.function)] : []),
      ),
      optional(tail),
    ),
  );
}

function ifBranches($) {
  const branch = choice(field("branch", $.if_branch), issue($, "branchGap"));
  return seq(
    field("name", alias($.if_open, $.function_token)),
    choice(
      seq(branch, repeat(seq(";", branch)), optional(";")),
      issue($, "branchClose"),
      issue($, "conditionEnd"),
    ),
  );
}

const conditionRules = {
  if_branch: ($) =>
    seq(
      choice(
        field("condition", $.if_condition),
        field("keyword", identifierAlias($, $.branch_else)),
        issue($, "branchStart"),
        issue($, "branchTest"),
      ),
      choice(":", issue($, "branchColon"), issue($, "colonEnd")),
      optional(field("value", alias($.branch_value, $.declaration_value))),
    ),
  branch_value: ($) => repeat1(choice($._test_part, issue($, "branchBang"))),
  _branch_bang: () => "!",
  if_condition: ($) => logicalCondition($, $._if_atom, { branch: true }),
  _if_atom: ($) =>
    choice(
      alias($.if_group, $.simple_block),
      alias($.if_media, $.function),
      alias($.if_supports, $.function),
      alias($.style_test, $.function),
      $.general_enclosed,
    ),
  if_group: ($) => seq("(", $.if_condition, $._round_close),
  if_media: ($) =>
    conditionFunction(
      $,
      $.media_open,
      seq(
        field("argument", alias($.media_argument, $.media_query)),
        optional(issue($, "argumentTail")),
      ),
      "argumentTail",
    ),
  if_supports: ($) => supportsArgument($, $.if_declaration),
  if_declaration: ($) =>
    prec.dynamic(
      1,
      seq(
        field("name", $.identifier),
        ":",
        choice(
          field("value", alias($._test_value, $.declaration_value)),
          issue($, "argumentClose"),
          issue($, "valueEnd"),
        ),
      ),
    ),
  _invalid_media_part: ($) => choice($._curly_block, ";"),
  _media_problem: ($) =>
    choice(
      issue($, "badQuery"),
      componentWithIssue($, ")"),
      issue($, "mediaComponent"),
    ),
  media_argument: ($) =>
    seq(
      choice(
        mediaQuery(
          $,
          $._media_problem,
          choice(issue($, "missingArgumentValue"), unclosed($, "valueEnd")),
        ),
        $._media_problem,
      ),
      repeat(choice($._media_problem, issue($, "extraCondition"))),
    ),
  _prelude_boundary: ($) => choice($._before_rule_body, $._before_semicolon),
  _prelude_limit: ($) => choice($._prelude_boundary, $._before_right_brace),
  _query_limit: ($) => choice($._prelude_limit, $._before_comma),
  _condition_limit: ($) => choice($._query_limit, $._at_parenthesis),
  unexpected_and: ($) => logicalOperator($, $.logic_and),
  unexpected_or: ($) => logicalOperator($, $.logic_or),
  supports_condition: ($) => logicalCondition($, $._supports_atom),
  _supports_atom: ($) =>
    choice(
      alias($.supports_group, $.simple_block),
      alias($.selector_test, $.function),
      alias($.font_test, $.function),
      alias($.at_rule_test, $.function),
      $.general_enclosed,
    ),
  supports_group: ($) =>
    seq(
      "(",
      choice(
        $.supports_condition,
        alias($.test_declaration, $.declaration),
        field("reference", identifierAlias($, $.condition_name)),
      ),
      $._round_close,
    ),
  test_declaration: ($) =>
    prec.dynamic(
      1,
      seq(
        field("name", $.identifier),
        ":",
        optional(field("value", alias($._test_value, $.declaration_value))),
        optional(field("priority", alias($.test_important, $.important))),
      ),
    ),
  test_important: ($) =>
    seq("!", field("name", identifierAlias($, $.important_keyword))),
  selector_test: ($) =>
    seq(
      field("name", alias($.selector_open, $.function_token)),
      $._tested_selector,
      $._function_close,
    ),
  _tested_selector: ($) => {
    const extra = issue($, "argumentTail");
    return choice(
      seq(
        choice(testedSelector($), $._tested_selector_with_issue),
        optional($._space),
        optional(extra),
      ),
      extra,
      issue($, "emptySelectorArgument"),
      issue($, "selectorEnd"),
    );
  },
  _tested_selector_with_issue: ($) =>
    selectorWithIssue($, testedSelector($), argumentSelectors),
  _test_tail: ($) => {
    const next = seq(
      choice(
        ";",
        alias(choice("<", ">", "<=", ">=", "=", "/", "!"), $.delimiter),
      ),
      optional($._test_value),
    );
    return prec.right(
      -1,
      seq(
        optional(":"),
        choice(seq($._test_value, repeat(next)), repeat1(next)),
      ),
    );
  },
  // Reducing the first comparison too early prevents subtree reuse after edits.
  _feature_tail: ($) => {
    const comparator = alias(choice("<", ">", "<=", ">=", "="), $.delimiter);
    const rest = repeat($._feature_part);
    return choice(
      prec.right(
        -1,
        choice(
          seq(comparator, $.identifier, comparator, rest),
          seq(optional(choice(":", comparator)), repeat1($._feature_part)),
        ),
      ),
      seq(alias("/", $.delimiter), $.number, rest),
    );
  },
  _feature_part: ($) =>
    prec.right(
      -1,
      choice(
        $._extension_part,
        alias($.math_function, $.function),
        seq($.number, alias("/", $.delimiter), optional($.number)),
      ),
    ),
  _extension_part: ($) =>
    prec(
      -2,
      choice(
        $._inner_component,
        componentWithIssue($, ")"),
        alias(choice("<", ">", "<=", ">=", "=", "/", "!"), $.delimiter),
      ),
    ),
  font_test: ($) =>
    choice(
      supportsFunction($, $.font_tech_open, identifierAlias($, $.font_tech)),
      supportsFunction(
        $,
        $.font_format_open,
        choice(identifierAlias($, $.font_format), $.string),
      ),
    ),
  at_rule_test: ($) => supportsFunction($, $.at_rule_open, $.at_keyword),
  style_test: ($) => conditionFunction($, $.style_open, $.style_query),
  style_query: ($) =>
    choice(
      $.style_feature,
      logicalCondition(
        $,
        choice(alias($.style_group, $.simple_block), $.general_enclosed),
      ),
    ),
  style_group: ($) => seq("(", $.style_query, $._round_close),
  _extra_comparison: () =>
    prec(-1, field("operator", choice("<", "<=", ">", ">=", "="))),
  style_feature: ($) => {
    const value = field("value", alias($._test_value, $.declaration_value));
    return prec.dynamic(
      1,
      seq(
        choice(
          seq(
            field("name", identifierAlias($, $.style_name)),
            optional(seq(":", optional(value))),
          ),
          rangeTest(
            $,
            field("value", alias($.style_start, $.declaration_value)),
            value,
            value,
          ),
        ),
        repeat(seq(issue($, "extraComparison"), optional(value))),
      ),
    );
  },
  _test_value: ($) => repeat1($._test_part),
  style_start: ($) =>
    seq(
      choice(
        $.unicode_range,
        $.identifier,
        $._non_ident_atom,
        $.at_keyword,
        $.function,
        alias($.square, $.simple_block),
        $._curly_block,
        componentWithIssue($, ")"),
        alias($.extension_block, $.simple_block),
      ),
      optional($._test_value),
    ),
  _test_part: ($) =>
    prec(
      -2,
      choice(
        $.unicode_range,
        $._component,
        $._curly_block,
        componentWithIssue($, ")"),
      ),
    ),
  extra_condition: ($) => choice($.function, alias($.round, $.simple_block)),
  bad_query_component: ($) =>
    choice(
      $.identifier,
      $.at_keyword,
      $._non_range_atom,
      $.string,
      alias($.square, $.simple_block),
    ),
  media_condition: ($) => logicalCondition($, $._media_atom),
  media_without_or: ($) =>
    logicalCondition($, $._media_atom, { allowOr: false }),
  _media_atom: ($) =>
    choice(
      $.media_feature,
      alias($.media_group, $.simple_block),
      alias($.feature_extension, $.general_enclosed),
    ),
  media_group: ($) => seq("(", $.media_condition, $._round_close),
  media_feature: ($) =>
    prec.dynamic(1, seq("(", $._media_test, $._round_close)),
  _bad_extension: ($) => field("name", identifierAlias($, $.extension_name)),
  _media_test: ($) => featureTest($, true),
  ratio: ($) =>
    seq(field("numerator", $.number), "/", field("denominator", $.number)),
  general_enclosed: ($) =>
    choice($.function, alias($.extension_block, $.simple_block)),
  extension_block: ($) =>
    prec.dynamic(-1, seq("(", optional($._extension_contents), $._round_close)),
  feature_extension: ($) =>
    choice($.function, alias($.feature_extension_block, $.simple_block)),
  feature_extension_block: ($) =>
    prec.dynamic(-1, seq("(", optional($._feature_contents), $._round_close)),
  _extension_contents: ($) => extensionContents($, $._test_tail),
  _feature_contents: ($) => extensionContents($, $._feature_tail, true),
};

function containerTest(name, feature) {
  const query = `${name}_query`;
  const atom = `${name}_feature`;
  const group = `${name}_group`;
  return {
    [`${name}_test`]: ($) =>
      conditionFunction($, $[`${name}_open`], $[query], "badFeature"),
    [query]: ($) =>
      choice(
        $[atom],
        logicalCondition(
          $,
          choice(
            alias($[group], $.simple_block),
            alias($.feature_extension, $.general_enclosed),
          ),
        ),
      ),
    [group]: ($) => seq("(", $[query], $._round_close),
    [atom]: ($) => prec.dynamic(1, feature($)),
  };
}

const conditionalAtRules = {
  _query_problem: ($) =>
    choice(issue($, "badQuery"), componentWithIssue($, "}")),
  _query_tail: ($) =>
    repeat1(choice($._query_problem, issue($, "extraCondition"))),
  media_query: ($) =>
    queryWithRecovery(
      $,
      mediaQuery(
        $,
        $._query_problem,
        choice(issue($, "queryBoundary"), issue($, "preludeEnd")),
      ),
    ),
  _query_comma: () => ",",
  _top_condition_head: ($) => conditionHead($, true),
  _condition_head: ($) => conditionHead($, false),
  _top_definition_head: ($) => definitionHead($, true),
  _definition_head: ($) => definitionHead($, false),
  _top_else_head: ($) => elseHead($, true),
  _else_head: ($) => elseHead($, false),
  top_unclosed_else: ($) => atRuleForms($, "stylesheet").missingElseBody,
  unclosed_else: ($) => atRuleForms($, "group").missingElseBody,
  top_unclosed_condition: ($) =>
    atRuleForms($, "stylesheet").missingConditionBody,
  unclosed_condition: ($) => atRuleForms($, "group").missingConditionBody,
  _unexpected_block: ($) => field("body", alias($.generic_block, $.block)),
  top_when_prelude: ($) => topPrelude($, $._when_query),
  when_prelude: ($) => $._when_query,
  _when_query: ($) => singleCondition($, $.when_condition),
  when_condition: ($) => logicalCondition($, $._when_atom),
  _when_atom: ($) =>
    choice(
      alias($.when_group, $.simple_block),
      alias($.when_media, $.function),
      alias($.when_supports, $.function),
      $.general_enclosed,
    ),
  when_group: ($) => seq("(", $.when_condition, $._round_close),
  _nested_test_argument: ($) =>
    seq(
      choice(alias($.round, $.simple_block), $.function),
      optional($._test_tail),
    ),
  when_media: ($) =>
    conditionFunction(
      $,
      $.media_open,
      choice(
        field("argument", alias($.when_feature, $.media_feature)),
        issue($, "badTestStart"),
      ),
      "badFeature",
    ),
  when_feature: ($) => prec.dynamic(1, $._media_test),
  when_supports: ($) =>
    conditionFunction(
      $,
      $.supports_open,
      choice(
        field("argument", alias($.test_declaration, $.declaration)),
        issue($, "badTestStart"),
      ),
    ),
  top_definition_prelude: ($) => topPrelude($, $._definition_name),
  definition_prelude: ($) => $._definition_name,
  _definition_name: ($) => seq($._extension_name, optional($._query_tail)),
  _extension_name: ($) =>
    choice(
      field("name", identifierAlias($, $.extension_name)),
      issue($, "badPrelude"),
      componentWithIssue($, "}"),
    ),
  top_supports_prelude: ($) => topPrelude($, $._supports_query),
  supports_prelude: ($) => $._supports_query,
  _supports_query: ($) => singleCondition($, $.supports_condition),
  top_custom_media_prelude: ($) => topPrelude($, $._custom_media_definition),
  custom_media_prelude: ($) => $._custom_media_definition,
  _custom_media_definition: ($) =>
    seq(
      $._extension_name,
      optional(
        choice(
          field("value", identifierAlias($, $.media_boolean)),
          $.media_query_list,
        ),
      ),
    ),
  top_container_prelude: ($) => topPrelude($, $._container_conditions),
  container_prelude: ($) => $._container_conditions,
  _container_conditions: ($) => queryList($, $.container_condition),
  container_condition: ($) => {
    const query = field("query", $.container_query);
    const name = choice(
      field("name", identifierAlias($, $.container_name)),
      $._query_problem,
    );
    return choice(
      seq(name, optional(queryWithRecovery($, query))),
      seq(query, optional($._query_tail)),
    );
  },
  container_query: ($) => logicalCondition($, $._container_atom),
  _container_atom: ($) =>
    choice(
      $.size_feature,
      alias($.container_group, $.simple_block),
      alias($.style_test, $.function),
      alias($.scroll_state_test, $.function),
      alias($.anchored_test, $.function),
      alias($.feature_extension, $.general_enclosed),
    ),
  container_group: ($) => seq("(", $.container_query, $._round_close),
  size_feature: ($) =>
    prec.dynamic(1, seq("(", $._feature_test, $._round_close)),
  ...containerTest("scroll_state", ($) => $._feature_test),
  ...containerTest("anchored", ($) =>
    seq(
      field("name", $.identifier),
      optional(
        seq(
          ":",
          choice(
            field("value", alias($.anchor_option, $.declaration_value)),
            issue($, "rangeOperand"),
            issue($, "operandEnd"),
          ),
        ),
      ),
    ),
  ),
  anchor_option: ($) => repeat1($.identifier),
  top_media_prelude: ($) => topPrelude($, $.media_query_list),
  media_prelude: ($) => $.media_query_list,
  media_query_list: ($) => queryList($, $.media_query),
  _feature_test: featureTest,
};

function valueSequence($, inFunction, closing = ")") {
  const term = choice(
    seq(
      $._term_ok,
      choice(
        $._component,
        alias($.math_function, $.function),
        alias($.link_parameter, $.function),
        $._curly_block,
      ),
    ),
    alias($.value_function, $.function),
    alias($.line_names, $.simple_block),
    seq($._term_sum, $.calc_sum),
  );
  const component = choice(
    inFunction ? field("argument", term) : term,
    seq($._term_comma, ","),
    seq($._term_slash, field("operator", "/")),
    seq($._term_recovery, componentWithIssue($, closing)),
    issue($, "partialTerm"),
    issue($, inFunction ? "invalidFunctionTerm" : "invalidTerm"),
  );
  const absent = choice(issue($, "termGap"), issue($, "termEnd"));
  return inFunction
    ? seq(repeat(component), optional(absent))
    : choice(seq(repeat1(component), optional(absent)), absent);
}

function matchedDeclaration($, name) {
  return seq(
    optional($._declaration_start),
    field("name", identifierAlias($, name)),
    declarationSeparator($),
    field("value", alias($.typed_value, $.declaration_value)),
    $._term_end,
    optional(priorityOrIssue($)),
  );
}
const valueRules = {
  partial_term: ($) =>
    seq($._term_partial, choice($.identifier, $.number, $.dimension, $.hash)),
  line_names: ($) =>
    seq(
      $._term_lines,
      "[",
      repeat(
        choice(
          field("name", identifierAlias($, $.line_name)),
          issue($, "extraValue"),
          componentWithIssue($, "]"),
        ),
      ),
      $._square_close,
    ),
  typed_declaration: ($) => matchedDeclaration($, $.typed_name),
  value_function: ($) =>
    seq(
      $._term_call,
      field("name", $.function_token),
      valueSequence($, true),
      $._term_end,
      $._function_close,
    ),
  _invalid_function_term: ($) =>
    seq($._term_bad, choice($._inner_component, componentWithIssue($, ")"))),
};

function valueList($, item, closing) {
  const problem = componentWithIssue($, closing);
  const missing = choice(issue($, "missingValue"), issue($, "valueEnd"));
  const entry = choice(
    item,
    issue($, "listItem"),
    problem,
    issue($, "listComma"),
    missing,
  );
  const more = repeat(choice(issue($, "listItem"), problem));
  return choice(
    seq(
      identifierAlias($, $.wide_keyword),
      repeat(choice(issue($, "extraValue"), problem)),
    ),
    seq(entry, more, repeat(seq(",", entry, more))),
  );
}

const linkedRules = {
  link_declaration: ($) => typedDeclaration($, $.link_name, $.link_value),
  link_parameter: ($) =>
    seq(
      field("name", alias($.param_open, $.function_token)),
      choice(
        seq(
          field("reference", identifierAlias($, $.variable_name)),
          optional(issue($, "badArgumentValue")),
        ),
        issue($, "badReference"),
        issue($, "referenceBoundary"),
        issue($, "referenceEnd"),
      ),
      choice(
        seq(
          ",",
          optional(
            field("value", alias($._function_contents, $.declaration_value)),
          ),
        ),
        issue($, "argumentClose"),
        issue($, "valueEnd"),
      ),
      $._function_close,
    ),
  _invalid_list_item: ($) =>
    choice(
      $.identifier,
      $.at_keyword,
      $._non_range_atom,
      $.string,
      $.function,
      $.simple_block,
    ),
};

function descriptorBlock($, declaration, ...allowed) {
  return block(
    $,
    choice(seq(declaration, ";"), ...allowed),
    declaration,
    issue($, "descriptorRule"),
  );
}

function typedDeclaration($, name, value) {
  return seq(
    optional($._declaration_start),
    field("name", identifierAlias($, name)),
    declarationSeparator($),
    field("value", alias(value, $.declaration_value)),
    optional(priorityOrIssue($)),
  );
}

function singleValue($, item, closing = "}") {
  const problem = componentWithIssue($, closing);
  return choice(
    issue($, "missingValue"),
    issue($, "valueEnd"),
    seq(
      choice(item, issue($, "extraValue"), problem),
      repeat(choice(issue($, "extraValue"), problem)),
    ),
  );
}

function rulePrelude($, head) {
  return seq(
    choice(head, issue($, "extraSource"), componentWithIssue($, "}")),
    repeat(choice(issue($, "extraSource"), componentWithIssue($, "}"))),
  );
}

function quotedOperator($, marker, literal) {
  return seq(marker, choice(literal, ...escapes($)));
}

const syntaxStrings = {
  syntax_string: ($) => {
    const contents = field(
      "definition",
      alias($.quoted_definition, $.syntax_definition),
    );
    return choice(
      closeString($, seq("'", contents), alias($._syntax_single_close, "'")),
      closeString($, seq('"', contents), alias($._syntax_double_close, '"')),
    );
  },
  quoted_definition: ($) => {
    const bad = choice(issue($, "syntaxText"), issue($, "encoding"));
    const part = choice(
      alias($.quoted_component, $.syntax_component),
      issue($, "syntaxGap"),
      issue($, "valueEnd"),
      bad,
    );
    return choice(
      seq(quotedOperator($, $._syntax_star, "*"), repeat(bad)),
      seq(
        part,
        repeat(
          choice(
            bad,
            seq(
              field("operator", quotedOperator($, $._syntax_pipe, "|")),
              part,
            ),
          ),
        ),
      ),
    );
  },
  quoted_component: ($) => {
    const type = (start) =>
      seq(
        quotedOperator($, start, "<"),
        field("name", alias($.quoted_name, $.identifier)),
        choice(">", ...escapes($)),
      );
    return choice(
      type($._syntax_fixed),
      seq(
        choice(
          type($._syntax_type),
          seq(
            $._syntax_ident,
            field("keyword", alias($.quoted_name, $.identifier)),
          ),
        ),
        optional(
          choice(
            $._multiplier_boundary,
            field(
              "multiplier",
              quotedOperator($, $._syntax_multiplier, choice("+", "#")),
            ),
          ),
        ),
      ),
    );
  },
  quoted_name: ($) =>
    seq(
      repeat1(
        choice(
          alias($._syntax_word, $.identifier_content),
          seq($._syntax_word_escape, choice(...escapes($))),
        ),
      ),
      $._syntax_word_end,
    ),
  _invalid_syntax_text: ($) =>
    choice(
      seq($._syntax_bad, alias($._syntax_invalid_word, $.string_content)),
      seq($._syntax_bad_escape, choice(...escapes($))),
    ),
};

function specialRules($, stylesheet) {
  const missing = choice(
    seq(issue($, "ruleSemicolon"), ";"),
    issue($, "ruleEnd"),
    ...(stylesheet ? [] : [issue($, "ruleClose")]),
  );
  const named = (name, kind, body, required = true) =>
    seq(
      typedHead($, stylesheet, name, kind, required),
      choice(field("body", alias(body, $.block)), missing),
    );
  const plain = (name, body) =>
    seq(
      field("name", alias(name, $.at_keyword)),
      optional(
        issue($, stylesheet ? "unexpectedTopPrelude" : "unexpectedPrelude"),
      ),
      choice(field("body", alias(body, $.block)), missing),
    );
  return choice(
    named($.function_keyword, "function", $.function_block),
    named($.property_keyword, "dashed", $.registration_block),
    named($.keyframes_keyword, "keyframes", $.keyframes_block),
    named($.counter_keyword, "counter", $.counter_block),
    named($.profile_keyword, "profile", $.profile_block),
    named($.palette_keyword, "dashed", $.palette_block),
    named($.features_keyword, "families", $.features_block),
    named($.position_keyword, "dashed", $.position_block),
    named($.page_keyword, "page", $.page_block, false),
    plain($.font_face_keyword, $.face_block),
    plain($.viewport_keyword, $.viewport_block),
    plain($.view_keyword, $.view_block),
  );
}

function dedicatedPrelude(name, head) {
  return {
    [`top_${name}_prelude`]: ($) => topPrelude($, $[`_${name}_prelude`]),
    [`${name}_prelude`]: ($) => $[`_${name}_prelude`],
    [`_${name}_prelude`]: head,
  };
}

function namedBlock(name, declaration, ...allowed) {
  return {
    [`${name}_block`]: ($) => closeBlock($, $[`_open_${name}`]),
    [`_open_${name}`]: ($) =>
      descriptorBlock($, declaration($), ...allowed.map((item) => item($))),
  };
}

const dedicatedRules = {
  _local_rule: ($) =>
    choice(alias($.margin_rule, $.at_rule), alias($.feature_rule, $.at_rule)),
  _top_special: ($) => specialRules($, true),
  _special: ($) => specialRules($, false),
  ...dedicatedPrelude("keyframes", ($) =>
    prec(
      1,
      rulePrelude(
        $,
        field("name", choice(identifierAlias($, $.keyframes_name), $.string)),
      ),
    ),
  ),
  ...dedicatedPrelude("counter", ($) =>
    rulePrelude($, field("name", identifierAlias($, $.counter_name))),
  ),
  ...dedicatedPrelude("profile", ($) =>
    rulePrelude(
      $,
      field("name", identifierAlias($, choice($.dashed_name, $.device_cmyk))),
    ),
  ),
  ...dedicatedPrelude("families", ($) =>
    queryList(
      $,
      seq(
        choice(field("name", $.family_name), issue($, "extraLayerPart")),
        repeat(issue($, "extraLayerPart")),
      ),
    ),
  ),
  family_name: ($) =>
    prec.right(1, choice($.string, repeat1(identifierAlias($, $.family_word)))),
  ...Object.assign(
    {},
    ...descriptorKinds.map((kind) => {
      const declaration = `${kind}_descriptor_declaration`;
      const page = kind === "page";
      return {
        ...namedBlock(
          kind,
          ($) =>
            choice(
              page ? propertyDeclaration($) : anyDeclaration($),
              alias($[declaration], $.declaration),
            ),
          ...(page ? [($) => alias($.margin_rule, $.at_rule)] : []),
        ),
        [declaration]: ($) => matchedDeclaration($, $[`${kind}_descriptor`]),
      };
    }),
  ),
  ...namedBlock("property", propertyDeclaration),
  ...namedBlock("frame_properties", ($) =>
    choice(propertyDeclaration($), issue($, "keyframeDeclaration")),
  ),
  _keyframe_problem: ($) => alias($.blocked_declaration, $.declaration),
  blocked_declaration: ($) =>
    seq(
      optional($._declaration_start),
      field("name", identifierAlias($, $.blocked_name)),
      declarationSeparator($),
      declarationTail($, $.declaration_value),
    ),
  _descriptor_rule: ($) =>
    choice(
      $._descriptor_at_rule,
      seq(optional($._item_start), $.qualified_rule),
    ),
  keyframes_block: ($) => closeBlock($, $._open_keyframes),
  _open_keyframes: ($) =>
    seq(
      "{",
      repeat(
        choice(
          ";",
          alias($.keyframe_rule, $.qualified_rule),
          issue($, "invalidFrameRule"),
        ),
      ),
    ),
  keyframe_rule: ($) =>
    seq(
      choice(field("prelude", $.keyframe_selector_list), issue($, "noFrames")),
      choice(
        field("body", alias($.frame_properties_block, $.block)),
        nestedRuleEnd($),
      ),
    ),
  keyframe_selector_list: ($) => {
    const bad = choice(
      issue($, "badFrame"),
      $._atom_with_issue,
      issue($, "encoding"),
      ...unexpectedClosers($, "}"),
    );
    const item = seq(choice($.keyframe_selector, bad), repeat(bad));
    return seq(
      choice(item, issue($, "frameComma")),
      repeat(
        seq(",", choice(item, issue($, "missingFrame"), issue($, "frameEnd"))),
      ),
    );
  },
  keyframe_selector: ($) =>
    choice(
      field("keyword", identifierAlias($, $.frame_word)),
      field("offset", $.percentage),
      seq(
        field("range", identifierAlias($, $.timeline_range)),
        choice(
          field("offset", $.percentage),
          issue($, "missingFrame"),
          issue($, "frameEnd"),
        ),
      ),
    ),
  _invalid_frame: ($) =>
    prec(
      -1,
      choice(
        $.identifier,
        $._non_range_atom,
        $.simple_block,
        $.string,
        $.function,
      ),
    ),
  ...namedBlock("features", anyDeclaration, ($) =>
    alias($.feature_rule, $.at_rule),
  ),
  feature_rule: ($) =>
    choice(
      localRule($, $.single_index_keyword, $.single_index_block),
      localRule($, $.variants_keyword, $.variants_block),
      localRule($, $.styleset_keyword, $.styleset_block),
    ),
  ...indexRules("single_index", 1),
  ...indexRules("variants", 2),
  ...indexRules("styleset", 0),
  ...namedBlock("view", ($) =>
    choice(
      anyDeclaration($),
      alias($.navigation_declaration, $.declaration),
      alias($.types_declaration, $.declaration),
    ),
  ),
  navigation_declaration: ($) =>
    typedDeclaration($, $.navigation_name, $.navigation_value),
  navigation_value: ($) => singleValue($, identifierAlias($, $.navigation)),
  types_declaration: ($) => typedDeclaration($, $.types_name, $.types_value),
  types_value: ($) =>
    choice(
      seq(identifierAlias($, $.none_keyword), repeat(issue($, "extraValue"))),
      repeat1(choice(identifierAlias($, $.view_type), issue($, "extraValue"))),
      issue($, "missingValue"),
      issue($, "valueEnd"),
    ),
  position_block: ($) => closeBlock($, $._open_position),
  _open_position: ($) => {
    const declaration = choice(
      alias($.position_declaration, $.declaration),
      alias($.typed_declaration, $.declaration),
      issue($, "positionDeclaration"),
    );
    return descriptorBlock($, declaration);
  },
  _position_problem: anyDeclaration,
  position_declaration: ($) =>
    seq(
      optional($._declaration_start),
      field("name", identifierAlias($, $.position_name)),
      declarationSeparator($),
      declarationTail($, $.declaration_value),
    ),
  ...dedicatedPrelude("page", ($) => $.page_selector_list),
  page_selector_list: ($) =>
    queryList(
      $,
      seq(
        choice($.page_selector, issue($, "extraLayerPart")),
        repeat(issue($, "extraLayerPart")),
      ),
    ),
  page_selector: ($) => {
    const pseudo = alias($.page_class, $.pseudo_class_selector);
    return prec.right(
      seq(
        choice(field("name", identifierAlias($, $.page_name)), pseudo),
        repeat(seq(repeat(issue($, "pageGap")), pseudo)),
      ),
    );
  },
  page_class: ($) =>
    prec(
      1,
      seq(
        ":",
        repeat(issue($, "pageSpace")),
        choice(
          field("name", identifierAlias($, $.page_pseudo)),
          alias($.page_nth, $.function),
          issue($, "badPage"),
          issue($, "queryBoundary"),
          issue($, "preludeEnd"),
        ),
      ),
    ),
  _bad_page_class: ($) =>
    choice($.function, $.identifier, $._non_range_atom, $.string),
  page_nth: ($) =>
    seq(
      field("name", alias($.page_nth_open, $.function_token)),
      choice(
        seq(
          field("argument", $.an_plus_b),
          optional(
            seq(
              field("keyword", identifierAlias($, $.of)),
              choice(
                field("group", identifierAlias($, $.environment_name)),
                issue($, "argumentClose"),
                issue($, "valueEnd"),
                issue($, "badArgumentValue"),
              ),
            ),
          ),
        ),
        issue($, "argumentClose"),
        issue($, "valueEnd"),
        issue($, "invalidNth"),
      ),
      $._function_close,
    ),
  margin_rule: ($) => localRule($, $.margin_keyword, $.property_block),
};

function localRule($, name, body) {
  return seq(
    field("name", alias(name, $.at_keyword)),
    optional(issue($, "unexpectedPrelude")),
    choice(
      field("body", alias(body, $.block)),
      seq(issue($, "ruleSemicolon"), ";"),
      issue($, "ruleClose"),
      issue($, "ruleEnd"),
    ),
  );
}

function indexRules(group, limit) {
  const decl = `${group}_declaration`;
  const value = `${group}_value`;
  return {
    ...namedBlock(group, ($) => alias($[decl], $.declaration)),
    [decl]: ($) => typedDeclaration($, $.identifier, $[value]),
    [value]: ($) => {
      const item = choice($._integer, issue($, "extraValue"));
      if (!limit)
        return choice(
          repeat1(item),
          issue($, "missingValue"),
          issue($, "valueEnd"),
        );
      return choice(
        seq(
          item,
          ...(limit === 2 ? [optional($._integer)] : []),
          repeat(issue($, "extraValue")),
        ),
        issue($, "missingValue"),
        issue($, "valueEnd"),
      );
    },
  };
}

const registrationRules = {
  top_dashed_prelude: ($) => topPrelude($, $._dashed_prelude),
  dashed_prelude: ($) => $._dashed_prelude,
  _dashed_prelude: ($) =>
    rulePrelude($, field("name", identifierAlias($, $.dashed_name))),
  registration_block: ($) => closeBlock($, $._open_registration),
  _open_registration: ($) =>
    descriptorBlock(
      $,
      choice(
        anyDeclaration($),
        alias($.syntax_declaration, $.declaration),
        alias($.inherits_declaration, $.declaration),
      ),
    ),
  _descriptor_at_rule: ($) =>
    choice(
      alias($.group_other, $.at_rule),
      alias($.group_condition, $.at_rule),
      alias($.group_else, $.at_rule),
      alias($.unclosed_else, $.at_rule),
      alias($.unclosed_condition, $.at_rule),
      $._nested_order,
    ),
  syntax_declaration: ($) => typedDeclaration($, $.syntax_name, $.syntax_value),
  inherits_declaration: ($) =>
    typedDeclaration($, $.inherits_name, $.inherits_value),
  syntax_value: ($) =>
    singleValue($, seq($._syntax_string, alias($.syntax_string, $.string))),
  inherits_value: ($) => singleValue($, identifierAlias($, $.boolean_value)),

  top_function_prelude: ($) => topPrelude($, $._function_prelude),
  function_prelude: ($) => $._function_prelude,
  _function_prelude: ($) =>
    seq(
      choice(
        field("signature", alias($.signature, $.function)),
        issue($, "extraSource"),
        componentWithIssue($, "}"),
      ),
      optional(
        seq(
          field("keyword", identifierAlias($, $.returns)),
          choice(
            field("returns", $._css_type),
            issue($, "missingUri"),
            issue($, "preludeEnd"),
            issue($, "extraSource"),
          ),
        ),
      ),
      repeat(choice(issue($, "extraSource"), componentWithIssue($, "}"))),
    ),
  signature: ($) =>
    seq(
      field("name", alias($.signature_open, $.function_token)),
      optional(
        seq(
          choice(
            field("parameter", $.function_parameter),
            issue($, "queryComma"),
          ),
          repeat(
            seq(
              ",",
              choice(
                field("parameter", $.function_parameter),
                issue($, "missingArgumentValue"),
                issue($, "valueEnd"),
              ),
            ),
          ),
        ),
      ),
      $._function_close,
    ),
  function_parameter: ($) =>
    seq(
      choice(
        field("name", identifierAlias($, $.dashed_name)),
        issue($, "badParameter"),
        issue($, "parameterColon"),
      ),
      optional(field("type", $._css_type)),
      repeat(issue($, "badParameter")),
      optional(
        seq(
          ":",
          choice(
            field("default", alias($.parameter_default, $.declaration_value)),
            issue($, "missingArgumentValue"),
            issue($, "valueEnd"),
          ),
        ),
      ),
    ),
  _css_type: ($) =>
    choice($.syntax_component, alias($.type_function, $.function)),
  type_function: ($) =>
    seq(
      field("name", alias($.type_function_open, $.function_token)),
      choice(
        field("argument", $.syntax_definition),
        issue($, "argumentClose"),
        issue($, "valueEnd"),
        issue($, "badArgumentValue"),
      ),
      $._function_close,
    ),
  _invalid_parameter: ($) => choice($.identifier, $._parameter_extra),
  _parameter_extra: ($) =>
    choice(
      $.function,
      $.simple_block,
      $.at_keyword,
      $.number,
      $.percentage,
      $.dimension,
      $.string,
      $.hash,
      $.delimiter,
      $.url,
      $._curly_block,
      ";",
    ),
  parameter_default: ($) =>
    componentList($, choice($.identifier, $._parameter_extra), ")"),
};

function layerPrelude($, stylesheet, block) {
  const first = choice(
    stylesheet ? $._top_layer_item : $._layer_item,
    issue($, "queryComma"),
  );
  const tail = stylesheet ? $._top_layer_tail : $._layer_tail;
  return seq(
    first,
    optional(
      block ? issue($, stylesheet ? "extraTopLayers" : "extraLayers") : tail,
    ),
  );
}

function layerTail($, item) {
  return repeat1(
    seq(",", choice(item, issue($, "queryBoundary"), issue($, "preludeEnd"))),
  );
}

const layerRules = {
  top_layers_prelude: ($) => layerPrelude($, true, false),
  layers_prelude: ($) => layerPrelude($, false, false),
  top_layer_prelude: ($) => layerPrelude($, true, true),
  layer_prelude: ($) => layerPrelude($, false, true),
  _empty_layer_statement: ($) =>
    choice($._before_semicolon, $._before_right_brace),
  _top_layer_tail: ($) => layerTail($, $._top_layer_item),
  _layer_tail: ($) => layerTail($, $._layer_item),
  _top_layer_item: ($) => topPrelude($, $._layer_item),
  _layer_item: ($) =>
    seq(
      choice(
        field("name", $.layer_name),
        issue($, "badLayer"),
        componentWithIssue($, "}"),
      ),
      repeat(choice(issue($, "extraLayerPart"), componentWithIssue($, "}"))),
    ),
  _invalid_layer_part: ($) => choice($._invalid_source, $.url, $.string),
  _extra_layer_part: ($) => choice($.identifier, $._invalid_layer_part),
  _reserved_layer_part: ($) => identifierAlias($, $.wide_keyword),
  _layer_limit: ($) =>
    choice($._query_limit, $._at_parenthesis, $._before_layer_dot),
  _layer_segment: ($) =>
    prec(
      1,
      choice(field("segment", identifierToken($)), issue($, "reservedLayer")),
    ),
  _layer_separator: ($) =>
    seq(
      optional(seq($._before_layer_dot, repeat1(issue($, "layerSpace")))),
      ".",
      repeat(issue($, "layerSpace")),
    ),
  layer_name: ($) =>
    seq(
      choice($._layer_segment, issue($, "layerStart")),
      repeat(
        seq(
          $._layer_separator,
          choice(
            $._layer_segment,
            issue($, "badLayer"),
            issue($, "layerLimit"),
            issue($, "preludeEnd"),
            $._component_with_issue,
          ),
        ),
      ),
      optional($._layer_end),
    ),
};

function sourceFunction($, open, modifiers = true) {
  return seq(
    field("name", alias(open, $.function_token)),
    choice(
      seq(
        field("argument", $.string),
        modifiers
          ? repeat(
              choice(
                $.identifier,
                $.function,
                alias($.link_parameter, $.function),
                issue($, "badSourceModifier"),
                componentWithIssue($, ")"),
              ),
            )
          : optional(issue($, "argumentRest")),
      ),
      issue($, "badSourceArgument"),
      issue($, "argumentClose"),
      issue($, "valueEnd"),
    ),
    $._function_close,
  );
}

function sourceTarget($, isImport) {
  return choice(
    field(
      isImport ? "source" : "uri",
      choice(
        $.string,
        $.url,
        alias(isImport ? $.quoted_url : $.quoted_uri, $.function),
        ...(isImport ? [alias($.src_url, $.function)] : []),
      ),
    ),
    issue($, "badSource"),
    issue($, "badQueryComma"),
    ...(isImport ? [issue($, "sourceIdentifier")] : []),
    componentWithIssue($, "}"),
  );
}

function statementRule($, stylesheet, kind) {
  return seq(
    typedHead($, stylesheet, $[`${kind}_keyword`], kind),
    choice(statementEnd($, stylesheet), issue($, "unexpectedBlock")),
  );
}

const sourceRules = {
  top_import: ($) => statementRule($, true, "import"),
  nested_import: ($) => statementRule($, false, "import"),
  top_namespace: ($) => statementRule($, true, "namespace"),
  nested_namespace: ($) => statementRule($, false, "namespace"),
  top_namespace_prelude: ($) => topPrelude($, $._namespace_prelude),
  namespace_prelude: ($) => $._namespace_prelude,
  _namespace_prelude: ($) => {
    const uri = sourceTarget($, false);
    return seq(
      choice(
        uri,
        seq(
          field("prefix", $.identifier),
          choice(
            uri,
            issue($, "sourceIdentifier"),
            issue($, "missingUri"),
            issue($, "preludeEnd"),
          ),
        ),
      ),
      repeat(choice(issue($, "extraSource"), componentWithIssue($, "}"))),
    );
  },
  top_import_prelude: ($) => topPrelude($, $._import_prelude),
  import_prelude: ($) => $._import_prelude,
  _import_prelude: ($) =>
    seq(
      $._import_source,
      optional(
        seq(field("layer", $._import_layer), repeat(issue($, "lateLayer"))),
      ),
      optional(
        seq(
          field("supports", $._import_supports),
          repeat(choice(issue($, "lateLayer"), issue($, "lateSupports"))),
        ),
      ),
      optional(field("media", $.media_query_list)),
    ),
  _import_source: ($) => sourceTarget($, true),
  _import_layer: ($) =>
    choice(identifierAlias($, $.layer_word), alias($.import_layer, $.function)),
  _import_supports: ($) => alias($.import_supports, $.function),
  import_layer: ($) =>
    conditionFunction(
      $,
      $.layer_open,
      choice(
        seq(
          field("argument", $.layer_name),
          optional(issue($, "argumentRest")),
        ),
        issue($, "badTestStart"),
      ),
    ),
  import_supports: ($) => supportsArgument($, $.test_declaration),
  quoted_url_open: ($) => prec(1, $._quoted_url_open),
  quoted_url: ($) => sourceFunction($, $.quoted_url_open),
  quoted_uri: ($) => sourceFunction($, $.quoted_url_open, false),
  src_url: ($) => sourceFunction($, $.src_open),
  _extra_source: ($) =>
    choice($._invalid_prelude_component, alias($.round, $.simple_block)),
  _source_identifier: ($) => $.identifier,
  _invalid_source: ($) =>
    choice(
      $.at_keyword,
      $.number,
      $.percentage,
      $.dimension,
      $.delimiter,
      $.hash,
      $._html_comment_marker,
      ":",
      $.function,
      $.simple_block,
    ),
  _invalid_source_argument: ($) =>
    seq(
      choice(
        $.identifier,
        $._invalid_source,
        $.url,
        ",",
        $._curly_block,
        ";",
        componentWithIssue($, ")"),
      ),
      optional($._function_contents),
    ),
  _invalid_source_modifier: ($) =>
    choice(
      $.at_keyword,
      $._non_ident_atom,
      $.simple_block,
      $._curly_block,
      ";",
    ),
};

function topPrelude($, node) {
  const brace = issue($, "badTopBrace");
  return choice(
    repeat1(brace),
    seq(repeat(brace), node, repeat(seq(brace, optional(node)))),
  );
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

function randomOptions($) {
  const cache = field("option", alias($.cache_name, $.identifier));
  const perElement = field("option", alias($.per_element, $.identifier));
  return choice(
    seq(cache, optional(perElement)),
    seq(perElement, optional(cache)),
  );
}

function mathFunction($) {
  const open = (token) => field("name", alias(token, $.function_token));
  const sum = $.calc_sum;
  const limit = choice(sum, alias($.no_limit, $.identifier));
  const missing = choice(issue($, "argumentClose"), issue($, "valueEnd"));
  const more = seq(",", sum);
  const rest = repeat(issue($, "extraArgument"));
  const pair = seq(sum, optional(seq(more, rest)));
  return seq(
    choice(
      seq(open($.sibling_open), optional(issue($, "badArgumentValue"))),
      seq(
        choice(
          seq(open($.progress_open), sum),
          seq(
            open($.media_progress_open),
            field("feature", identifierToken($)),
          ),
          seq(
            open($.container_progress_open),
            field("feature", identifierToken($)),
            optional(
              seq(
                field("keyword", identifierAlias($, $.progress_of)),
                field("container", identifierToken($)),
              ),
            ),
          ),
        ),
        choice(seq(more, choice(seq(more, rest), missing)), missing),
      ),
      seq(
        open($.random_open),
        optional(seq(randomOptions($), ",")),
        sum,
        choice(
          seq(
            more,
            optional(
              seq(",", field("keyword", identifierAlias($, $.step_by)), sum),
            ),
            rest,
          ),
          missing,
        ),
      ),
      seq(open($.list_math_open), sum, repeat(more)),
      seq(open($.unary_math_open), sum, rest),
      seq(open($.binary_math_open), sum, choice(seq(more, rest), missing)),
      seq(
        open($.clamp_open),
        limit,
        choice(seq(more, choice(seq(",", limit, rest), missing)), missing),
      ),
      seq(open($.log_open), pair),
      seq(
        open($.round_open),
        choice(
          pair,
          seq(
            alias($.rounding_strategy, $.identifier),
            choice(seq(",", pair), missing),
          ),
        ),
      ),
    ),
    $._function_close,
  );
}

function openFunction($) {
  const ref = field(
    "reference",
    choice(
      alias($.variable_name, $.identifier),
      trailingEscape($, $.variable_name_eof, $.identifier),
    ),
  );
  const invalid = issue($, "badReference");
  const index = choice(
    field("index", $._integer),
    issue($, "extraOperand"),
    componentWithIssue($, ")"),
  );
  const absent = choice(
    issue($, "referenceBoundary"),
    unclosed($, "referenceEnd"),
  );
  const invalidValue = issue($, "badArgumentValue");
  const end = unclosed($, "valueEnd");
  const missing = choice(issue($, "missingArgumentValue"), end);
  const attribute = choice(
    seq(
      field("attribute", alias($.attr_name, $.identifier)),
      optional(field("type", $.syntax_definition)),
      optional(invalidValue),
    ),
    invalidValue,
    missing,
  );
  const contents = optional($._function_contents);
  const fallback = optional(seq(",", contents));
  return choice(
    seq(field("name", $.function_token), contents),
    ifBranches($),
    seq(
      field("name", alias($.variable_open, $.function_token)),
      choice(
        seq(ref, optional(invalid)),
        invalid,
        issue($, "partialReference"),
        absent,
      ),
      fallback,
    ),
    seq(
      field("name", alias($.env_open, $.function_token)),
      choice(
        seq(
          field("reference", alias($.environment_name, $.identifier)),
          repeat(index),
        ),
        invalid,
        absent,
      ),
      fallback,
    ),
    seq(
      field("name", alias($.attr_open, $.function_token)),
      optional(alias($.attr_namespace, $.namespace_prefix)),
      attribute,
      fallback,
    ),
    seq(
      field("name", alias($.random_item_open, $.function_token)),
      choice(
        seq(
          choice(seq(randomOptions($), optional(invalidValue)), invalidValue),
          choice(seq(",", contents), issue($, "argumentClose"), end),
        ),
        seq(missing, fallback),
      ),
    ),
  );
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
      choice(operand, $[issues.common[missing][0]], $._end, ...boundaries),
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
  return seq($._open_round, $._round_close);
}

function squareBlock($) {
  return seq($._open_square, $._square_close);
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

const selectorRules = {
  nesting_selector: () => "&",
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
  _selector_problem: ($) =>
    choice(
      issue($, "pseudoUrlToken"),
      issue($, "badSelector"),
      issue($, "partialSelectorComment"),
      issue($, "encoding"),
      issue($, "invalidEscape"),
      issue($, "selectorHtmlMarker"),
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
        $._square_close,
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
        seq($._open_pseudo, $._function_close),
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
        $.transition_type_open,
        requiredArgument($, field("argument", $.transition_type_list)),
      ),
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
          seq($._open_pseudo_element, $._function_close),
        ),
      ),
    ),
  _open_pseudo_element: ($) =>
    choice(
      pseudoFunction($, $.slotted_open, $._compound_argument),
      pseudoFunction($, $.highlight_open, $._identifier_argument),
      pseudoFunction(
        $,
        $.cue_open,
        requiredSelectorArgument(
          $,
          alias($.real_selector_list, $.selector_list),
        ),
      ),
      pseudoFunction($, $.transition_open, $._transition_argument),
      pseudoFunction(
        $,
        $.scroll_button_open,
        requiredArgument(
          $,
          choice(
            field(
              "argument",
              choice("*", identifierAlias($, $.scroll_direction)),
            ),
            issue($, "badScrollDirection"),
          ),
        ),
      ),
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
  transition_type_list: ($) => {
    const item = choice(
      field("name", $.identifier),
      issue($, "badTransitionType"),
      issue($, "argumentComma"),
    );
    return seq(item, repeat(seq(",", requiredArgument($, item))));
  },
  invalid_transition_type: ($) =>
    invalidComponents(
      $,
      choice($.string, $._non_range_component),
      $.identifier,
    ),
  _transition_argument: ($) => {
    const cls = field("argument", alias($.transition_class, $.class_selector));
    const tail = repeat(seq(optional(issue($, "transitionGap")), cls));
    return requiredArgument(
      $,
      choice(
        seq(
          choice(field("argument", choice(identifierToken($), "*")), cls),
          tail,
        ),
        issue($, "invalidArgument"),
      ),
    );
  },
  transition_class: ($) =>
    seq(".", optional(issue($, "transitionGap")), identField($)),
  _bad_scroll_direction: ($) => componentList($, $._inner_component, ")"),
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
  pseudo_function: ($) => seq($._open_pseudo_function, $._function_close),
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
      $._integer,
      issue($, "badLevel"),
      issue($, "argumentComma"),
    );
    return seq(item, repeat(seq(",", requiredArgument($, item))));
  },
  invalid_heading_level: ($) =>
    invalidComponents($, $._non_comma_component, $._integer),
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
};

const stylesheetRules = {
  stylesheet: ($) =>
    seq(
      repeat(
        choice($._stylesheet_neutral, alias($.top_layer_statement, $.at_rule)),
      ),
      optional(
        choice(
          $._imports,
          $._namespaces,
          seq($._stylesheet_rule, repeat($._later_rule)),
        ),
      ),
    ),
  _imports: ($) => {
    const imported = alias($.top_import, $.at_rule);
    return seq(
      imported,
      repeat(choice($._stylesheet_neutral, imported)),
      optional(choice($._namespaces, $._after_sources)),
    );
  },
  _namespaces: ($) => {
    const namespace = alias($.top_namespace, $.at_rule);
    return seq(
      namespace,
      repeat(choice($._stylesheet_neutral, namespace, issue($, "lateImport"))),
      optional($._after_sources),
    );
  },
  _after_sources: ($) =>
    seq(
      choice($._stylesheet_rule, alias($.top_layer_statement, $.at_rule)),
      repeat($._later_rule),
    ),
  _later_rule: ($) =>
    choice(
      $._stylesheet_rule,
      $._stylesheet_neutral,
      alias($.top_layer_statement, $.at_rule),
      issue($, "lateImport"),
      issue($, "lateNamespace"),
    ),
  _stylesheet_rule: ($) =>
    choice(
      $.style_rule,
      alias($.stylesheet_qualified_rule, $.qualified_rule),
      $._stylesheet_at_rules,
    ),
  _stylesheet_neutral: ($) =>
    choice(
      issue($, "encoding"),
      $._html_comment_marker,
      alias($.charset_rule, $.at_rule),
      alias($.stylesheet_definition, $.at_rule),
    ),
  charset_rule: ($) => atRuleForms($, "stylesheet").charset,
  stylesheet_definition: ($) =>
    seq($._top_definition_head, field("body", $.block)),
  _late_import: ($) => alias($.top_import, $.at_rule),
  _late_namespace: ($) => alias($.top_namespace, $.at_rule),
  _nested_order: ($) =>
    choice(
      alias($.nested_import, $.at_rule),
      alias($.nested_namespace, $.at_rule),
    ),
  ...conditionalAtRules,
  ...dedicatedRules,
  ...registrationRules,
  ...layerRules,
  ...sourceRules,
  top_layer_statement: ($) => layerStatement($, true),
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
  complex_selector: ($) => complexSelector($, $._combined_operand),
  _combined_operand: ($) => combinedOperand($),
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
  _rule_selector_problem: ($) =>
    choice($._selector_problem, ...unexpectedClosers($, "}")),
  _stylesheet_selector_problem: ($) =>
    choice(
      $._selector_problem,
      issue($, "selectorSemicolon"),
      ...unexpectedClosers($),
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
  initial_bad_selector_tokens: ($) =>
    badSelectorTokens(
      $,
      seq($._bad_selector_token, repeat($._later_bad_selector_token)),
      escapedDimension($),
    ),
  block: ($) => closeBlock($, $._open_block),
  _open_block: ($) =>
    mixedBlock(
      $,
      choice(
        alias($.nested_style_rule, $.style_rule),
        alias($.nested_qualified_rule, $.qualified_rule),
      ),
      $._style_at_rules,
      propertyDeclaration($),
    ),
  generic_block: ($) => closeBlock($, $._open_generic_block),
  _open_generic_block: ($) =>
    mixedBlock($, $.qualified_rule, $._group_at_rules, anyDeclaration($)),
  function_block: ($) => closeBlock($, $._open_function_block),
  _open_function_block: ($) => {
    const declaration = anyDeclaration($);
    return block(
      $,
      choice($._function_at_rules, seq(declaration, ";")),
      declaration,
      issue($, "disallowedRule"),
    );
  },
  _disallowed_rule: ($) =>
    choice(
      alias($.function_other, $.at_rule),
      seq(optional($._item_start), $.qualified_rule),
    ),
  group_block: ($) => closeBlock($, $._open_group_block),
  _open_group_block: ($) =>
    groupBlock($, $.group_style_rule, $._group_at_rules),
  scoped_block: ($) => closeBlock($, $._open_scoped_block),
  _open_scoped_block: ($) =>
    groupBlock($, $.scoped_style_rule, $._scope_at_rules),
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
  ...Object.assign({}, ...ruleContexts.map(atRuleList)),
  stylesheet_at_prelude: ($) =>
    componentList($, choice($._component, "}"), "}"),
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
      $._round_close,
    ),
  empty_scope_selector_list: ($) =>
    choice(issue($, "emptySelectorArgument"), issue($, "selectorEnd")),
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
          propertyDeclaration($),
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
  _item: ($) => seq(optional(propertyDeclaration($)), ";"),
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
      ...descriptorKinds.map((kind) => $[`_begin_${kind}`]),
      $._undecodable_selector,
      $._cdo_prefix,
      $._before_layer_dot,
      $._layer_end,
      $._page_gap,
    ],
    inline: ($) => [$._initial_selector_problem],
    conflicts: ($) => [
      [$._open_block, $._declaration_start],
      [$._open_generic_block, $._declaration_start],
      [$._disallowed_rule, $._declaration_start],
      [$._descriptor_rule, $._declaration_start],
      [$._declaration_start],
      [$.type_selector, $.declaration],
      [$.declaration, $.qualified_rule_prelude],
      ...["single_index", "variants", "styleset"].map((key) => [
        $[`${key}_declaration`],
        $.qualified_rule_prelude,
      ]),
      [$._separator_with_issue, $._component_with_issue],
      [$.nested_rule_prelude, $.nested_bad_prelude],
      [$.nested_selector_list],
      [$.scoped_selector_list],
      [$.problem_complex],
      [$.complex_selector],
      [$.stylesheet_complex],
      [$.stylesheet_selector_list],
      [$.selector_list],
      [$._stylesheet_selector_with_issue],
      [$._group_selector_with_issue],
      [$._nested_selector_with_issue],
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
      ";",
      "}",
      "/",
      "!",
      $._important_bang,
      $._partial_bang,
      $._item_start,
      $._missing_colon,
      $._declaration_colon,
      $._cdc,
      $._url_escape_eof,
      $._invalid_escape_token,
      $._reference_prefix,
      $._before_value_end,
      $._begin_value,
      $._term_ok,
      $._term_bad,
      $._term_comma,
      $._term_slash,
      $._term_call,
      $._term_gap,
      $._term_eof,
      $._term_end,
      $._term_recovery,
      $._term_partial,
      $._term_lines,
      $._transition_gap,
      $._term_sum,
      $._type_open,
      $._fixed_type_open,
      $._partial_type_open,
      $._multiplier_boundary,
      $._syntax_string,
      $._syntax_single_close,
      $._syntax_double_close,
      $._syntax_word,
      $._syntax_word_end,
      $._syntax_word_escape,
      $._syntax_gap,
      $._syntax_bad,
      $._syntax_bad_escape,
      $._syntax_invalid_word,
      $._syntax_type,
      $._syntax_ident,
      $._syntax_multiplier,
      $._syntax_fixed,
      $._syntax_star,
      $._syntax_pipe,
      $._before_math_operator,
      $._before_math_sign,
      $._sum_space,
      $._no_left_space,
      $._operand_space,
      $._no_right_space,
      $._before_comma,
      $._at_parenthesis,
      $._nth_dash,
      $._nth_digits,
      $._last_nth_dash,
      $._last_nth_digits,
      $._undecodable_operand,
      $._nth_prefix,
      $._nth_n_prefix,
      $._of_prefix,
      $._modifier_prefix,
      $._at_prefix,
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
      $._missing_matcher,
      $._matcher_gap,
      $._matcher_equals_boundary,
      $._before_semicolon,
      $._before_right_brace,
      $._before_rule_body,
      $._before_logic,
      $._before_colon,
      $._before_branch_value,
      ...variant.externals($),
      $._error_sentinel,
    ],
    extras: ($) => [$.comment, $._space],
    inline: ($) => [
      $._component,
      $._non_at_component,
      $._inner_component,
      $._non_range_atom,
      $._non_percentage_atom,
      $._non_ident_atom,
      $._ordinary_open,
      $._quoted_url_open,
      $._function_spelling,
      $._bad_selector_token,
      $._later_bad_selector_token,
      $._pseudo_colon,
      $._real_selector_item,
      $._relative_selector_item,
      $._selector_problem,
      $._gap,
      $._language_range_item,
      ...variant.inline($),
    ],
    precedences: ($) => [[$.namespace_prefix, $.type_selector]],
    conflicts: ($) => [
      [$._tested_selector_with_issue],
      [$.ratio, $._feature_tail],
      [$.partial_nth],
      [$.an_plus_b, $.partial_nth],
      [$._nth_offset, $._partial_nth_offset],
      [$._nth_non_of_component, $.partial_nth],
      [$._nth_non_of_component, $.an_plus_b, $.partial_nth],
      [$.namespace_prefix, $._attribute_name_token],
      [$.namespace_prefix, $.bad_attribute_name],
      [$._attribute_name, $._attributeName_reason],
      [$._attribute_name],
      [$.invalid_nth_argument],
      [$.invalid_nth_child_argument],
      [$._nth_non_of_component, $.an_plus_b],
      [$._identifier_argument, $._atom_with_issue],
      [$._transition_argument, $._atom_with_issue],
      [$.invalid_argument],
      [$.invalid_language_range],
      [$._language_range_with_issue, $._atom_with_issue],
      [$.has_complex],
      [$.relative_selector_list],
      [$.has_problem_complex],
      [$.real_selector_list],
      [$.real_complex],
      [$._real_selector_with_issue],
      [$._relative_selector_with_issue],
      ...variant.conflicts($),
    ],
    rules: {
      ...variant.rules,
      ...selectorRules,
      ...conditionRules,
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
      extra_value: ($) => $._component,
      math_function: mathFunction,
      extra_argument: ($) => seq(",", $.calc_sum),
      calc_sum: ($) => {
        const operator = seq(
          field("operator", choice("+", "-")),
          choice(
            $._operand_space,
            issue($, "operatorRight"),
            issue($, "operatorEnd"),
          ),
        );
        const product = seq(
          repeat(seq(issue($, "operandBeforeSign"), operator)),
          $.calc_product,
        );
        return seq(
          product,
          repeat(
            seq(
              choice($._sum_space, issue($, "operatorLeft")),
              operator,
              product,
            ),
          ),
        );
      },
      calc_product: ($) =>
        seq(
          $._calc_value,
          repeat(
            choice(
              seq(field("operator", choice("*", "/")), $._calc_value),
              issue($, "extraOperand"),
              componentWithIssue($, ")"),
            ),
          ),
        ),
      _calc_value: ($) =>
        choice(
          $.number,
          $.dimension,
          $.percentage,
          alias($.calc_keyword, $.identifier),
          alias($.calculation, $.simple_block),
          alias($.math_function, $.function),
          $.function,
          issue($, "badOperand"),
          issue($, "operandBoundary"),
          issue($, "operandBeforeOperator"),
          issue($, "operandEnd"),
          componentWithIssue($, ")"),
        ),
      calculation: ($) =>
        seq("(", $.calc_sum, repeat(issue($, "extraArgument")), $._round_close),
      invalid_operand: ($) =>
        choice(
          $.at_keyword,
          $.identifier,
          $.hash,
          $.string,
          $.url,
          $.delimiter,
          $._html_comment_marker,
          $._curly_block,
          alias($.calc_square, $.simple_block),
          ":",
          ";",
        ),
      calc_square: squareBlock,
      extra_operand: ($) => $._non_comma_component,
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
          choice($._inner_component, withIssue),
          nodesBeforeIssues(seq(gap, $._inner_component), seq(gap, withIssue)),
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
      _non_range_atom: ($) => choice($.percentage, $._non_percentage_atom),
      _non_percentage_atom: ($) =>
        choice(
          $.dimension,
          $.hash,
          $.url,
          $.number,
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
      _inner_component: ($) =>
        choice($.unicode_range, $._component, $._curly_block, ";"),
      simple_block: ($) => choice(roundBlock($), squareBlock($)),
      curly: ($) => seq($._open_curly, choice("}", unclosed($, "brace"))),
      _curly_block: ($) => alias($.curly, $.simple_block),
      function: ($) => seq($._open_function, $._function_close),
      _open_round: ($) => openBlock($, "(", $._inner_component, ")"),
      _open_square: ($) => openBlock($, "[", $._inner_component, "]"),
      _open_curly: ($) => openBlock($, "{", $._inner_component, "}"),
      _function_close: ($) => choice(")", unclosed($, "functionEnd")),
      _round_close: ($) => choice(")", unclosed($, "parenthesis")),
      _square_close: ($) => choice("]", unclosed($, "bracket")),
      _open_function: openFunction,
      _function_contents: ($) =>
        nodesAndIssues1($._inner_component, componentWithIssue($, ")")),
      _argument_boundary: ($) => choice($._before_comma, $._at_parenthesis),
      attr_namespace: ($) => seq(alias($.attribute_prefix, $.identifier), "|"),
      ...syntaxStrings,
      ...valueRules,
      typed_value: ($) => valueSequence($, false, closing),
      _invalid_term: ($) =>
        seq(
          $._term_bad,
          choice($._component, $._curly_block, componentWithIssue($, closing)),
        ),
      ...linkedRules,
      link_value: ($) =>
        choice(
          seq(
            identifierAlias($, $.none_keyword),
            repeat(
              choice(issue($, "extraValue"), componentWithIssue($, closing)),
            ),
          ),
          valueList($, alias($.link_parameter, $.function), closing),
        ),
      syntax_definition: ($) =>
        choice(
          "*",
          seq($._syntax_string, alias($.syntax_string, $.string)),
          seq(
            choice($.syntax_component, issue($, "partialSyntaxType")),
            repeat(
              seq(
                field("operator", "|"),
                choice(
                  $.syntax_component,
                  issue($, "partialSyntaxType"),
                  issue($, "missingArgumentValue"),
                  unclosed($, "valueEnd"),
                  issue($, "extraOperand"),
                  componentWithIssue($, ")"),
                ),
              ),
            ),
          ),
        ),
      syntax_component: ($) => {
        const type = (open) =>
          seq(alias(open, "<"), field("name", $.identifier), ">");
        return choice(
          type($._fixed_type_open),
          seq(
            choice(
              type($._type_open),
              field("keyword", alias($.syntax_keyword, $.identifier)),
            ),
            optional(
              choice(
                $._multiplier_boundary,
                field("multiplier", choice("#", "+")),
              ),
            ),
          ),
        );
      },
      partial_type: ($) =>
        prec.right(
          seq(alias($._partial_type_open, "<"), optional(identifierToken($))),
        ),
      _integer: ($) =>
        choice(
          alias($._signed_integer, $.number),
          alias($._signless_integer, $.number),
        ),
      partial_reference: ($) =>
        choice(
          alias($._final_dash, $.delimiter),
          seq($._reference_prefix, identifierToken($)),
        ),
      invalid_reference: ($) => componentList($, $._non_comma_component, ")"),
      _non_comma_component: ($) =>
        choice($.identifier, $.string, $.unicode_range, $._non_range_component),
      _non_range_component: ($) =>
        choice(
          $._non_range_atom,
          $.at_keyword,
          $.function,
          $.simple_block,
          $._curly_block,
          ";",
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
      _right_brace: () => "}",
      _html_comment_marker: ($) =>
        choice(alias($._cdo, "<!--"), alias($._cdc, "-->")),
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
