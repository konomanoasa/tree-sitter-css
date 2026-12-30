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
    badReference: ["invalid_argument_value", "invalid_variable_reference"],
    missingValue: ["_before_value_end", "missing_value_component"],
    valueEnd: ["_end", "missing_value_component"],
    syntaxText: ["_invalid_syntax_text", "invalid_value_component"],
    syntaxGap: ["_syntax_gap", "missing_value_component"],
    listComma: ["_before_comma", "missing_value_component"],
    termGap: ["_term_gap", "missing_value_component"],
    invalidTerm: ["invalid_term", "invalid_value_component"],
    invalidNestedTerm: ["invalid_nested_term", "invalid_value_component"],
    extraValuePart: ["extra_value_part", "invalid_value_component"],
    valueBang: ["_bang", "invalid_value_component"],
    valueComma: ["_comma", "invalid_value_component"],
    valueSemicolon: ["_semicolon", "invalid_value_component"],
    valueBlock: ["_curly_block", "invalid_value_component"],
    operandBoundary: ["_argument_boundary", "missing_operand"],
    operandEnd: ["_end", "missing_operand"],
    operandBeforeOperator: ["_before_math_operator", "missing_operand"],
    operandBeforeSign: ["_before_math_sign", "missing_operand"],
    badOperand: ["invalid_operand", "invalid_value_component"],
    extraOperand: ["extra_operand", "invalid_value_component"],
    extraArgument: ["extra_argument", "invalid_value_component"],
    extraBound: ["extra_bound", "invalid_value_component"],
    badArgumentValue: ["invalid_argument_value", "invalid_value_component"],
    missingArgumentValue: ["_argument_boundary", "missing_value_component"],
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
    invalidNth: ["invalid_nth_argument", "invalid_pseudo_argument"],
    invalidNthChild: ["invalid_nth_child_argument", "invalid_pseudo_argument"],
    badCompound: ["invalid_compound_argument", "invalid_pseudo_argument"],
    extraSubclass: ["extra_subclass_argument", "invalid_pseudo_argument"],
    extraType: ["extra_type_argument", "invalid_pseudo_argument"],
    pseudoRest: ["function_rest", "invalid_pseudo_argument"],
    pseudoItemRest: ["invalid_argument_value", "invalid_pseudo_argument"],
    badLanguageRange: ["invalid_language_range", "invalid_pseudo_argument"],
    badPart: ["invalid_part", "invalid_pseudo_argument"],
    reservedClass: ["_reserved_class", "invalid_pseudo_argument"],
    transitionGap: ["_transition_gap", "invalid_pseudo_argument"],
    compoundComma: ["compound_comma_tail", "invalid_pseudo_argument"],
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
    badExtension: ["bad_extension", "invalid_prelude_component"],
    featureRest: ["function_rest", "invalid_prelude_component"],
    extraComparison: ["extra_comparison", "invalid_prelude_component"],
    styleRest: ["value_rest", "invalid_prelude_component"],
    badTest: ["test_contents", "invalid_value_component"],
    badStyle: ["style_contents", "invalid_value_component"],
    argumentTail: ["compound_comma_tail", "invalid_value_component"],
    argumentRest: ["function_rest", "invalid_value_component"],
    separatedRest: ["separated_rest", "invalid_value_component"],
    valueRest: ["value_rest", "invalid_value_component"],
    groupRest: ["separated_rest", "invalid_prelude_component"],
    extraCondition: ["extra_condition", "invalid_prelude_component"],
    conditionOperator: ["_before_logic", "missing_condition"],
    conditionClose: ["_argument_limit", "missing_condition"],
    conditionEnd: ["_end", "missing_condition"],
    typeOperator: ["_before_logic", "missing_prelude_component"],
    typeClose: ["_argument_limit", "missing_prelude_component"],
    preludeEnd: ["_end", "missing_prelude_component"],
    badBranch: ["bad_branch_component", "invalid_prelude_component"],
    badBranchStart: ["bad_branch_component", "invalid_value_component"],
    branchBoundary: ["_branch_limit", "missing_condition"],
    branchStart: ["_before_colon", "missing_condition"],
    branchGap: ["_before_semicolon", "missing_condition"],
    branchClose: ["_at_parenthesis", "missing_condition"],
    branchColon: ["_before_branch_value", "missing_colon"],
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
    unexpectedBlock: ["unexpected_block", "unexpected_rule_block"],
    badRange: ["bad_range", "invalid_value_component"],
    missingPrelude: ["_prelude_limit", "missing_rule_prelude"],
    missingPreludeEnd: ["_end", "missing_rule_prelude"],
    missingLayers: ["_statement_limit", "missing_rule_prelude"],
    conditionBoundary: ["_query_limit", "missing_condition"],
    queryBoundary: ["_query_limit", "missing_prelude_component"],
    queryComma: ["_before_comma", "missing_prelude_component"],
    badFeature: ["feature_contents", "invalid_value_component"],
    badMediaFeature: ["media_contents", "invalid_value_component"],
    badTestStart: ["nested_test_contents", "invalid_value_component"],
    badQueryComma: ["_comma", "invalid_prelude_component"],
    preludeLimit: ["_prelude_limit", "missing_prelude_component"],
    badScopeStart: ["scope_function", "invalid_prelude_component"],
    badScopeBound: ["_extra_scope_bound", "invalid_prelude_component"],
    layerStart: ["_before_layer_dot", "missing_prelude_component"],
    layerLimit: ["_layer_limit", "missing_prelude_component"],
    layerClose: ["_layer_argument_limit", "missing_prelude_component"],
    reservedLayer: ["_reserved_layer_part", "invalid_prelude_component"],
    layerSpace: ["_unexpected_space", "unexpected_layer_whitespace"],
    noFrames: ["_before_rule_body", "missing_keyframe_selector"],
    frameComma: ["_before_comma", "missing_keyframe_selector"],
    missingFrame: ["_query_limit", "missing_keyframe_selector"],
    frameEnd: ["_end", "missing_keyframe_selector"],
    badFrame: ["invalid_frame", "invalid_keyframe_selector"],
    invalidFrameRule: ["_descriptor_at_rule", "disallowed_rule"],
    pageGap: ["_page_gap", "invalid_prelude_component"],
    pageSpace: ["_unexpected_space", "invalid_prelude_component"],
    frameDeclaration: ["_blocked_frame", "disallowed_declaration"],
    positionDeclaration: ["_blocked_position", "disallowed_declaration"],
    localRule: ["_local_rule", "disallowed_rule"],
    topLocalRule: ["_top_local_rule", "disallowed_rule"],
    descriptorRule: ["_descriptor_rule", "disallowed_rule"],
    badParameter: ["invalid_parameter", "invalid_value_component"],
    parameterColon: ["_before_colon", "missing_value_component"],
    lateImport: ["_late_import", "disallowed_rule"],
    lateNamespace: ["_late_namespace", "disallowed_rule"],
    nestedOrder: ["_nested_order", "disallowed_rule"],
    badSource: ["_invalid_source", "invalid_prelude_component"],
    sourceIdentifier: ["source_identifier", "invalid_prelude_component"],
    lateLayer: ["_import_layer", "invalid_prelude_component"],
    lateSupports: ["_import_supports", "invalid_prelude_component"],
    badSourceArgument: ["invalid_source_argument", "invalid_value_component"],
    badSourceModifier: ["invalid_source_modifier", "invalid_value_component"],
    extraLayers: ["extra_layers", "invalid_prelude_component"],
    unexpectedPrelude: ["unexpected_prelude", "unexpected_rule_prelude"],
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
    partialReference: ["partial_word", "invalid_variable_reference"],
    partialTerm: ["partial_term", "invalid_value_component"],
    partialSyntaxText: ["_partial_syntax_text", "invalid_value_component"],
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
    partialArgument: ["partial_word", "invalid_pseudo_argument"],
    partialInteger: ["partial_number", "invalid_pseudo_argument"],
    partialClass: ["partial_word", "missing_identifier"],
    partialNth: ["partial_nth", "invalid_pseudo_argument"],
    partialModifier: ["partial_modifier", "invalid_attribute_modifier"],
    partialArgumentComment: ["_partial_comment", "invalid_pseudo_argument"],
    partialValueComment: ["_partial_comment", "invalid_attribute_value"],
    partialNameComment: ["_partial_comment", "invalid_attribute_name"],
    partialSelectorComment: ["_partial_comment", "invalid_selector_token"],
    partialCombinator: ["partial_combinator", "invalid_selector_token"],
    partialAttributeComment: ["_partial_comment", "invalid_attribute_modifier"],
    partialOf: ["partial_of_word", "invalid_pseudo_argument"],
    partialPseudo: ["_partial_pseudo", "disallowed_pseudo_element"],
    partialOperand: ["partial_name", "invalid_prelude_component"],
    partialOperator: ["partial_word", "invalid_prelude_component"],
    partialNameArgument: ["partial_name", "invalid_value_component"],
    unfinishedStyle: ["unfinished_style", "invalid_value_component"],
    unfinishedTest: ["unfinished_test", "invalid_value_component"],
    unfinishedRange: ["unfinished_range", "invalid_value_component"],
    partialWordArgument: ["partial_word", "invalid_value_component"],
    partialFeature: ["_partial_name", "invalid_value_component"],
    partialCalculation: ["partial_calculation", "invalid_value_component"],
    partialNumber: ["partial_number", "invalid_value_component"],
    partialComponent: ["_partial_comment", "invalid_value_component"],
    partialReferenceComment: ["_partial_comment", "invalid_variable_reference"],
    partialQueryComment: ["_partial_comment", "invalid_prelude_component"],
    partialPriority: ["partial_priority", "invalid_value_component"],
  },
  css: {
    partialPrelude: ["partial_prelude", "unexpected_rule_prelude"],
    partialReturnType: ["partial_type", "invalid_prelude_component"],
    partialSource: ["partial_source", "invalid_prelude_component"],
    cutDeclaration: ["_cut_declaration", "disallowed_declaration"],
    cutRule: ["_cut_rule", "disallowed_rule"],
    partialFrame: ["partial_frame", "invalid_keyframe_selector"],
    partialFrameComment: ["_partial_comment", "invalid_keyframe_selector"],
    partialAt: ["_partial_at", "invalid_selector_token"],
    partialCdo: ["_partial_cdo", "invalid_selector_token"],
    partialRange: ["partial_range", "invalid_value_component"],
    blockPriority: ["partial_block_priority", "incomplete_priority"],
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

function numberHead($) {
  return seq(
    optional(alias($._sign, $.number_sign)),
    optional($._number_start),
  );
}

function numberSpelling($, head = numberHead($)) {
  return seq(head, alias($._last_digits, $.number_digits));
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
const directAtForm = ($, start) => seq(start, "@", $._name_spelling);
const atForm = ($, start) => seq($._rule_name, directAtForm($, start));
const dimensionForm = (unit) => ($, start) =>
  seq(
    start,
    field("value", alias($._number_spelling, $.number)),
    field("unit", alias($[unit], $.identifier)),
  );
const descriptorKinds = [
  "face",
  "features",
  "profile",
  "palette",
  "counter",
  "page",
  "view",
  "viewport",
  "environment",
  "registration",
  "single_index",
  "variants",
  "styleset",
];
const spellingForms = {
  common: {
    number: ($) => numberSpelling($, $._number_head),
    identifier: identifierForm,
    identifier_eof: nameForm,
    custom_name: nameForm,
    unicode_range_name: nameForm,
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
    dashed_open: functionForm,
    variable_open: functionForm,
    inherit_open: functionForm,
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
    dashed_name: nameForm,
    container_name: nameForm,
    per_element: nameForm,
    attribute_prefix: nameForm,
    attr_name: nameForm,
    any_name: nameForm,
    environment_name: nameForm,
    _signed_integer: numberForm,
    _signless_integer: numberForm,
    variable_name: nameForm,
    cut_name: nameForm,
    url_start: urlForm,
    _quoted_url_open: urlForm,
    dimension: dimensionForm("name_spelling"),
    dimension_eof: dimensionForm("name_spelling"),
    hash: prefixedForm("#"),
    hash_eof: prefixedForm("#"),
    at_keyword: directAtForm,
    at_keyword_eof: directAtForm,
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
    picker_open: functionForm,
    picker_name: nameForm,
    local_link_open: functionForm,
    nth_fragment_open: functionForm,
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
    style_name: nameForm,
    not_name: nameForm,
    not_property: nameForm,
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
    at_keyword: atForm,
    when_keyword: atForm,
    else_keyword: directAtForm,
    media_keyword: atForm,
    custom_media_keyword: atForm,
    container_keyword: atForm,
    supports_keyword: atForm,
    supports_condition_keyword: atForm,
    value_descriptor: nameForm,
    media_boolean: nameForm,
    scroll_state_open: functionForm,
    anchored_open: functionForm,
    property_keyword: atForm,
    keyframes_keyword: atForm,
    range_descriptor: nameForm,
    font_face_keyword: atForm,
    viewport_keyword: atForm,
    features_keyword: atForm,
    palette_keyword: atForm,
    profile_keyword: atForm,
    counter_keyword: atForm,
    view_keyword: atForm,
    environment_keyword: atForm,
    position_keyword: atForm,
    page_keyword: atForm,
    margin_keyword: atForm,
    single_index_keyword: atForm,
    styleset_keyword: atForm,
    variants_keyword: atForm,
    frame_word: nameForm,
    timeline_range: nameForm,
    device_cmyk: nameForm,
    page_pseudo: nameForm,
    page_name: nameForm,
    keyframes_name: nameForm,
    counter_name: nameForm,
    family_word: nameForm,
    page_nth_open: functionForm,
    signature_open: functionForm,
    type_function_open: functionForm,
    returns: nameForm,
    function_keyword: atForm,
    layer_keyword: atForm,
    import_keyword: atForm,
    namespace_keyword: atForm,
    layer_word: nameForm,
    layer_open: functionForm,
    src_open: functionForm,
    scope_keyword: atForm,
    scope_to: nameForm,
    starting_style_keyword: atForm,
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

function nodesAndIssues1(node, withIssue, first) {
  const part = seq(withIssue, repeat(node));
  return choice(
    seq(repeat1(node), repeat(part)),
    first ? seq(first, repeat(node), repeat(part)) : repeat1(part),
  );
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

function lexicalProblems($, closing) {
  return [
    issue($, "encoding"),
    issue($, "invalidEscape"),
    ...unexpectedClosers($, closing),
  ];
}

function preludeProblems($) {
  return [...lexicalProblems($, "}"), $._prelude_brace];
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

function priorityOrIssue($, key = "priority") {
  return choice(field("priority", $.important), issue($, key));
}

function partialPriority($, ...names) {
  const slash = alias($._final_slash, $.delimiter);
  return seq(
    alias($._partial_bang, "!"),
    optional(choice(identifierToken($), slash, ...names)),
  );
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
  return choice(anyDeclaration($), alias($.typed_declaration, $.declaration));
}

function descriptorDeclaration($) {
  return choice(anyDeclaration($), alias($.value_declaration, $.declaration));
}

function restrictedDeclaration($, key) {
  return choice(
    propertyDeclaration($),
    issue($, key),
    issue($, "cutDeclaration"),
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

function cutRule($, ...marks) {
  return seq(choice(...marks), issue($, "cutRule"));
}

function statementEnd($, stylesheet) {
  return choice(";", $._end, ...(stylesheet ? [] : [$._before_right_brace]));
}

function missingBody($, stylesheet) {
  return choice(
    seq(issue($, "ruleSemicolon"), ";"),
    issue($, "ruleEnd"),
    ...(stylesheet ? [] : [issue($, "ruleClose")]),
  );
}

function irregularRule($, stylesheet) {
  return choice(
    seq(
      field("name", $.at_keyword),
      optional(field("prelude", $.at_rule_prelude)),
      choice(
        field("body", alias($.generic_block, $.block)),
        statementEnd($, stylesheet),
      ),
    ),
    prec(1, seq(field("name", escapedAtKeyword($)), $._end)),
    seq(
      choice($._scope_head, $._starting_style_head, $._special_head),
      missingBody($, stylesheet),
    ),
    seq($._custom_media_head, issue($, "unexpectedBlock")),
  );
}

function atRuleList(context) {
  const top = context === "stylesheet";
  const rule = (name) => ($) => alias($[`${context}_${name}`], $.at_rule);
  const scopeBody = ($) =>
    context === "style" ? $.block : alias($.scoped_block, $.block);
  const groupBody = ($) =>
    context === "style" || context === "scope"
      ? scopeBody($)
      : alias($.group_block, $.block);
  const conditionBody = ($) =>
    context === "function" ? alias($.function_block, $.block) : groupBody($);
  const unclosedElse = ($) =>
    alias(top ? $.top_unclosed_else : $.unclosed_else, $.at_rule);
  const otherwise = rule("else");
  const elses = ($) => {
    const last =
      context === "function"
        ? choice(unclosedElse($), cutRule($, $._else_prefix))
        : seq(optional($._cut_else), unclosedElse($));
    return choice(seq(repeat1(otherwise($)), optional(last)), last);
  };
  const definition = ($) => seq($._definition_head, field("body", $.block));
  return {
    [`_${context}_at_rules`]: ($) =>
      choice(
        prec.right(seq(rule("condition")($), optional(elses($)))),
        ...(top
          ? [
              prec.right(1, seq(rule("definition")($), elses($))),
              alias($.top_statement, $.at_rule),
              alias($.special_rule, $.at_rule),
            ]
          : [
              alias($.unclosed_condition, $.at_rule),
              issue($, `${context}Else`),
              issue($, "localRule"),
              issue($, "nestedOrder"),
              ...(context === "function"
                ? [cutRule($, $._function_rule_prefix)]
                : [cutRule($, $._cut_keyword, $._cut_else), $._nested_rule]),
            ]),
        ...(context === "function" ? [] : [rule("other")($)]),
      ),
    [`${context}_condition`]: ($) =>
      choice(
        seq($._condition_head, field("body", conditionBody($))),
        ...(top ? [] : [definition($)]),
      ),
    [`${context}_else`]: ($) =>
      seq($._else_head, field("body", conditionBody($))),
    [`_misplaced_${context}_else`]: ($) =>
      choice(otherwise($), unclosedElse($)),
    ...(top ? { stylesheet_definition: definition } : {}),
    ...(context === "function"
      ? {}
      : {
          [`${context}_other`]: ($) =>
            choice(
              seq(
                choice(
                  optionalHead($, $.layer_keyword, "layer"),
                  $._starting_style_head,
                ),
                field("body", groupBody($)),
              ),
              seq($._scope_head, field("body", scopeBody($))),
            ),
        }),
  };
}

const identifierAlias = ($, node) => alias(node, $.identifier);

const ruleName = ($, name) => field("name", alias(name, $.at_keyword));
const typedPrelude = ($, kind) =>
  field("prelude", alias($[`${kind}_prelude`], $.at_rule_prelude));

function typedHead($, name, kind, limit = "missingPrelude") {
  return seq(
    ruleName($, name),
    choice(
      typedPrelude($, kind),
      issue($, limit),
      issue($, "missingPreludeEnd"),
    ),
  );
}

function optionalHead($, name, kind) {
  return seq(ruleName($, name), optional(typedPrelude($, kind)));
}

function plainHead($, name) {
  return seq(
    ruleName($, name),
    optional(
      choice(
        typedPrelude($, "problem"),
        issue($, "unexpectedPrelude"),
        issue($, "partialPrelude"),
      ),
    ),
  );
}

function layerStatement($, stylesheet) {
  return seq($._layers_head, statementEnd($, stylesheet));
}

const logicalOperator = ($, node) =>
  field("operator", identifierAlias($, node));

const conditionPlaces = {
  prelude: {
    problem: "_prelude_problem",
    extra: "_prelude_extra",
    condition: "conditionBoundary",
    type: "queryBoundary",
  },
  argument: {
    problem: "_argument_problem",
    extra: "_argument_extra",
    condition: "conditionClose",
    type: "typeClose",
  },
  branch: {
    problem: "_branch_problem",
    extra: "_branch_extra",
    condition: "branchBoundary",
  },
};

function behindProblems(problem, node) {
  return prec.right(choice(node, seq(repeat1(problem), optional(node))));
}

function typedArgument(problem, rest, argument, ...unfinished) {
  return behindProblems(
    problem,
    choice(seq(argument, repeat(problem), optional(rest)), rest, ...unfinished),
  );
}

function requiredCondition($, place, condition, ...missing) {
  const { problem, condition: boundary } = conditionPlaces[place];
  return choice(
    behindProblems($[problem], choice(condition, issue($, "partialOperand"))),
    ...[boundary, "conditionEnd", ...missing].map((key) => issue($, key)),
  );
}

function logicRules(
  name,
  place,
  operand,
  { allowOr = true, extraFirst = true } = {},
) {
  const { extra } = conditionPlaces[place];
  const part = (kind) => `_${name}_${kind}`;
  const first = ($) => field("operand", $[operand]);
  const link = (kind, operator) => ({
    [part(kind)]: ($) => seq(operator($), $[part("next")]),
  });
  const chain = ($, ...kinds) =>
    repeat(choice(...kinds.map((kind) => $[part(kind)]), $[extra]));
  return {
    [name]: ($) =>
      prec.right(
        choice(
          seq(
            logicalOperator($, $.logic_not),
            $[part("negated")],
            chain($, "bad_and", "bad_or"),
          ),
          allowOr
            ? seq(
                first($),
                extraFirst
                  ? repeat($[extra])
                  : optional(issue($, "partialOperator")),
                optional(
                  choice(
                    seq($[part("and")], chain($, "and", "bad_or")),
                    seq($[part("or")], chain($, "or", "bad_and")),
                  ),
                ),
              )
            : seq(first($), chain($, "and", "bad_or")),
        ),
      ),
    [part("negated")]: ($) => requiredCondition($, place, first($)),
    [part("next")]: ($) =>
      requiredCondition($, place, first($), "conditionOperator"),
    ...link("and", ($) => logicalOperator($, $.logic_and)),
    ...(allowOr ? link("or", ($) => logicalOperator($, $.logic_or)) : {}),
    ...link("bad_and", ($) => issue($, "badAnd")),
    ...link("bad_or", ($) => issue($, "badOr")),
  };
}

function mediaQueryRules(name, place, condition, withoutOr) {
  const { problem, extra, type: boundary } = conditionPlaces[place];
  const test = `_${name}_test`;
  const only = `_${name}_type`;
  const and = `_${name}_and`;
  const type = ($) => field("type", restrictedName($, $.media_type));
  const tested = ($, rule) =>
    field(
      "condition",
      rule === "media_condition"
        ? $.media_condition
        : alias($[rule], $.media_condition),
    );
  return {
    [name]: ($) =>
      behindProblems($[problem], choice($[test], issue($, "partialOperand"))),
    [test]: ($) => {
      const modifier = (word) => field("modifier", identifierAlias($, word));
      return choice(
        seq(
          choice(
            seq(optional(modifier($.logic_not)), type($)),
            seq(modifier($.only), $[only]),
          ),
          repeat(choice($[extra], $[and])),
        ),
        tested($, condition),
      );
    },
    [only]: ($) =>
      choice(
        behindProblems(
          choice($[problem], issue($, "extraCondition")),
          choice(type($), issue($, "partialOperand")),
        ),
        issue($, boundary),
        issue($, "preludeEnd"),
        issue($, "typeOperator"),
      ),
    [and]: ($) =>
      seq(
        choice(logicalOperator($, $.logic_and), issue($, "badOr")),
        requiredCondition($, place, tested($, withoutOr), "conditionOperator"),
      ),
  };
}

function listRules(name, item) {
  const next = `_next_${name.replace(/^_/, "")}`;
  return {
    [name]: ($) =>
      seq(choice(item($), issue($, "queryComma")), repeat($[next])),
    [next]: ($) =>
      seq(
        ",",
        choice(item($), issue($, "queryBoundary"), issue($, "preludeEnd")),
      ),
  };
}

const comparison = (...operators) => field("operator", choice(...operators));
const splitComparison = ($, first) =>
  seq(field("operator", first), $._comparison_gap, field("operator", "="));
const splitDelimiters = ($) =>
  seq(
    alias(choice("<", ">"), $.delimiter),
    $._comparison_gap,
    alias("=", $.delimiter),
  );
const anyComparison = ($) =>
  choice(
    comparison("<", "<=", ">", ">=", "="),
    splitComparison($, "<"),
    splitComparison($, ">"),
  );
const missingOperand = ($) =>
  choice(issue($, "rangeOperand"), issue($, "operandEnd"));

function rangeTest($, start, middle, alone, value) {
  const directed = (first, whole) => {
    const operator = choice(
      comparison(first, whole),
      splitComparison($, first),
    );
    return seq(operator, choice(alone, seq(middle, operator, value)));
  };
  return seq(
    start,
    choice(
      directed("<", "<="),
      directed(">", ">="),
      seq(field("operator", "="), alone),
    ),
  );
}

const numericValue = ($) =>
  choice($.number, $.dimension, $.ratio, alias($.math_function, $.function));

function comparedFeature($, name, value) {
  return seq(name, choice(":", anyComparison($)), value);
}

function testFunction($, open, contents) {
  return seq(
    field("name", alias(open, $.function_token)),
    choice(contents, issue($, "argumentClose"), issue($, "valueEnd")),
    $._function_close,
  );
}

function beforeEnd($, key) {
  return seq(issue($, key), $._end);
}

function followedByRest($, node, ...others) {
  return seq(node, optional(choice(issue($, "separatedRest"), ...others)));
}

const testedDeclaration = ($, declaration, ...rest) =>
  seq(
    field("argument", alias(declaration, $.declaration)),
    optional(choice(issue($, "valueRest"), ...rest)),
  );

const testName = ($) =>
  choice($._property_name, identifierAlias($, $.not_name));

const cutFeature = ($) => prec(1, field("name", escapedIdentifier($)));

const testStart = ($, name = testName($)) =>
  choice(
    $.unicode_range,
    name,
    $._cut_component,
    $._non_ident_atom,
    $.at_keyword,
    alias($.square, $.simple_block),
    $._curly_block,
  );

const testValue = ($) =>
  field("value", alias($.test_value, $.declaration_value));

function supportsArgument($, declaration, ...rest) {
  return testFunction(
    $,
    $.supports_open,
    behindProblems(
      $._typed_problem,
      choice(
        followedByRest(
          $,
          field(
            "argument",
            alias($.nested_supports_condition, $.supports_condition),
          ),
        ),
        testedDeclaration($, declaration, ...rest),
        issue($, "badTest"),
        issue($, "partialNameArgument"),
        beforeEnd($, "unfinishedTest"),
      ),
    ),
  );
}

function argumentRest($) {
  return choice(issue($, "argumentRest"), issue($, "partialWordArgument"));
}

function wordTest($, open, argument) {
  return testFunction(
    $,
    open,
    typedArgument($._typed_problem, argumentRest($), argument),
  );
}

const testedSelector = ($) =>
  field("argument", alias($.has_complex, $.complex_selector));

function extensionStart($, ...others) {
  return choice(testStart($), ";", ...others);
}

function extensionRules(name, contents, tail, ...others) {
  const block = `${name}_block`;
  return {
    [name]: ($) => choice($.function, alias($[block], $.simple_block)),
    [block]: ($) =>
      prec.dynamic(
        -1,
        seq(
          "(",
          optional(
            choice(
              $[contents],
              ...others.map((other) => $[other]),
              prec(
                -1,
                seq(choice(...lexicalProblems($, ")")), optional($[tail])),
              ),
              prec(
                1,
                seq(
                  choice($.function, alias($[block], $.simple_block)),
                  $[tail],
                ),
              ),
            ),
          ),
          $._round_close,
        ),
      ),
  };
}

function groupRule($, condition) {
  return seq("(", condition, optional(issue($, "groupRest")), $._round_close);
}

function featureFunctionRules(name, extension, feature, ...others) {
  const query = `${name}_query`;
  const single = `${name}_single`;
  const group = `${name}_group`;
  const atom = `${name}_feature`;
  const operand = `_${name}_operand`;
  const alone = ($) => alias($[single], $[query]);
  return {
    [`${name}_test`]: ($) =>
      testFunction(
        $,
        $[`${name}_open`],
        behindProblems(
          $._typed_problem,
          choice(
            followedByRest($, $[query]),
            followedByRest($, alone($), issue($, "partialComponent")),
            issue($, "partialFeature"),
            issue($, "badFeature"),
            ...others.map((other) => other($)),
          ),
        ),
      ),
    ...logicRules(query, "argument", operand),
    [operand]: ($) =>
      choice(
        alias($[group], $.simple_block),
        alias($[extension], $.general_enclosed),
      ),
    [single]: ($) => $[atom],
    [group]: ($) =>
      choice(seq("(", alone($), $._round_close), groupRule($, $[query])),
    [atom]: ($) => prec.dynamic(1, feature($)),
  };
}

function badCondition($, ...others) {
  return choice(
    $.identifier,
    $._cut_component,
    $.at_keyword,
    $.string,
    $.percentage,
    $._plain_atom,
    alias($.square, $.simple_block),
    ...others,
  );
}

function ifBranches($) {
  return seq(
    field("name", alias($.if_open, $.function_token)),
    choice(
      seq($._if_item, repeat($._next_if_item), optional(";")),
      issue($, "branchClose"),
      issue($, "conditionEnd"),
    ),
  );
}

const conditionRules = {
  partial_name: ($) => seq($._name_prefix, choice($._cut_token, $.url)),
  partial_word: ($) => seq($._word_prefix, $._cut_token),
  bad_query_component: ($) => badCondition($, ":"),
  bad_branch_component: ($) => badCondition($, ",", $._curly_block),
  extra_condition: ($) => choice($.function, alias($.round, $.simple_block)),
  unexpected_and: ($) => logicalOperator($, $.logic_and),
  unexpected_or: ($) => logicalOperator($, $.logic_or),
  separated_rest: ($) =>
    seq(choice(",", ";", $._curly_block), optional($._function_contents)),
  value_rest: ($) => prec(-1, $._value_rest),
  _lexical_problem: ($) => choice(...lexicalProblems($, ")")),
  _typed_problem: ($) =>
    choice($._lexical_problem, issue($, "partialComponent")),
  _query_problem: ($) =>
    choice($._lexical_problem, issue($, "partialQueryComment")),
  _argument_problem: ($) => choice($._query_problem, issue($, "badQuery")),
  _argument_extra: ($) =>
    choice(
      $._argument_problem,
      issue($, "extraCondition"),
      issue($, "partialOperator"),
    ),
  _argument_limit: ($) =>
    choice($._before_rule_body, $._before_semicolon, $._argument_boundary),

  _if_item: ($) => choice(field("branch", $.if_branch), issue($, "branchGap")),
  _next_if_item: ($) => seq(";", $._if_item),
  if_branch: ($) =>
    seq(
      $._branch_head,
      repeat($._branch_extra),
      choice(":", issue($, "branchColon"), issue($, "colonEnd")),
      optional(field("value", alias($.branch_value, $.declaration_value))),
    ),
  _branch_head: ($) =>
    choice(
      behindProblems(
        $._branch_start_problem,
        choice(
          field("condition", $.if_condition),
          field("keyword", identifierAlias($, $.branch_else)),
          issue($, "partialNameArgument"),
        ),
      ),
      issue($, "branchStart"),
    ),
  branch_value: ($) => argumentValue($, "valueComma"),
  _branch_start_problem: ($) =>
    choice($._typed_problem, issue($, "badBranchStart")),
  _branch_extra: ($) => choice($._query_problem, issue($, "partialOperator")),
  _branch_problem: ($) => choice($._query_problem, issue($, "badBranch")),
  _branch_limit: ($) =>
    choice($._before_colon, $._before_semicolon, $._at_parenthesis),
  ...logicRules("if_condition", "branch", "_if_operand"),
  ...logicRules("nested_if_condition", "argument", "_if_operand"),
  _if_operand: ($) =>
    choice(
      alias($.if_group, $.simple_block),
      alias($.if_media, $.function),
      alias($.if_supports, $.function),
      alias($.style_test, $.function),
      $.general_enclosed,
    ),
  if_group: ($) => groupRule($, alias($.nested_if_condition, $.if_condition)),
  if_media: ($) =>
    testFunction(
      $,
      $.media_open,
      choice(
        followedByRest(
          $,
          field("argument", alias($.media_argument, $.media_query)),
        ),
        issue($, "separatedRest"),
      ),
    ),
  if_supports: ($) => supportsArgument($, $.if_declaration),
  if_declaration: ($) =>
    prec.dynamic(
      1,
      seq(
        field("name", $._property_name),
        ":",
        choice(testValue($), issue($, "argumentClose"), issue($, "valueEnd")),
      ),
    ),

  ...logicRules("nested_supports_condition", "argument", "_supports_operand"),
  _supports_operand: ($) =>
    choice(
      alias($.supports_group, $.simple_block),
      alias($.selector_test, $.function),
      alias($.font_test, $.function),
      alias($.at_rule_test, $.function),
      $.general_enclosed,
    ),
  supports_group: ($) =>
    choice(
      groupRule($, alias($.nested_supports_condition, $.supports_condition)),
      seq(
        "(",
        choice(
          alias($.test_declaration, $.declaration),
          field("reference", restrictedName($, $.condition_name)),
        ),
        $._round_close,
      ),
    ),
  test_declaration: ($) =>
    prec.dynamic(
      1,
      seq(
        field("name", $._property_name),
        ":",
        optional(testValue($)),
        optional(field("priority", alias($.test_important, $.important))),
      ),
    ),
  test_important: ($) =>
    seq(alias($._test_bang, "!"), field("name", $.identifier)),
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
  font_test: ($) =>
    choice(
      wordTest($, $.font_tech_open, $._font_tech_argument),
      wordTest($, $.font_format_open, $._font_format_argument),
    ),
  _font_tech_argument: ($) =>
    field("argument", identifierAlias($, $.font_tech)),
  _font_format_argument: ($) =>
    prec(
      1,
      field("argument", choice(identifierAlias($, $.font_format), $.string)),
    ),
  at_rule_test: ($) => wordTest($, $.at_rule_open, $._at_rule_argument),
  _at_rule_argument: ($) => prec(1, field("argument", $.at_keyword)),
  style_test: ($) =>
    testFunction(
      $,
      $.style_open,
      behindProblems(
        $._typed_problem,
        choice(
          followedByRest($, $.style_query),
          alias($.style_single, $.style_query),
          issue($, "badStyle"),
          issue($, "partialFeature"),
          beforeEnd($, "unfinishedStyle"),
        ),
      ),
    ),
  ...logicRules("style_query", "argument", "_style_operand", {
    extraFirst: false,
  }),
  _style_operand: ($) =>
    prec(
      -3,
      choice(
        alias($.style_group, $.simple_block),
        alias($.style_extension, $.general_enclosed),
      ),
    ),
  style_single: ($) => $.style_feature,
  style_group: ($) =>
    choice(
      seq("(", alias($.style_single, $.style_query), $._round_close),
      groupRule($, $.style_query),
    ),
  style_feature: ($) => {
    const value = testValue($);
    const operand = prec.right(
      choice(
        seq(value, optional($._style_tail)),
        missingOperand($),
        $._style_tail,
      ),
    );
    const plain = seq(":", optional(value), optional($._style_tail));
    return prec.dynamic(
      1,
      choice(
        seq(
          field("name", restrictedName($, $.style_name)),
          optional(
            choice(
              plain,
              $._style_tail,
              seq(
                repeat1($._query_problem),
                optional(
                  choice(seq($._before_colon, plain), issue($, "featureRest")),
                ),
              ),
            ),
          ),
        ),
        rangeTest(
          $,
          field("value", alias($.style_start, $.declaration_value)),
          value,
          operand,
          operand,
        ),
      ),
    );
  },
  _style_tail: ($) => choice($._extra_style_terms, issue($, "styleRest")),
  _extra_style_terms: ($) =>
    prec.right(
      seq(repeat1($._extra_style_term), optional(issue($, "styleRest"))),
    ),
  _extra_style_term: ($) =>
    seq(issue($, "extraComparison"), optional(testValue($))),
  extra_comparison: ($) => prec(-1, anyComparison($)),
  style_start: ($) =>
    seq(choice(testStart($), $._style_block), optional($._test_parts)),
  unfinished_style: ($) =>
    prec(
      1,
      choice(
        seq(testStart($), optional($._test_parts)),
        seq($._style_block, $._test_parts),
      ),
    ),
  _style_block: ($) =>
    choice(
      $.function,
      alias($.style_group, $.simple_block),
      alias($.style_extension_block, $.simple_block),
    ),
  style_extension: ($) =>
    prec(
      -3,
      choice($.function, alias($.style_extension_block, $.simple_block)),
    ),
  style_extension_block: ($) =>
    prec.dynamic(
      -1,
      seq(
        "(",
        optional(
          choice(
            $._style_contents,
            prec(
              1,
              seq(
                identifierAlias($, $.style_name),
                ":",
                optional($._test_parts),
                $._value_rest,
              ),
            ),
            prec(
              -1,
              seq(choice(...lexicalProblems($, ")")), optional($._test_tail)),
            ),
          ),
        ),
        $._round_close,
      ),
    ),
  style_contents: ($) => $._style_contents,
  _style_contents: ($) =>
    prec(
      -1,
      choice(
        seq(testStart($), optional($._test_parts), optional($._value_rest)),
        seq(
          choice(";", alias("!", $.delimiter)),
          optional($._function_contents),
        ),
        seq(
          $._style_block,
          choice(seq($._test_parts, optional($._value_rest)), $._value_rest),
        ),
      ),
    ),
  _value_rest: ($) =>
    prec.right(
      seq(choice(";", alias("!", $.delimiter)), optional($._function_contents)),
    ),
  test_value: ($) => $._test_parts,
  _test_parts: ($) => repeat1($._test_part),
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

  ...logicRules("nested_media_condition", "argument", "_media_operand"),
  ...logicRules("nested_media_without_or", "argument", "_media_operand", {
    allowOr: false,
  }),
  ...mediaQueryRules(
    "media_argument",
    "argument",
    "nested_media_condition",
    "nested_media_without_or",
  ),
  _media_operand: ($) =>
    choice(
      $.media_feature,
      alias($.media_group, $.simple_block),
      alias($.media_extension, $.general_enclosed),
    ),
  media_group: ($) =>
    groupRule($, alias($.nested_media_condition, $.media_condition)),
  media_feature: ($) =>
    prec.dynamic(
      1,
      seq("(", choice($._media_test, $._misplaced_extension), $._round_close),
    ),
  _feature_test: ($) => {
    const name = field("name", $.identifier);
    const tested = field("name", testName($));
    const missing = missingOperand($);
    const value = choice($._feature_value, missing);
    return choice(
      tested,
      cutFeature($),
      comparedFeature($, tested, value),
      rangeTest(
        $,
        field("value", numericValue($)),
        name,
        choice(name, cutFeature($), missing),
        value,
      ),
    );
  },
  _feature_value: ($) =>
    field(
      "value",
      choice(numericValue($), $.identifier, prec(1, escapedIdentifier($))),
    ),
  _media_test: ($) =>
    choice($._feature_test, field("name", restrictedName($, $.dashed_name))),
  _misplaced_extension: ($) => {
    const name = issue($, "badExtension");
    const rest = issue($, "featureRest");
    const value = choice(
      typedArgument($._query_problem, rest, $._feature_value),
      missingOperand($),
    );
    return choice(
      comparedFeature($, name, value),
      rangeTest(
        $,
        field("value", numericValue($)),
        name,
        seq(name, repeat($._query_problem), optional(rest)),
        value,
      ),
    );
  },
  bad_extension: ($) => field("name", identifierAlias($, $.dashed_name)),
  _property_name: ($) =>
    choice($.identifier, identifierAlias($, $.not_property)),
  ratio: ($) => {
    const number = choice($.number, alias($.math_function, $.function));
    return seq(field("numerator", number), "/", field("denominator", number));
  },

  ...extensionRules("general_enclosed", "_extension_contents", "_test_tail"),
  ...extensionRules("feature_extension", "_feature_contents", "_feature_tail"),
  ...extensionRules(
    "media_extension",
    "_feature_contents",
    "_feature_tail",
    "_custom_contents",
  ),
  test_contents: ($) =>
    prec(
      -1,
      seq(choice(testStart($, $._property_name), ";"), optional($._test_tail)),
    ),
  unfinished_test: ($) =>
    prec(1, seq($._property_name, optional($._partial_comment))),
  unfinished_range: ($) =>
    prec(1, seq(numericValue($), optional($._partial_comment))),
  _extension_contents: ($) =>
    prec(-1, seq(extensionStart($), optional($._test_tail))),
  _feature_contents: ($) =>
    prec(
      -1,
      seq(
        extensionStart($, alias($.math_function, $.function)),
        optional($._feature_tail),
      ),
    ),
  _custom_contents: ($) =>
    prec(-1, seq(identifierAlias($, $.dashed_name), repeat1($._feature_part))),
  _test_tail: ($) => {
    const next = seq(
      choice(
        ";",
        alias(choice("<", ">", "<=", ">=", "=", "/", "!"), $.delimiter),
        splitDelimiters($),
      ),
      optional($._test_parts),
    );
    return prec.right(
      -1,
      seq(
        optional(":"),
        choice(seq($._test_parts, repeat(next)), repeat1(next)),
      ),
    );
  },
  // Early reduction prevents subtree reuse after edits.
  _feature_tail: ($) => {
    const comparator = choice(
      alias(choice("<", ">", "<=", ">=", "="), $.delimiter),
      splitDelimiters($),
    );
    const number = choice($.number, alias($.math_function, $.function));
    const rest = repeat($._feature_part);
    return choice(
      prec.right(
        -1,
        choice(
          seq(comparator, $.identifier, comparator, rest),
          seq(optional(choice(":", comparator)), repeat1($._feature_part)),
        ),
      ),
      seq(alias("/", $.delimiter), number, rest),
    );
  },
  _feature_part: ($) => {
    const number = choice($.number, alias($.math_function, $.function));
    return prec.right(
      -1,
      choice(
        $._extension_part,
        seq(number, optional(seq(alias("/", $.delimiter), optional(number)))),
      ),
    );
  },
  _extension_part: ($) =>
    prec(
      -2,
      choice(
        $._inner_component,
        componentWithIssue($, ")"),
        alias(choice("<", ">", "<=", ">=", "=", "/", "!"), $.delimiter),
        splitDelimiters($),
      ),
    ),
};

function singleConditionRules(name, condition) {
  const item = `_${name}_item`;
  const extra = `_${name}_extra`;
  return {
    [`${name}_prelude`]: ($) =>
      choice(seq($[item], repeat($[extra])), repeat1($[extra])),
    [item]: ($) =>
      behindProblems(
        $._prelude_problem,
        choice($[condition], issue($, "partialOperand")),
      ),
    [extra]: ($) => seq(issue($, "badQueryComma"), optional($[item])),
  };
}

const conditionalAtRules = {
  _prelude_brace: ($) => seq($._at_right_brace, issue($, "strayBrace")),
  _prelude_gap: ($) =>
    choice(...preludeProblems($), issue($, "partialQueryComment")),
  _prelude_problem: ($) => choice($._prelude_gap, issue($, "badQuery")),
  _prelude_junk: ($) =>
    choice(
      issue($, "badQuery"),
      issue($, "extraCondition"),
      issue($, "partialOperator"),
    ),
  _prelude_extra: ($) => choice($._prelude_gap, $._prelude_junk),
  _item_tail: ($) => repeat1($._prelude_extra),
  _name_junk: ($) => choice($._prelude_junk, issue($, "badQueryComma")),
  _name_tail: ($) => repeat1(choice($._prelude_gap, $._name_junk)),
  _statement_limit: ($) => choice($._before_semicolon, $._at_right_brace),
  _prelude_limit: ($) => choice($._before_rule_body, $._statement_limit),
  _query_limit: ($) => choice($._prelude_limit, $._before_comma),
  _condition_head: ($) =>
    choice(
      typedHead($, $.when_keyword, "when"),
      optionalHead($, $.media_keyword, "media"),
      typedHead($, $.container_keyword, "container"),
      typedHead($, $.supports_keyword, "supports"),
    ),
  _definition_head: ($) => typedHead($, $.supports_condition_keyword, "dashed"),
  _else_head: ($) => optionalHead($, $.else_keyword, "when"),
  top_unclosed_else: ($) => seq($._else_head, missingBody($, true)),
  unclosed_else: ($) => seq($._else_head, missingBody($, false)),
  _unclosed_condition: ($) => choice($._condition_head, $._definition_head),
  unclosed_condition: ($) => seq($._unclosed_condition, missingBody($, false)),
  unexpected_block: ($) => field("body", alias($.generic_block, $.block)),

  ...singleConditionRules("when", "when_condition"),
  ...logicRules("when_condition", "prelude", "_when_operand"),
  ...logicRules("nested_when_condition", "argument", "_when_operand"),
  _when_operand: ($) =>
    choice(
      alias($.when_group, $.simple_block),
      alias($.when_media, $.function),
      alias($.when_supports, $.function),
      $.general_enclosed,
    ),
  when_group: ($) =>
    groupRule($, alias($.nested_when_condition, $.when_condition)),
  when_media: ($) =>
    testFunction(
      $,
      $.media_open,
      behindProblems(
        $._typed_problem,
        choice(
          followedByRest(
            $,
            field("argument", alias($.when_feature, $.media_feature)),
            issue($, "partialComponent"),
          ),
          field("argument", alias($.when_extension, $.media_feature)),
          issue($, "badMediaFeature"),
          issue($, "badTestStart"),
          issue($, "partialFeature"),
          beforeEnd($, "unfinishedRange"),
        ),
      ),
    ),
  when_feature: ($) => prec.dynamic(1, $._media_test),
  when_extension: ($) => $._misplaced_extension,
  when_supports: ($) =>
    testFunction(
      $,
      $.supports_open,
      behindProblems(
        $._typed_problem,
        choice(
          testedDeclaration($, $.test_declaration, issue($, "partialPriority")),
          issue($, "badTest"),
          issue($, "badTestStart"),
          issue($, "partialNameArgument"),
          beforeEnd($, "unfinishedTest"),
        ),
      ),
    ),
  nested_test_contents: ($) =>
    seq(
      choice(alias($.round, $.simple_block), $.function),
      optional($._test_tail),
    ),
  feature_contents: ($) => $._feature_contents,
  media_contents: ($) => choice($._feature_contents, $._custom_contents),

  ...singleConditionRules("supports", "supports_condition"),
  ...logicRules("supports_condition", "prelude", "_supports_operand"),
  _custom_media_head: ($) =>
    typedHead($, $.custom_media_keyword, "custom_media"),
  custom_media_prelude: ($) =>
    behindProblems(
      $._prelude_gap,
      seq(
        choice(field("name", restrictedName($, $.dashed_name)), $._name_junk),
        optional(
          choice(
            seq(
              field("value", identifierAlias($, $.media_boolean)),
              optional($._name_tail),
            ),
            $.media_query_list,
          ),
        ),
      ),
    ),

  ...listRules("container_prelude", ($) => $.container_condition),
  container_condition: ($) =>
    behindProblems(
      prec(1, $._prelude_gap),
      choice(
        seq(
          field("name", restrictedName($, $.container_name)),
          optional($._container_item),
        ),
        $._container_item,
      ),
    ),
  _container_item: ($) =>
    behindProblems(
      $._prelude_problem,
      choice(field("query", $.container_query), issue($, "partialOperand")),
    ),
  ...logicRules("container_query", "prelude", "_container_operand"),
  ...logicRules("nested_container_query", "argument", "_container_operand"),
  _container_operand: ($) =>
    choice(
      $.size_feature,
      alias($.container_group, $.simple_block),
      alias($.style_test, $.function),
      alias($.scroll_state_test, $.function),
      alias($.anchored_test, $.function),
      alias($.feature_extension, $.general_enclosed),
    ),
  container_group: ($) =>
    groupRule($, alias($.nested_container_query, $.container_query)),
  size_feature: ($) =>
    prec.dynamic(1, seq("(", $._feature_test, $._round_close)),
  ...featureFunctionRules(
    "scroll_state",
    "feature_extension",
    ($) => $._feature_test,
    ($) => beforeEnd($, "unfinishedRange"),
  ),
  ...featureFunctionRules("anchored", "feature_extension", ($) =>
    choice(
      cutFeature($),
      seq(
        field("name", testName($)),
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
  ),
  anchor_option: ($) => {
    const words = repeat1(prec(-2, $.identifier));
    const cut = prec(1, escapedIdentifier($));
    return choice(words, seq(optional(words), cut));
  },

  media_prelude: ($) => $.media_query_list,
  ...listRules("media_query_list", ($) => $.media_query),
  ...mediaQueryRules(
    "media_query",
    "prelude",
    "media_condition",
    "media_without_or",
  ),
  ...logicRules("media_condition", "prelude", "_media_operand"),
  ...logicRules("media_without_or", "prelude", "_media_operand", {
    allowOr: false,
  }),
};

function functionName($, open) {
  return field("name", alias(open, $.function_token));
}

function extraArguments($) {
  return optional(issue($, "extraArgument"));
}

function valueRest($) {
  return choice(issue($, "badArgumentValue"), issue($, "partialWordArgument"));
}

function valueArgument($, argument) {
  return typedArgument($._typed_problem, valueRest($), argument);
}

function argumentValue($, separator) {
  const cut = choice(issue($, "valueBang"), issue($, separator));
  return behindProblems(
    $._lexical_problem,
    choice(
      seq(
        $._wrapped_block,
        repeat(choice(issue($, "extraValuePart"), cut, $._lexical_problem)),
      ),
      nodesAndIssues1(
        $._value_atom,
        choice(cut, issue($, "valueBlock"), componentWithIssue($, ")")),
        choice(cut, $._cut_component),
      ),
    ),
  );
}

function nextArgument($, value, missing) {
  return seq(
    ",",
    choice(
      seq(choice(value, issue($, "listComma")), extraArguments($)),
      missing,
    ),
  );
}

function valueTerm($) {
  return choice(
    seq(
      $._term_ok,
      choice(
        $._component,
        alias($.math_function, $.function),
        alias($.link_parameter, $.function),
        $._wrapped_block,
        escapedIdentifier($),
        escapedHash($),
      ),
    ),
    seq(
      $._term_any,
      choice(
        $._component,
        $._curly_block,
        ...cutComponents($),
        issue($, "invalidEscape"),
      ),
    ),
    alias($.value_function, $.function),
    alias($.line_names, $.simple_block),
  );
}

function valueComponents($, term, invalid, closing) {
  return choice(
    term,
    seq($._term_comma, ","),
    seq($._term_slash, field("operator", "/")),
    seq($._term_recovery, componentWithIssue($, closing)),
    issue($, "partialTerm"),
    issue($, "termGap"),
    issue($, invalid),
  );
}

function nestedValue($, part) {
  return seq(repeat(part), optional(issue($, "termEnd")));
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
  partial_term: ($) => seq($._term_partial, $._cut_token),
  partial_number: ($) => seq($._number_prefix, $._cut_token),
  _cut_token: ($) =>
    prec.right(
      choice(
        identifierToken($),
        $.hash,
        escapedHash($),
        seq(
          choice($.number, $.dimension, escapedDimension($), $.delimiter),
          optional(choice($.delimiter, alias($._final_plus, $.delimiter))),
        ),
      ),
    ),
  line_names: ($) =>
    seq(
      $._term_lines,
      "[",
      repeat(
        choice(
          field("name", restrictedName($, $.line_name)),
          issue($, "extraValuePart"),
          issue($, "partialWordArgument"),
          issue($, "partialComponent"),
          issue($, "valueComma"),
          issue($, "valueSemicolon"),
          ...lexicalProblems($, "]"),
        ),
      ),
      $._square_close,
    ),
  _value_atom: ($) =>
    choice(
      $.unicode_range,
      $.at_keyword,
      $.identifier,
      $.string,
      $._non_range_atom,
      $.function,
      $.simple_block,
    ),
  _bang: () => "!",
  _comma: () => ",",
  extra_value_part: ($) =>
    choice($._value_atom, $._curly_block, $._cut_component),
  argument_value: ($) => $._argument_value,
  _argument_value: ($) => argumentValue($, "valueSemicolon"),
  _fallback_value: ($) => {
    const cut = choice(issue($, "valueBang"), issue($, "valueSemicolon"));
    const node = choice($._value_atom, ",", $._curly_block);
    return behindProblems(
      $._lexical_problem,
      choice(
        seq(
          $._wrapped_block,
          repeat(choice(issue($, "extraValuePart"), cut, $._lexical_problem)),
          extraArguments($),
        ),
        seq(
          choice($._value_atom, ",", cut, $._cut_component),
          nodesBeforeIssues(node, choice(cut, componentWithIssue($, ")"))),
        ),
      ),
    );
  },
  _wrapped_block: ($) => alias($.wrapped, $.simple_block),
  wrapped: ($) =>
    seq(
      "{",
      nodesAndIssues(
        choice($._value_atom, ",", $._curly_block),
        choice(
          issue($, "valueBang"),
          issue($, "valueSemicolon"),
          componentWithIssue($, "}"),
        ),
      ),
      choice("}", unclosed($, "brace")),
    ),
  typed_declaration: ($) => matchedDeclaration($, $.typed_name),
  value_function: ($) =>
    seq(
      $._term_call,
      field("name", $.function_token),
      nestedValue($, $._function_part),
      $._term_end,
      $._function_close,
    ),
  _function_part: ($) =>
    valueComponents(
      $,
      field(
        "argument",
        choice(
          valueTerm($),
          seq($._term_sum, $.calc_sum),
          alias($.value_block, $.simple_block),
        ),
      ),
      "invalidNestedTerm",
      ")",
    ),
  value_block: ($) =>
    seq(
      $._term_block,
      "{",
      nestedValue($, $._block_part),
      $._term_block_end,
      choice("}", unclosed($, "brace")),
    ),
  _block_part: ($) =>
    valueComponents($, valueTerm($), "invalidNestedTerm", "}"),
  invalid_nested_term: ($) =>
    seq($._term_bad, choice($._inner_component, $._component_with_issue)),
  link_parameter: ($) =>
    seq(functionName($, $.param_open), $._link_arguments, $._function_close),
  _link_arguments: ($) =>
    choice(seq($._link_reference, optional($._link_value)), missingRest($)),
  _link_reference: ($) =>
    choice(
      valueArgument($, field("reference", restrictedName($, $.dashed_name))),
      issue($, "listComma"),
    ),
  _link_value: ($) =>
    nextArgument(
      $,
      field("value", alias($.argument_value, $.declaration_value)),
      missingRest($),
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

function namePrelude($, name) {
  return behindProblems(
    $._prelude_gap,
    seq(choice(name, $._name_junk), optional($._name_tail)),
  );
}

function listedName($, name) {
  return behindProblems(
    $._prelude_gap,
    seq(choice(name, $._prelude_junk), optional($._item_tail)),
  );
}

function quotedOperator($, marker, literal) {
  return seq(marker, choice(literal, ...escapes($)));
}

// Optional parts keep the closing quote valid as a scanner signal.
const syntaxStrings = {
  syntax_string: ($) => {
    const contents = optional(
      field("definition", alias($.quoted_definition, $.syntax_definition)),
    );
    return choice(
      closeString($, seq("'", contents), alias($._syntax_single_close, "'")),
      closeString($, seq('"', contents), alias($._syntax_double_close, '"')),
    );
  },
  quoted_definition: ($) =>
    choice(
      repeat1($._quoted_gap),
      seq(
        repeat($._quoted_gap),
        choice(
          seq(
            quotedOperator($, $._syntax_star, "*"),
            repeat(choice($._quoted_gap, $._bad_quoted_part)),
          ),
          seq(
            $._quoted_part,
            repeat(
              choice($._quoted_gap, $._bad_quoted_part, $._next_quoted_part),
            ),
          ),
        ),
      ),
    ),
  _quoted_gap: ($) =>
    choice(
      $.escape,
      seq($._syntax_space, choice(...escapes($))),
      issue($, "encoding"),
    ),
  _bad_quoted_part: ($) =>
    choice(issue($, "syntaxText"), issue($, "partialSyntaxText")),
  _quoted_part: ($) =>
    choice(
      alias($.quoted_component, $.syntax_component),
      issue($, "syntaxGap"),
      issue($, "termEnd"),
      $._bad_quoted_part,
    ),
  _next_quoted_part: ($) =>
    prec.right(
      seq(
        field("operator", quotedOperator($, $._syntax_pipe, "|")),
        repeat($._quoted_gap),
        optional($._quoted_part),
      ),
    ),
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
        choice(
          $._syntax_end,
          seq(
            repeat(seq($._syntax_word_escape, $.escape)),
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
      $._syntax_end,
    ),
  _invalid_syntax_text: ($) =>
    choice(seq($._syntax_bad, $._syntax_text), $._syntax_text_escape),
  _partial_syntax_text: ($) =>
    prec.right(
      seq(
        $._word_prefix,
        repeat1(choice($._syntax_text, $._syntax_text_escape)),
      ),
    ),
  _syntax_text: ($) => alias($.syntax_text, $.string_content),
  syntax_text: ($) =>
    seq(
      $._syntax_invalid_word,
      repeat($._syntax_quote),
      optional($._syntax_end),
    ),
  _syntax_text_escape: ($) => seq($._syntax_bad_escape, choice(...escapes($))),
};

const specialHeads = {
  function: ($) => typedHead($, $.function_keyword, "function"),
  registration: ($) => typedHead($, $.property_keyword, "property"),
  keyframes: ($) => typedHead($, $.keyframes_keyword, "keyframes"),
  counter: ($) => typedHead($, $.counter_keyword, "counter"),
  profile: ($) => typedHead($, $.profile_keyword, "profile"),
  palette: ($) => typedHead($, $.palette_keyword, "dashed"),
  environment: ($) => typedHead($, $.environment_keyword, "dashed"),
  features: ($) => typedHead($, $.features_keyword, "families"),
  position: ($) => typedHead($, $.position_keyword, "dashed"),
  page: ($) => optionalHead($, $.page_keyword, "page"),
  face: ($) => plainHead($, $.font_face_keyword),
  viewport: ($) => plainHead($, $.viewport_keyword),
  view: ($) => plainHead($, $.view_keyword),
};
const specialNames = Object.keys(specialHeads);

function namedBlock(name, declaration, ...allowed) {
  return {
    [`${name}_block`]: ($) => closeBlock($, $[`_open_${name}`]),
    [`_open_${name}`]: ($) =>
      descriptorBlock($, declaration($), ...allowed.map((item) => item($))),
  };
}

function descriptorRules(kind) {
  const declaration = `${kind}_descriptor_declaration`;
  const others = {
    page: propertyDeclaration,
    registration: descriptorDeclaration,
  };
  const other = others[kind] ?? anyDeclaration;
  const localRules = { features: "feature_rule", page: "margin_rule" };
  const rule = localRules[kind];
  return {
    ...namedBlock(
      kind,
      ($) => choice(other($), alias($[declaration], $.declaration)),
      ...(rule
        ? [
            ($) => alias($[rule], $.at_rule),
            ($) => cutRule($, $[`_${rule}_prefix`]),
          ]
        : []),
    ),
    [declaration]: ($) => matchedDeclaration($, $[`${kind}_descriptor`]),
  };
}

function rangeParts($) {
  return seq($._range_part, repeat($._next_range_part));
}

function rangeOrIssue($) {
  return seq(
    choice(
      $.unicode_range,
      issue($, "badRange"),
      issue($, "partialRange"),
      issue($, "partialComponent"),
    ),
    repeat($._extra_range),
  );
}

const rangeRules = {
  _range_declaration_start: ($) =>
    seq(
      optional($._declaration_start),
      field("name", identifierAlias($, $.range_descriptor)),
      declarationSeparator($),
    ),
  _range_declaration: ($) =>
    seq(
      $._range_declaration_start,
      $._range_start,
      field("value", alias($.range_list, $.declaration_value)),
    ),
  range_list: ($) =>
    seq(optional(seq(rangeParts($), optional($._value_gap))), rangeOrIssue($)),
  open_range_list: ($) =>
    seq(
      choice(
        $._empty_value,
        seq(
          $._range_start,
          rangeParts($),
          optional($._value_tail),
          $._bounded_end,
        ),
      ),
      choice(issue($, "missingValue"), issue($, "valueEnd")),
    ),
  _range_part: ($) =>
    choice(
      ...lexicalProblems($),
      seq(
        choice(
          issue($, "listComma"),
          seq(rangeOrIssue($), optional($._value_gap)),
        ),
        ",",
      ),
    ),
  _next_range_part: ($) => seq(optional($._value_gap), $._range_part),
  _extra_range: ($) =>
    seq(
      optional($._value_gap),
      choice(
        ...lexicalProblems($),
        issue($, "extraOperand"),
        issue($, "partialRange"),
        issue($, "partialComponent"),
      ),
    ),
  bad_range: ($) =>
    choice($.identifier, $.string, $._non_range_component, $._cut_component),
  partial_range: ($) =>
    prec.right(
      seq(
        $._range_prefix,
        choice(
          seq(identifierToken($), optional($.delimiter)),
          seq($.unicode_range, $.delimiter),
        ),
      ),
    ),
};

const dedicatedRules = {
  _local_rule: ($) =>
    choice(alias($.margin_rule, $.at_rule), alias($.feature_rule, $.at_rule)),
  _top_local_rule: ($) => alias($.top_local_rule, $.at_rule),
  top_local_rule: ($) => choice(marginRule($, true), featureRule($, true)),
  ...Object.fromEntries(
    specialNames.map((name) => [`_${name}_head`, specialHeads[name]]),
  ),
  special_rule: ($) =>
    choice(
      ...specialNames.map((name) =>
        seq(
          $[`_${name}_head`],
          field("body", alias($[`${name}_block`], $.block)),
        ),
      ),
    ),
  _special_head: ($) =>
    choice(...specialNames.map((name) => $[`_${name}_head`])),
  keyframes_prelude: ($) =>
    prec(
      1,
      namePrelude(
        $,
        field("name", choice(restrictedName($, $.keyframes_name), $.string)),
      ),
    ),
  counter_prelude: ($) =>
    namePrelude($, field("name", restrictedName($, $.counter_name))),
  profile_prelude: ($) =>
    namePrelude(
      $,
      field(
        "name",
        choice(
          restrictedName($, $.dashed_name),
          identifierAlias($, $.device_cmyk),
        ),
      ),
    ),
  dashed_prelude: ($) =>
    namePrelude($, field("name", restrictedName($, $.dashed_name))),
  property_prelude: ($) =>
    namePrelude($, field("name", restrictedName($, $.variable_name))),
  ...listRules("families_prelude", ($) =>
    listedName($, field("name", $.family_name)),
  ),
  family_name: ($) => {
    const word = restrictedName($, $.family_word);
    return prec.right(
      choice(
        prec(1, $.string),
        seq(word, repeat(choice(word, $._prelude_gap))),
      ),
    );
  },
  ...Object.assign({}, ...descriptorKinds.map(descriptorRules)),
  ...rangeRules,
  partial_block_priority: ($) => partialPriority($),
  ...namedBlock("property", propertyDeclaration),
  ...namedBlock("frame_properties", ($) =>
    restrictedDeclaration($, "frameDeclaration"),
  ),
  ...namedBlock("position", ($) =>
    restrictedDeclaration($, "positionDeclaration"),
  ),
  _blocked_frame: ($) => seq($._frame_mark, anyDeclaration($)),
  _blocked_position: ($) => seq($._position_mark, anyDeclaration($)),
  _cut_declaration: ($) => alias($.cut_declaration, $.declaration),
  cut_declaration: ($) =>
    seq(
      $._word_prefix,
      field("name", identifierToken($)),
      issue($, "colonEnd"),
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
  keyframe_selector_list: ($) =>
    seq(
      choice($._frame_item, issue($, "frameComma")),
      repeat($._next_frame_item),
    ),
  _next_frame_item: ($) => seq(",", choice($._frame_item, missingFrame($))),
  _frame_item: ($) =>
    behindProblems(
      $._frame_gap,
      seq(
        choice($.keyframe_selector, $._bad_frame),
        repeat(choice($._frame_gap, issue($, "badFrame"))),
      ),
    ),
  _frame_gap: ($) =>
    choice(...lexicalProblems($, "}"), issue($, "partialFrameComment")),
  _bad_frame: ($) => choice(issue($, "badFrame"), issue($, "partialFrame")),
  keyframe_selector: ($) =>
    choice(
      field("keyword", identifierAlias($, $.frame_word)),
      field("offset", $.percentage),
      seq(
        field("range", identifierAlias($, $.timeline_range)),
        behindProblems(
          $._frame_gap,
          choice(field("offset", $.percentage), $._bad_frame, missingFrame($)),
        ),
      ),
    ),
  invalid_frame: ($) =>
    prec(-1, badCondition($, ":", $.function, alias($.round, $.simple_block))),
  partial_frame: ($) =>
    seq(choice($._word_prefix, $._percentage_prefix), $._cut_token),
  feature_rule: ($) => featureRule($, false),
  _margin_head: ($) => plainHead($, $.margin_keyword),
  _single_index_head: ($) => plainHead($, $.single_index_keyword),
  _variants_head: ($) => plainHead($, $.variants_keyword),
  _styleset_head: ($) => plainHead($, $.styleset_keyword),
  page_prelude: ($) => $.page_selector_list,
  ...listRules("page_selector_list", ($) => listedName($, $.page_selector)),
  page_selector: ($) => {
    const pseudo = alias($.page_class, $.pseudo_class_selector);
    return prec.right(
      seq(
        choice(field("name", restrictedName($, $.page_name)), pseudo),
        repeat(choice(pseudo, issue($, "pageGap"), $._prelude_gap)),
      ),
    );
  },
  page_class: ($) =>
    prec(
      1,
      seq(
        ":",
        choice(
          behindProblems(
            choice(issue($, "pageSpace"), $._prelude_gap),
            choice(
              field("name", identifierAlias($, $.page_pseudo)),
              $._page_nth,
              $._prelude_junk,
            ),
          ),
          issue($, "queryBoundary"),
          issue($, "preludeEnd"),
        ),
      ),
    ),
  _page_nth: ($) =>
    seq(
      pseudoFunction(
        $,
        $.page_nth_open,
        choice($._nth_child_formula, seq($._nth_child_of, $._page_group)),
      ),
      $._function_close,
    ),
  _page_group: ($) =>
    singleArgument($, field("of", restrictedName($, $.environment_name))),
  margin_rule: ($) => marginRule($, false),
};

function missingFrame($) {
  return choice(issue($, "missingFrame"), issue($, "frameEnd"));
}

function localRule($, name, body, stylesheet) {
  return seq(
    $[`_${name}_head`],
    choice(field("body", alias(body, $.block)), missingBody($, stylesheet)),
  );
}

function marginRule($, stylesheet) {
  return localRule($, "margin", $.property_block, stylesheet);
}

function featureRule($, stylesheet) {
  return choice(
    localRule($, "single_index", $.single_index_block, stylesheet),
    localRule($, "variants", $.variants_block, stylesheet),
    localRule($, "styleset", $.styleset_block, stylesheet),
  );
}

const registrationRules = {
  _descriptor_at_rule: ($) =>
    choice(
      alias($.group_other, $.at_rule),
      alias($.group_condition, $.at_rule),
      alias($.group_else, $.at_rule),
      alias($.unclosed_else, $.at_rule),
      alias($.unclosed_condition, $.at_rule),
      $._nested_rule,
      $._nested_order,
    ),
  function_prelude: ($) =>
    behindProblems(
      $._prelude_gap,
      seq(
        choice(
          field("signature", alias($.signature, $.function)),
          $._name_junk,
        ),
        optional($._name_tail),
        optional($._return_type),
      ),
    ),
  _return_type: ($) =>
    seq(
      field("keyword", identifierAlias($, $.returns)),
      choice(
        behindProblems(
          $._prelude_gap,
          seq(
            choice(
              field("returns", $._css_type),
              beforeEnd($, "partialReturnType"),
              $._name_junk,
            ),
            optional($._name_tail),
          ),
        ),
        issue($, "preludeLimit"),
        issue($, "preludeEnd"),
      ),
    ),
  signature: ($) => {
    const parameter = field("parameter", $.function_parameter);
    return seq(
      field("name", alias($.signature_open, $.function_token)),
      optional(
        seq(
          choice(parameter, issue($, "listComma")),
          repeat($._next_parameter),
        ),
      ),
      $._function_close,
    );
  },
  _next_parameter: ($) =>
    seq(
      ",",
      choice(field("parameter", $.function_parameter), missingArgument($)),
    ),
  function_parameter: ($) =>
    behindProblems(
      $._typed_problem,
      seq(
        choice(
          seq(
            choice(
              field("name", restrictedName($, $.variable_name)),
              $._parameter_junk,
            ),
            optional($._parameter_tail),
            optional(
              choice(
                seq(field("type", $._css_type), optional($._parameter_tail)),
                beforeEnd($, "partialSyntaxType"),
              ),
            ),
          ),
          issue($, "parameterColon"),
        ),
        optional($._parameter_default),
      ),
    ),
  _parameter_junk: ($) =>
    choice(issue($, "badParameter"), issue($, "partialWordArgument")),
  _parameter_tail: ($) => repeat1(choice($._typed_problem, $._parameter_junk)),
  _parameter_default: ($) =>
    seq(
      ":",
      choice(
        field("default", alias($.argument_value, $.declaration_value)),
        missingArgument($),
      ),
    ),
  _css_type: ($) =>
    choice($.syntax_component, alias($.type_function, $.function)),
  type_function: ($) =>
    testFunction(
      $,
      $.type_function_open,
      typedArgument(
        $._typed_problem,
        argumentRest($),
        field("argument", $.syntax_definition),
      ),
    ),
  invalid_parameter: ($) =>
    badCondition(
      $,
      $.function,
      alias($.round, $.simple_block),
      $._curly_block,
      ";",
    ),
};

function layerNameRules(name, gap, limit) {
  const next = `_next_${name}_part`;
  return {
    [name]: ($) =>
      prec.right(
        seq(
          choice($._layer_segment, issue($, "layerStart")),
          repeat(choice($[gap], $[next])),
          optional($._layer_end),
        ),
      ),
    [next]: ($) =>
      seq(
        $._layer_separator,
        choice(
          behindProblems(
            choice($[gap], issue($, "layerSpace")),
            choice($._layer_segment, $._layer_junk),
          ),
          issue($, limit),
          issue($, "preludeEnd"),
        ),
      ),
  };
}

const layerRules = {
  layers_prelude: ($) =>
    seq(choice($._layer_item, issue($, "queryComma")), repeat($._next_layer)),
  _next_layer: ($) =>
    seq(
      ",",
      choice($._layer_item, issue($, "queryBoundary"), issue($, "preludeEnd")),
    ),
  layer_prelude: ($) =>
    choice(
      $._layer_item,
      seq(
        optional(choice($._layer_item, $._before_comma)),
        issue($, "extraLayers"),
      ),
    ),
  extra_layers: ($) => repeat1(seq(",", choice($._layer_item, $._query_limit))),
  _layer_item: ($) => listedName($, field("name", $.layer_name)),
  _reserved_layer_part: ($) => identifierAlias($, $.wide_keyword),
  _layer_segment: ($) =>
    prec(
      1,
      choice(field("segment", identifierToken($)), issue($, "reservedLayer")),
    ),
  _layer_limit: ($) => choice($._query_limit, $._before_layer_dot),
  _layer_argument_limit: ($) => choice($._argument_limit, $._before_layer_dot),
  _layer_separator: ($) =>
    seq(
      optional(seq($._before_layer_dot, repeat1(issue($, "layerSpace")))),
      ".",
    ),
  _layer_junk: ($) => choice(issue($, "badQuery"), issue($, "extraCondition")),
  ...layerNameRules("layer_name", "_prelude_gap", "layerLimit"),
  ...layerNameRules("layer_argument", "_query_problem", "layerClose"),
};

function sourceFunction($, open, modifiers = true) {
  const string = field("argument", $.string);
  const problem = $._typed_problem;
  const modifier = choice(
    identifierToken($),
    $.function,
    alias($.link_parameter, $.function),
    issue($, "badSourceModifier"),
    problem,
  );
  const parts = modifiers
    ? repeat(modifier)
    : seq(repeat(problem), optional(issue($, "argumentRest")));
  return testFunction(
    $,
    open,
    behindProblems(
      problem,
      choice(seq(string, parts), issue($, "badSourceArgument")),
    ),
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
    issue($, "partialSource"),
  );
}

function importPart($, part, ...late) {
  return prec.right(seq(part, repeat(choice($._prelude_gap, ...late))));
}

function sourceRule($, kind, stylesheet) {
  return seq($[`_${kind}_head`], statementEnd($, stylesheet));
}

function blockedSource($, kind) {
  return seq($[`_${kind}_head`], issue($, "unexpectedBlock"));
}

const sourceRules = {
  _import_head: ($) => typedHead($, $.import_keyword, "import"),
  _namespace_head: ($) => typedHead($, $.namespace_keyword, "namespace"),
  top_import: ($) => sourceRule($, "import", true),
  nested_import: ($) => sourceRule($, "import", false),
  blocked_import: ($) => blockedSource($, "import"),
  top_namespace: ($) => sourceRule($, "namespace", true),
  nested_namespace: ($) => sourceRule($, "namespace", false),
  blocked_namespace: ($) => blockedSource($, "namespace"),
  namespace_prelude: ($) =>
    behindProblems(
      $._prelude_gap,
      choice(
        seq($._namespace_uri, optional($._name_tail)),
        seq(
          field("prefix", identifierToken($)),
          choice(
            behindProblems(
              $._prelude_gap,
              seq(
                choice($._namespace_uri, issue($, "sourceIdentifier")),
                optional($._name_tail),
              ),
            ),
            issue($, "preludeLimit"),
            issue($, "preludeEnd"),
          ),
        ),
      ),
    ),
  _namespace_uri: ($) => sourceTarget($, false),
  import_prelude: ($) => behindProblems($._prelude_gap, $._import_parts),
  _import_parts: ($) =>
    seq(
      $._import_source,
      optional($._import_layers),
      optional($._import_tests),
      optional(field("media", $.media_query_list)),
    ),
  _import_source: ($) =>
    importPart($, choice(sourceTarget($, true), issue($, "sourceIdentifier"))),
  _import_layers: ($) =>
    importPart($, field("layer", $._import_layer), issue($, "lateLayer")),
  _import_tests: ($) =>
    importPart(
      $,
      field("supports", $._import_supports),
      issue($, "lateLayer"),
      issue($, "lateSupports"),
    ),
  _import_layer: ($) =>
    choice(identifierAlias($, $.layer_word), alias($.import_layer, $.function)),
  _import_supports: ($) => alias($.import_supports, $.function),
  import_layer: ($) =>
    testFunction(
      $,
      $.layer_open,
      behindProblems(
        $._typed_problem,
        choice(
          seq(
            field("argument", alias($.layer_argument, $.layer_name)),
            optional(issue($, "argumentRest")),
          ),
          issue($, "badTest"),
          issue($, "badTestStart"),
        ),
      ),
    ),
  import_supports: ($) =>
    supportsArgument($, $.test_declaration, issue($, "partialPriority")),
  quoted_url_open: ($) => prec(1, $._quoted_url_open),
  quoted_url: ($) => sourceFunction($, $.quoted_url_open),
  quoted_uri: ($) => sourceFunction($, $.quoted_url_open, false),
  src_url: ($) => sourceFunction($, $.src_open),
  source_identifier: ($) => choice($.identifier, $._cut_component),
  partial_source: ($) => seq($._source_prefix, $._cut_token),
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
  invalid_source_argument: ($) =>
    seq(
      choice(
        $.identifier,
        $._invalid_source,
        $._cut_component,
        $.url,
        $._curly_block,
        ",",
        ";",
      ),
      optional($._function_contents),
    ),
  invalid_source_modifier: ($) =>
    choice(
      $.at_keyword,
      $._non_ident_atom,
      $.simple_block,
      $._curly_block,
      ";",
      escapedAtKeyword($),
      escapedDimension($),
      escapedHash($),
    ),
};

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

function missingRest($) {
  return choice(issue($, "argumentClose"), issue($, "valueEnd"));
}

function missingArgument($) {
  return choice(issue($, "missingArgumentValue"), issue($, "valueEnd"));
}

function mathCall($) {
  const sum = $.calc_sum;
  const more = seq(",", sum);
  const extra = extraArguments($);
  const missing = missingRest($);
  const limit = choice(sum, $._no_limit);
  return choice(
    seq(
      functionName($, $.sibling_open),
      optional(behindProblems($._typed_problem, argumentRest($))),
    ),
    seq(functionName($, $.progress_open), sum, $._two_sums),
    seq(
      functionName($, $.media_progress_open),
      choice(seq($._feature_argument, $._two_sums), missing),
    ),
    seq(
      functionName($, $.container_progress_open),
      choice(
        seq($._feature_argument, $._two_sums),
        seq(
          $._contained_feature,
          choice(seq($._container_argument, $._two_sums), missing),
        ),
        missing,
      ),
    ),
    seq(functionName($, $.random_open), $._random_arguments),
    seq(functionName($, $.list_math_open), sum, repeat(more)),
    seq(functionName($, $.unary_math_open), sum, extra),
    seq(
      functionName($, $.binary_math_open),
      sum,
      choice(seq(more, extra), missing),
    ),
    seq(
      functionName($, $.clamp_open),
      limit,
      choice(seq(more, choice(seq(",", limit, extra), missing)), missing),
    ),
    seq(functionName($, $.log_open), sum, optional(seq(more, extra))),
    seq(
      functionName($, $.round_open),
      choice(
        seq(sum, optional(seq(more, extra))),
        seq(
          $._rounding_strategy,
          choice(seq(more, optional(seq(more, extra))), missing),
        ),
        seq($._unknown_option, more, optional(seq(more, extra))),
      ),
    ),
  );
}

function argumentKeyword($, name) {
  return seq(
    alias(name, $.identifier),
    repeat($._typed_problem),
    optional(valueRest($)),
  );
}

const functionRules = {
  _two_sums: ($) => {
    const more = seq(",", $.calc_sum);
    const missing = missingRest($);
    return choice(
      seq(more, choice(seq(more, extraArguments($)), missing)),
      missing,
    );
  },
  _no_limit: ($) => argumentKeyword($, $.no_limit),
  _rounding_strategy: ($) => argumentKeyword($, $.rounding_strategy),
  _feature_argument: ($) =>
    choice(
      valueArgument($, $._progress_feature),
      seq(repeat($._typed_problem), issue($, "partialFeature")),
      issue($, "listComma"),
    ),
  _progress_feature: ($) => prec(1, field("feature", identifierToken($))),
  _contained_feature: ($) =>
    seq(
      repeat($._typed_problem),
      $._progress_feature,
      field("keyword", identifierAlias($, $.progress_of)),
    ),
  _container_argument: ($) =>
    choice(
      valueArgument($, field("container", restrictedName($, $.container_name))),
      issue($, "listComma"),
    ),
  _random_arguments: ($) => {
    const more = seq(",", $.calc_sum);
    return choice(
      $._random_bounds,
      seq($._random_cache, choice(seq(",", $._random_bounds), missingRest($))),
      seq(
        $._unknown_option,
        more,
        optional(choice($._random_step, seq(more, optional($._random_end)))),
      ),
    );
  },
  _random_bounds: ($) =>
    seq(
      $.calc_sum,
      choice(seq(",", $.calc_sum, optional($._random_end)), missingRest($)),
    ),
  _random_end: ($) =>
    choice(
      $._random_step,
      seq(",", choice(issue($, "partialWordArgument"), missingRest($))),
      issue($, "extraBound"),
    ),
  _random_step: ($) =>
    seq(
      ",",
      field("keyword", identifierAlias($, $.step_by)),
      $.calc_sum,
      extraArguments($),
    ),
  _random_cache: ($) =>
    seq(
      repeat($._typed_problem),
      $._random_options,
      repeat($._typed_problem),
      optional(valueRest($)),
    ),
  _random_options: ($) => {
    const cache = field("option", restrictedName($, $.dashed_name));
    const perElement = field("option", identifierAlias($, $.per_element));
    return choice(
      seq(cache, optional(perElement)),
      seq(perElement, optional(cache)),
    );
  },
  _unknown_option: ($) => prec(1, issue($, "badOperand")),
  _reference_problem: ($) =>
    choice($._lexical_problem, issue($, "partialReferenceComment")),
  _variable_argument: ($) =>
    referenceArgument(
      $,
      typedArgument(
        $._reference_problem,
        referenceRest($),
        field("reference", restrictedName($, $.variable_name)),
      ),
    ),
  _environment_argument: ($) => {
    const index = choice(
      field("index", $._integer),
      issue($, "extraOperand"),
      issue($, "partialNumber"),
      $._typed_problem,
    );
    const name = field("reference", restrictedName($, $.environment_name));
    return referenceArgument(
      $,
      behindProblems(
        $._reference_problem,
        choice(seq(name, repeat(index)), referenceRest($)),
      ),
    );
  },
  _attribute_argument: ($) =>
    choice(
      valueArgument(
        $,
        seq(
          field("attribute", restrictedName($, $.attr_name)),
          optional(field("type", $.syntax_definition)),
        ),
      ),
      issue($, "missingArgumentValue"),
      issue($, "valueEnd"),
    ),
  _next_argument: ($) =>
    seq(
      ",",
      choice(
        $._argument_value,
        issue($, "missingArgumentValue"),
        issue($, "valueEnd"),
      ),
    ),
  _item_options: ($) =>
    choice(valueArgument($, $._random_options), issue($, "listComma")),
  _next_item: ($) => seq(",", optional($._argument_value)),
};

function referenceRest($) {
  return choice(issue($, "badReference"), issue($, "partialReference"));
}

function referenceArgument($, argument) {
  return choice(
    argument,
    issue($, "referenceBoundary"),
    issue($, "referenceEnd"),
  );
}

function substitutionCall($) {
  const missing = choice(issue($, "argumentClose"), issue($, "valueEnd"));
  const fallback = optional(nextArgument($, $._argument_value, missing));
  return choice(
    ifBranches($),
    seq(
      functionName($, $.dashed_open),
      optional(
        seq(
          choice($._argument_value, issue($, "listComma")),
          repeat($._next_argument),
        ),
      ),
    ),
    seq(
      functionName($, $.variable_open),
      $._variable_argument,
      optional(seq(",", optional($._fallback_value))),
    ),
    seq(functionName($, $.inherit_open), $._variable_argument, fallback),
    seq(
      functionName($, $.env_open),
      $._environment_argument,
      optional(seq(",", choice($._fallback_value, missing))),
    ),
    seq(
      functionName($, $.attr_open),
      optional(
        seq(
          repeat($._typed_problem),
          alias($.attr_namespace, $.namespace_prefix),
        ),
      ),
      $._attribute_argument,
      fallback,
    ),
    seq(
      functionName($, $.random_item_open),
      choice(
        seq($._item_options, choice(repeat1($._next_item), missing)),
        missing,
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
  return seq(open, choice(close, $._bad_string_end));
}

function afterCombinator($, target) {
  return seq($.combinator, repeat(issue($, "leadingCombinator")), target);
}

function relativeSelector($, selector, problem, context = ruleSelectors) {
  return choice(
    selector,
    issue($, "partialCombinator"),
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
      choice(
        afterCombinator($, choice(operand, invalid)),
        issue($, "partialCombinator"),
      ),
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
const cutComponents = ($) => [
  escapedIdentifier($),
  escapedDimension($),
  escapedHash($),
  escapedAtKeyword($),
];
const identifierToken = ($) => choice($.identifier, escapedIdentifier($));
const restrictedName = ($, node) =>
  choice(identifierAlias($, node), trailingEscape($, $.cut_name, $.identifier));

function identField($, name = identifierToken($)) {
  return choice(
    field("name", name),
    issue($, "partialName"),
    issue($, "nameBoundary"),
    issue($, "nameEnd"),
    $._undecodable_name,
  );
}

function localName(
  $,
  operand,
  missing,
  boundary,
  problem = issue($, "encoding"),
) {
  const kept = seq($._namespace_gap, repeat(issue($, "namespaceSpace")));
  return choice(
    operand,
    missing,
    seq(
      repeat(choice(kept, problem)),
      choice(seq(kept, operand), seq(problem, choice(operand, boundary))),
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
      $._attribute_problem,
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
  ];
}

function roundBlock($) {
  return seq($._open_round, $._round_close);
}

function squareBlock($) {
  return seq($._open_square, $._square_close);
}

function invalidFormula($, node) {
  const component = choice(node, $._cut_component);
  return prec.dynamic(
    -1,
    seq(component, repeat(seq(optional($._pseudo_problems), component))),
  );
}

function pseudoName($) {
  return choice(identField($), issue($, "pseudoUrlName"));
}

function decodeErrors($) {
  return optional($._decode_errors);
}

function pseudoProblems($) {
  return optional($._pseudo_problems);
}

function compoundItem($, compound) {
  const invalid = issue($, "badCompound");
  const extra = choice(invalid, issue($, "extraType"));
  return behindProblems(
    $._pseudo_problem,
    choice(
      seq(
        compound,
        optional(
          choice(
            extra,
            seq(
              repeat1(choice($._space, $._pseudo_problem)),
              optional(choice(extra, issue($, "extraSubclass"))),
            ),
          ),
        ),
      ),
      invalid,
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
    choice(
      $._pseudo_problems,
      seq(
        pseudoProblems($),
        choice(
          field("argument", $.an_plus_b),
          issue($, invalid),
          ...recovery,
          seq(issue($, "partialNth"), pseudoProblems($), $._end),
        ),
        pseudoProblems($),
      ),
    ),
  );
}

function singleArgument($, argument) {
  return requiredArgument($, pseudoItem($, "pseudoRest", argument));
}

function pseudoItem($, rest, argument, unfinished = "partialArgument") {
  return typedArgument(
    $._pseudo_problem,
    issue($, rest),
    argument,
    issue($, unfinished),
  );
}

function nameArguments($, name) {
  return requiredArgument(
    $,
    repeat1(
      choice(
        field("argument", restrictedName($, name)),
        issue($, "badPart"),
        issue($, "partialArgument"),
        $._pseudo_problem,
      ),
    ),
  );
}

function nthPlus($, type) {
  return seq(alias($._nth_sign, type), pseudoProblems($));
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

const transitionClass = ($) =>
  field("argument", alias($.transition_class, $.class_selector));

const transitionType = ($) =>
  pseudoItem(
    $,
    "pseudoItemRest",
    field("name", restrictedName($, $.environment_name)),
  );

const headingLevel = ($) =>
  pseudoItem($, "pseudoItemRest", $._integer, "partialInteger");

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
        $._at_prefix,
        alias("@", $.delimiter),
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
  invalid_nth_argument: ($) => invalidFormula($, $._nth_component),
  invalid_nth_child_argument: ($) => invalidFormula($, $._nth_non_of_component),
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
  _pseudo_problem: ($) =>
    choice($._lexical_problem, issue($, "partialArgumentComment")),
  _pseudo_problems: ($) => repeat1($._lexical_problem),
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
  partial_combinator: ($) =>
    prec.right(
      seq(
        alias($._reference_prefix, $.delimiter),
        repeat(choice($.delimiter, identifierToken($))),
      ),
    ),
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
  _attribute_problem: ($) => choice(...lexicalProblems($, "]")),
  _gap: ($) => choice($._space, $._attribute_problem),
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
      $._attribute_problem,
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
      seq($._at_prefix, alias("@", $.delimiter)),
    ),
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
      pseudoFunction(
        $,
        $.ident_argument_open,
        singleArgument($, field("argument", restrictedName($, $.any_name))),
      ),
      pseudoFunction(
        $,
        $.local_link_open,
        requiredArgument(
          $,
          pseudoItem(
            $,
            "pseudoRest",
            field("argument", $._integer),
            "partialInteger",
          ),
        ),
      ),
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
      pseudoFunction(
        $,
        $.highlight_open,
        singleArgument(
          $,
          field("argument", restrictedName($, $.environment_name)),
        ),
      ),
      pseudoFunction($, $.nth_fragment_open, $._nth_argument),
      pseudoFunction($, $.picker_open, nameArguments($, $.picker_name)),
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
        singleArgument(
          $,
          field("argument", choice("*", restrictedName($, $.scroll_direction))),
        ),
      ),
      pseudoFunction($, $.part_open, nameArguments($, $.any_name)),
    ),
  transition_type_list: ($) =>
    seq(
      choice(transitionType($), issue($, "argumentComma")),
      repeat($._next_transition_type),
    ),
  _next_transition_type: ($) =>
    seq(
      ",",
      requiredArgument($, choice(transitionType($), issue($, "argumentComma"))),
    ),
  _transition_argument: ($) => {
    const name = choice("*", restrictedName($, $.environment_name));
    return requiredArgument(
      $,
      behindProblems(
        $._pseudo_problem,
        choice(
          seq(
            choice(field("argument", name), transitionClass($)),
            repeat(choice($._next_transition_class, $._pseudo_problem)),
            optional(issue($, "pseudoRest")),
          ),
          issue($, "pseudoRest"),
          issue($, "partialArgument"),
        ),
      ),
    );
  },
  _next_transition_class: ($) =>
    seq(optional(issue($, "transitionGap")), transitionClass($)),
  transition_class: ($) =>
    seq(
      ".",
      optional(issue($, "transitionGap")),
      choice(
        field("name", restrictedName($, $.environment_name)),
        issue($, "reservedClass"),
        issue($, "partialClass"),
        issue($, "nameBoundary"),
        issue($, "nameEnd"),
        $._undecodable_name,
      ),
    ),
  _reserved_class: ($) => $.identifier,
  invalid_part: ($) => choice($._non_comma_component, $._cut_component, ","),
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
  compound_comma_tail: ($) => componentList($, $._inner_component, ")", ","),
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
  heading_level_list: ($) =>
    seq(
      choice(headingLevel($), issue($, "argumentComma")),
      repeat($._next_heading_level),
    ),
  _next_heading_level: ($) =>
    seq(
      ",",
      requiredArgument($, choice(headingLevel($), issue($, "argumentComma"))),
    ),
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
      behindProblems(
        $._pseudo_problem,
        choice(
          seq(
            choice(restrictedName($, $.any_name), $.string),
            repeat($._pseudo_problem),
            optional(issue($, "pseudoItemRest")),
          ),
          issue($, "badLanguageRange"),
          issue($, "partialArgument"),
        ),
      ),
      issue($, "languageRangeComma"),
    ),
  invalid_language_range: ($) =>
    componentList(
      $,
      $._non_comma_component,
      ")",
      choice($._non_range_component, $._cut_component),
    ),
  _nth_argument: ($) => nthArgument($, "invalidNth"),
  _nth_child_formula: ($) =>
    nthArgument(
      $,
      "invalidNthChild",
      seq(
        field("argument", $.an_plus_b),
        pseudoProblems($),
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
      pseudoProblems($),
      choice(
        alias($._signed_integer, $.number),
        seq(choice(alias($._nth_plus, "+"), "-"), $._nth_unsigned_offset),
      ),
    ),
  _nth_unsigned_offset: ($) =>
    seq(pseudoProblems($), alias($._signless_integer, $.number)),
  _partial_nth_offset: ($) =>
    seq(
      pseudoProblems($),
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
      seq(optional(seq($.an_plus_b, pseudoProblems($))), $._partial_comment),
      seq(
        choice(
          alias($._final_plus, $.delimiter),
          nthTerm($, "n_dash", $.delimiter),
          seq(nthTerm($, "n", $.delimiter), $._partial_nth_offset),
        ),
        optional(seq(pseudoProblems($), $._partial_comment)),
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
        choice(
          $._stylesheet_neutral,
          $._blocked_source,
          alias($.top_layer_statement, $.at_rule),
        ),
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
    const imported = seq(
      optional($._cut_keyword),
      alias($.top_import, $.at_rule),
    );
    return seq(
      imported,
      repeat(choice($._stylesheet_neutral, $._blocked_source, imported)),
      optional(choice($._namespaces, $._after_sources)),
    );
  },
  _namespaces: ($) => {
    const namespace = seq(
      optional($._cut_keyword),
      alias($.top_namespace, $.at_rule),
    );
    return seq(
      namespace,
      repeat(
        choice(
          $._stylesheet_neutral,
          alias($.blocked_namespace, $.at_rule),
          namespace,
          issue($, "lateImport"),
        ),
      ),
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
      alias($.stylesheet_definition, $.at_rule),
      alias($.top_irregular_rule, $.at_rule),
      issue($, "stylesheetElse"),
      issue($, "topLocalRule"),
      cutRule($, $._cut_keyword, $._cut_else),
    ),
  _cut_rule: ($) =>
    choice(
      alias($.cut_rule, $.at_rule),
      alias($.cut_qualified_rule, $.qualified_rule),
    ),
  cut_rule: ($) =>
    prec(
      -1,
      choice(
        seq(
          ruleName($, choice($.import_keyword, $.namespace_keyword)),
          issue($, "missingPreludeEnd"),
        ),
        seq(
          ruleName(
            $,
            choice(
              $.else_keyword,
              $.margin_keyword,
              $.single_index_keyword,
              $.variants_keyword,
              $.styleset_keyword,
            ),
          ),
          issue($, "ruleEnd"),
        ),
        field("name", choice($.at_keyword, escapedAtKeyword($))),
      ),
    ),
  cut_qualified_rule: ($) =>
    seq(
      field("prelude", alias($.cut_rule_prelude, $.qualified_rule_prelude)),
      issue($, "ruleEnd"),
    ),
  cut_rule_prelude: ($) => alias("@", $.delimiter),
  top_irregular_rule: ($) =>
    choice(
      irregularRule($, true),
      seq($._unclosed_condition, missingBody($, true)),
    ),
  irregular_rule: ($) => irregularRule($, false),
  top_statement: ($) => seq($._custom_media_head, statementEnd($, true)),
  nested_statement: ($) =>
    choice(
      seq($._custom_media_head, statementEnd($, false)),
      layerStatement($, false),
    ),
  _layers_head: ($) => typedHead($, $.layer_keyword, "layers", "missingLayers"),
  _nested_rule: ($) =>
    choice(
      alias($.special_rule, $.at_rule),
      alias($.nested_statement, $.at_rule),
      alias($.irregular_rule, $.at_rule),
    ),
  _blocked_source: ($) =>
    choice(
      alias($.blocked_import, $.at_rule),
      alias($.blocked_namespace, $.at_rule),
    ),
  _late_import: ($) =>
    choice(alias($.top_import, $.at_rule), alias($.blocked_import, $.at_rule)),
  _late_namespace: ($) =>
    choice(
      alias($.top_namespace, $.at_rule),
      alias($.blocked_namespace, $.at_rule),
    ),
  _nested_order: ($) =>
    choice(
      alias($.nested_import, $.at_rule),
      alias($.nested_namespace, $.at_rule),
      $._blocked_source,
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
    const declaration = descriptorDeclaration($);
    return block(
      $,
      choice($._function_at_rules, seq(declaration, ";")),
      declaration,
      issue($, "disallowedRule"),
    );
  },
  _disallowed_rule: ($) =>
    choice(
      alias($.group_other, $.at_rule),
      $._nested_rule,
      seq(optional($._item_start), $.qualified_rule),
    ),
  group_block: ($) => closeBlock($, $._open_group_block),
  _open_group_block: ($) =>
    groupBlock($, $.group_style_rule, $._group_at_rules),
  scoped_block: ($) => closeBlock($, $._open_scoped_block),
  _open_scoped_block: ($) =>
    groupBlock($, $.scoped_style_rule, $._scope_at_rules),
  value_declaration: ($) =>
    seq(
      optional($._declaration_start),
      field("name", identifierAlias($, $.value_descriptor)),
      decodeErrors($),
      ":",
      optional($._custom_tail),
    ),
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
  at_rule_prelude: ($) => choice($._prelude_problems, $._prelude_components),
  _prelude_problems: ($) => repeat1($._lexical_prelude_problem),
  _lexical_prelude_problem: ($) => choice(...preludeProblems($)),
  _prelude_components: ($) =>
    seq(
      optional($._prelude_problems),
      repeat1($._prelude_component),
      repeat($._next_prelude_components),
    ),
  _next_prelude_components: ($) =>
    seq($._lexical_prelude_problem, repeat($._prelude_component)),
  _prelude_component: ($) => choice($._component, ...cutComponents($)),
  scope_prelude: ($) => {
    const bound = alias($.scope_bound, $.simple_block);
    const rest = repeat(choice($._scope_problem, issue($, "badScopeBound")));
    const end = seq(
      field("keyword", identifierAlias($, $.scope_to)),
      choice(
        behindProblems($._scope_problem, seq(field("end", bound), rest)),
        issue($, "preludeLimit"),
        issue($, "preludeEnd"),
      ),
    );
    return behindProblems(
      $._scope_problem,
      choice(seq(field("start", bound), rest, optional(end)), end),
    );
  },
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
    choice(
      $._prelude_problem,
      issue($, "badQueryComma"),
      issue($, "badScopeStart"),
      issue($, "partialOperator"),
    ),
  scope_function: ($) => $.function,
  _extra_scope_bound: ($) => alias($.scope_bound, $.simple_block),
  _scope_head: ($) => optionalHead($, $.scope_keyword, "scope"),
  _starting_style_head: ($) => plainHead($, $.starting_style_keyword),
  problem_prelude: ($) => $._prelude_problems,
  component_prelude: ($) => $._prelude_components,
  comment_prelude: ($) =>
    seq(optional($._prelude_problems), $._partial_comment),
  unexpected_prelude: ($) => typedPrelude($, "component"),
  partial_prelude: ($) => typedPrelude($, "comment"),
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
      $._term_syntax,
      $._range_start,
      $._undecodable_selector,
      $._before_layer_dot,
      $._layer_end,
      $._page_gap,
      $._at_right_brace,
      $._rule_name,
      $._frame_mark,
      $._position_mark,
    ],
    inline: ($) => [$._initial_selector_problem],
    conflicts: ($) => [
      [$.anchor_option, $._extension_part],
      [$._open_block, $._declaration_start],
      [$._open_generic_block, $._declaration_start],
      [$._disallowed_rule, $._declaration_start],
      [$._descriptor_rule, $._declaration_start],
      [$.layer_prelude, $._queryComma_reason],
      [$.extra_layers, $._next_layer],
      [$.extra_layers, $._queryBoundary_reason],
      [$._declaration_start],
      [$.type_selector, $.declaration],
      [$.declaration, $.qualified_rule_prelude],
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
      $._substitution,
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
      $._test_bang,
      $._item_start,
      $._missing_colon,
      $._declaration_colon,
      $._cdc,
      $._url_escape_eof,
      $._invalid_escape_token,
      $._before_value_end,
      $._begin_value,
      $._term_ok,
      $._term_any,
      $._term_bad,
      $._term_comma,
      $._term_slash,
      $._term_call,
      $._term_block,
      $._term_block_end,
      $._term_gap,
      $._term_continue,
      $._term_eof,
      $._term_end,
      $._term_recovery,
      $._term_partial,
      $._term_lines,
      $._transition_gap,
      $._term_sum,
      $._type_open,
      $._fixed_type_open,
      $._multiplier_boundary,
      $._syntax_string,
      $._syntax_single_close,
      $._syntax_double_close,
      $._syntax_word,
      $._syntax_end,
      $._syntax_word_escape,
      $._syntax_space,
      $._syntax_gap,
      $._syntax_bad,
      $._syntax_bad_escape,
      $._syntax_invalid_word,
      $._syntax_quote,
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
      $._nth_sign,
      $._nth_plus,
      $.descendant_combinator,
      $._space_before_brace,
      $._space_before_combinator,
      $._column_operator,
      $._reference_slash,
      $._column_bar,
      $._before_comment,
      $._element_colon,
      $._name_boundary,
      $._selector_name_comments,
      $._after_pseudo_url_boundary,
      $._type_name_boundary,
      $._type_name_gap_boundary,
      $._namespace_gap,
      $._attribute_name_boundary,
      $._at_bracket,
      $._missing_matcher,
      $._matcher_gap,
      $._matcher_equals_boundary,
      $._comparison_gap,
      $._before_semicolon,
      $._before_right_brace,
      $._before_rule_body,
      $._before_logic,
      $._before_colon,
      $._before_branch_value,
      ...variant.externals($),
      // The scanner masks tokens from _end or _name_prefix onward by value boundary.
      $._end,
      $._layout_end,
      $._name_prefix,
      $._word_prefix,
      $._number_prefix,
      $._nth_prefix,
      $._nth_n_prefix,
      $._of_prefix,
      $._modifier_prefix,
      $._at_prefix,
      $._hash_prefix,
      $._hash_dash_prefix,
      $._final_plus,
      $._final_star,
      $._final_bar,
      $._final_dash,
      $._final_slash,
      $._reference_prefix,
      $._partial_bang,
      $._partial_matcher,
      $._partial_type_open,
      $._pseudo_url_name_boundary,
      ...(stylesheet
        ? [
            $._cdo_prefix,
            $._range_prefix,
            $._source_prefix,
            $._percentage_prefix,
            $._cut_keyword,
            $._cut_else,
            $._else_prefix,
            $._feature_rule_prefix,
            $._function_rule_prefix,
            $._margin_rule_prefix,
          ]
        : []),
      $._error_sentinel,
    ],
    extras: ($) => [$.comment, $._space],
    inline: ($) => [
      $._component,
      $._non_at_component,
      $._inner_component,
      $._non_range_atom,
      $._non_percentage_atom,
      $._plain_atom,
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
      $._calc_value,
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
          ...(stylesheet
            ? [
                seq(
                  $._range_declaration_start,
                  field("value", alias($.open_range_list, $.declaration_value)),
                  optional(priorityOrIssue($)),
                ),
              ]
            : []),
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
                    optional(
                      priorityOrIssue(
                        $,
                        stylesheet ? "blockPriority" : "priority",
                      ),
                    ),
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
        choice(
          seq(
            $._unicode_declaration_start,
            $._bounded_start,
            field("value", alias($.unicode_value, $.declaration_value)),
          ),
          ...(stylesheet ? [$._range_declaration] : []),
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
        seq($._custom_property_prefix, optional($._custom_tail)),
      _custom_tail: ($) =>
        choice(
          seq(
            field("value", alias($.custom_value, $.declaration_value)),
            optional(priorityOrIssue($)),
          ),
          priorityOrIssue($),
        ),
      _separator_with_issue: ($) =>
        choice(
          seq($._decode_errors, declarationColon($)),
          seq(decodeErrors($), choice(issue($, "colon"), issue($, "colonEnd"))),
        ),
      _decode_errors: ($) => repeat1(issue($, "encoding")),
      _declaration_start: ($) => $._item_start,
      math_function: ($) => seq($._math_call, $._function_close),
      _math_call: mathCall,
      ...functionRules,
      extra_argument: ($) => seq(",", optional($._function_contents)),
      extra_bound: ($) => seq(",", $._function_contents),
      calc_sum: ($) => seq($._signed_product, repeat($._next_product)),
      _next_product: ($) =>
        seq(
          choice($._sum_space, issue($, "operatorLeft")),
          $._sum_operator,
          $._signed_product,
        ),
      _signed_product: ($) => seq(repeat($._extra_sign), $.calc_product),
      _extra_sign: ($) => seq(issue($, "operandBeforeSign"), $._sum_operator),
      _sum_operator: ($) =>
        seq(
          field("operator", choice("+", "-")),
          choice(
            $._operand_space,
            issue($, "operatorRight"),
            issue($, "operatorEnd"),
          ),
        ),
      calc_product: ($) => seq($._calc_value, repeat($._next_factor)),
      _next_factor: ($) =>
        seq(field("operator", choice("*", "/")), $._calc_value),
      _calc_value: ($) =>
        choice(
          issue($, "operandBoundary"),
          issue($, "operandBeforeOperator"),
          issue($, "operandEnd"),
          $._calc_operand,
          seq(repeat1($._typed_problem), optional($._calc_operand)),
        ),
      _calc_operand: ($) =>
        seq(
          choice(
            $.number,
            $.dimension,
            escapedDimension($),
            $.percentage,
            alias($.calc_keyword, $.identifier),
            alias($.calculation, $.simple_block),
            alias($.math_function, $.function),
            $.function,
            issue($, "badOperand"),
            issue($, "partialCalculation"),
          ),
          repeat(
            choice(
              issue($, "extraOperand"),
              issue($, "partialWordArgument"),
              $._lexical_problem,
            ),
          ),
        ),
      partial_calculation: ($) =>
        choice(
          seq($._name_prefix, choice($._cut_token, $.url)),
          seq($._number_prefix, $._cut_token),
        ),
      calculation: ($) =>
        seq("(", $.calc_sum, extraArguments($), $._round_close),
      invalid_operand: ($) =>
        choice(
          $.at_keyword,
          escapedAtKeyword($),
          $.identifier,
          $.hash,
          escapedHash($),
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
      extra_operand: ($) => choice($._non_comma_component, $._cut_component),
      declaration_value: ($) => componentList($, $._component, closing),
      partial_priority: ($) =>
        partialPriority(
          $,
          seq($.identifier, alias($._final_slash, $.delimiter)),
        ),
      unicode_value: ($) => {
        const gap = optional($._value_gap);
        const withIssue = componentWithIssue($);
        return seq(
          choice($._inner_component, withIssue),
          nodesBeforeIssues(seq(gap, $._inner_component), seq(gap, withIssue)),
        );
      },
      custom_value: ($) =>
        list(
          choice($._component, $._curly_block),
          choice(issue($, "valueBang"), componentWithIssue($, closing)),
        ),
      important: ($) =>
        seq(alias($._important_bang, "!"), field("name", $.identifier)),
      _component: ($) => choice($.at_keyword, $._non_at_component),
      _non_at_component: ($) =>
        choice($.identifier, $._non_ident_atom, $.function, $.simple_block),
      _non_ident_atom: ($) => choice($._non_range_atom, $.string, ","),
      _non_range_atom: ($) => choice($.percentage, $._non_percentage_atom),
      _non_percentage_atom: ($) => choice($._plain_atom, ":"),
      _plain_atom: ($) =>
        choice(
          $.dimension,
          $.hash,
          $.url,
          $.number,
          $._html_comment_marker,
          $.delimiter,
        ),
      _cut_component: ($) => choice(...cutComponents($)),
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
      _open_function: ($) =>
        choice(
          seq(field("name", $.function_token), optional($._function_contents)),
          seq($._substitution, $._substitution_call),
        ),
      _substitution_call: substitutionCall,
      function_rest: ($) =>
        prec.right(
          -1,
          seq(
            choice($._inner_component, $._cut_component),
            optional($._function_contents),
          ),
        ),
      function_contents: ($) => $._function_contents,
      _function_contents: ($) =>
        prec.right(
          nodesAndIssues1($._inner_component, componentWithIssue($, ")")),
        ),
      _argument_boundary: ($) => choice($._before_comma, $._at_parenthesis),
      attr_namespace: ($) => seq(alias($.attribute_prefix, $.identifier), "|"),
      ...syntaxStrings,
      ...valueRules,
      typed_value: ($) =>
        choice(
          seq(
            repeat1(seq(optional($._term_continue), $._value_part)),
            optional(issue($, "termEnd")),
          ),
          issue($, "termEnd"),
        ),
      _value_part: ($) => {
        const term = stylesheet
          ? choice(
              valueTerm($),
              seq($._term_syntax, alias($.syntax_string, $.string)),
            )
          : valueTerm($);
        return valueComponents($, term, "invalidTerm", closing);
      },
      invalid_term: ($) =>
        seq(
          $._term_bad,
          choice($._component, $._curly_block, $._component_with_issue),
        ),
      syntax_definition: ($) =>
        prec.right(
          choice(
            "*",
            seq($._syntax_string, alias($.syntax_string, $.string)),
            seq(
              choice(
                $.syntax_component,
                beforeEnd($, "partialSyntaxType"),
                issue($, "syntaxGap"),
              ),
              repeat(choice($._typed_problem, $._next_syntax_type)),
            ),
          ),
        ),
      _next_syntax_type: ($) =>
        seq(
          field("operator", "|"),
          choice(
            behindProblems(
              $._typed_problem,
              choice(
                $.syntax_component,
                beforeEnd($, "partialSyntaxType"),
                issue($, "syntaxGap"),
                issue($, "extraOperand"),
              ),
            ),
            issue($, "missingArgumentValue"),
            issue($, "valueEnd"),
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
              field("keyword", restrictedName($, $.any_name)),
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
        seq(
          alias($._partial_type_open, "<"),
          optional(identifierToken($)),
          optional($._partial_comment),
        ),
      _integer: ($) =>
        choice(
          alias($._signed_integer, $.number),
          alias($._signless_integer, $.number),
        ),
      invalid_argument_value: ($) =>
        componentList(
          $,
          $._non_comma_component,
          ")",
          choice($._non_comma_component, $._cut_component),
        ),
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
        const prefix = (start) =>
          seq(start, field("prefix", $.unicode_range_prefix));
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
      unicode_range_prefix: () => token.immediate(/[uU][+]/),
      hex_digits: () => token.immediate(/[0-9a-fA-F]{1,6}/),
      string: ($) =>
        choice(
          closeString($, $._open_single_string, alias($._single_close, "'")),
          closeString($, $._open_double_string, alias($._double_close, '"')),
        ),
      _bad_string_end: ($) =>
        choice(issue($, "stringNewline"), unclosed($, "stringEnd")),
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
      _number_head: ($) => seq($._lex_number, numberHead($)),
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
