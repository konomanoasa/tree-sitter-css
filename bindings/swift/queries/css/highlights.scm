([
  (identifier
    (identifier_content) @string.special.symbol)
  (hash
    [
      "#"
      (identifier_content)
    ] @string.special.symbol)
]
  (#not-eq? @string.special.symbol ""))

([
  (number_sign)
  (number_digits)
  (decimal_point)
  (exponent_marker)
  (exponent_sign)
] @number
  (#not-eq? @number ""))

((unicode_range
  (hex_digits) @number)
  (#not-eq? @number ""))

((unicode_range_prefix) @punctuation.special
  (#not-eq? @punctuation.special ""))

((unicode_range_wildcard) @character.special
  (#not-eq? @character.special ""))

([
  (unicode_range
    operator: "-" @operator)
  (function
    operator: "/" @operator)
  (declaration_value
    operator: "/" @operator)
  (calc_sum
    operator: [
      "+"
      "-"
    ] @operator)
  (calc_product
    operator: [
      "*"
      "/"
    ] @operator)
]
  (#not-eq? @operator ""))

([
  (function_token
    name: (identifier
      (identifier_content) @function.call))
  (url_start
    name: (identifier
      (identifier_content) @function.call))
]
  (#not-eq? @function.call ""))

((at_rule_prelude
  signature: (function
    name: (function_token
      name: (identifier
        (identifier_content) @function))))
  (#not-eq? @function ""))

((function_parameter
  name: (identifier
    (identifier_content) @variable.parameter))
  (#not-eq? @variable.parameter ""))

((string_content) @string
  (#not-eq? @string ""))

([
  "\""
  "'"
] @punctuation.delimiter
  (#not-eq? @punctuation.delimiter ""))

((url_content) @string.special.url
  (#not-eq? @string.special.url ""))

([
  (escape
    !digits
    !issue) @string.escape
  (escape
    [
      "\\"
      (hex_digits)
      (escape_whitespace)
    ] @string.escape)
]
  (#not-eq? @string.escape ""))

([
  (comment_content)
  "/*"
  "*/"
] @comment
  (#not-eq? @comment ""))

([
  "("
  ")"
  "["
  "]"
  "{"
  "}"
] @punctuation.bracket
  (#not-eq? @punctuation.bracket ""))

([
  ":"
  ","
  ";"
] @punctuation.delimiter
  (#not-eq? @punctuation.delimiter ""))

((dimension
  unit: (identifier
    (identifier_content) @type))
  (#not-eq? @type ""))

((percentage
  "%" @punctuation.special)
  (#not-eq? @punctuation.special ""))

((function
  attribute: (identifier
    (identifier_content) @tag.attribute))
  (#not-eq? @tag.attribute ""))

((syntax_component
  name: (identifier
    (identifier_content) @type))
  (#not-eq? @type ""))

([
  (syntax_definition
    operator: "|" @operator)
  (syntax_component
    multiplier: [
      "+"
      "#"
    ] @operator)
  (syntax_definition
    "*" @operator)
]
  (#not-eq? @operator ""))

([
  (syntax_component
    [
      "<"
      ">"
    ] @punctuation.delimiter)
  (invalid_value_component
    "<" @punctuation.delimiter)
]
  (#not-eq? @punctuation.delimiter ""))

([
  (function
    reference: (identifier
      (identifier_content) @variable))
  (simple_block
    reference: (identifier
      (identifier_content) @variable))
]
  (#not-eq? @variable ""))

((declaration
  name: (identifier
    (identifier_content) @property))
  (#not-eq? @property ""))

([
  (important
    "!" @punctuation.special)
  (incomplete_priority
    "!" @punctuation.special)
]
  (#not-eq? @punctuation.special ""))

((important
  name: (identifier
    (identifier_content) @keyword.modifier))
  (#not-eq? @keyword.modifier ""))

([
  "<!--"
  "-->"
] @punctuation.special
  (#not-eq? @punctuation.special ""))

([
  (at_rule
    name: (at_keyword
      [
        "@"
        (identifier_content)
      ] @keyword.directive))
  (function
    argument: (at_keyword
      [
        "@"
        (identifier_content)
      ] @keyword.directive))
]
  (#not-eq? @keyword.directive ""))

([
  (keyframe_selector
    keyword: (identifier
      (identifier_content) @keyword))
  (keyframe_selector
    range: (identifier
      (identifier_content) @keyword))
  (at_rule_prelude
    keyword: (identifier
      (identifier_content) @keyword))
  (at_rule_prelude
    layer: (identifier
      (identifier_content) @keyword))
]
  (#not-eq? @keyword ""))

((if_branch
  keyword: (identifier
    (identifier_content) @keyword))
  (#not-eq? @keyword ""))

("::" @punctuation.delimiter
  (#not-eq? @punctuation.delimiter ""))

([
  (class_selector
    "." @punctuation.delimiter)
  (layer_name
    "." @punctuation.delimiter)
]
  (#not-eq? @punctuation.delimiter ""))

((namespace_prefix
  "|" @punctuation.delimiter)
  (#not-eq? @punctuation.delimiter ""))

((page_selector
  name: (identifier
    (identifier_content) @type))
  (#not-eq? @type ""))

((type_selector
  name: [
    (identifier
      (identifier_content) @tag)
    "*" @tag
  ])
  (#not-eq? @tag ""))

([
  (namespace_prefix
    [
      (identifier
        (identifier_content) @module)
      "*" @module
    ])
  (at_rule_prelude
    prefix: (identifier
      (identifier_content) @module))
  (layer_name
    segment: (identifier
      (identifier_content) @module))
]
  (#not-eq? @module ""))

((class_selector
  name: (identifier
    (identifier_content) @type))
  (#not-eq? @type ""))

((id_selector
  name: (hash
    [
      "#"
      (identifier_content)
    ] @label))
  (#not-eq? @label ""))

((invalid_id_hash
  (hash
    [
      "#"
      (identifier_content)
    ] @label))
  (#not-eq? @label ""))

((pseudo_class_selector
  name: [
    (identifier
      (identifier_content) @attribute)
    (function_token
      name: (identifier
        (identifier_content) @attribute))
  ])
  (#not-eq? @attribute ""))

((pseudo_element_selector
  name: [
    (identifier
      (identifier_content) @attribute)
    (function_token
      name: (identifier
        (identifier_content) @attribute))
  ])
  (#not-eq? @attribute ""))

([
  (pseudo_class_selector
    (function
      name: (function_token
        name: (identifier
          (identifier_content) @attribute))))
  (pseudo_element_selector
    (function
      name: (function_token
        name: (identifier
          (identifier_content) @attribute))))
]
  (#not-eq? @attribute ""))

((attribute_selector
  name: (identifier
    (identifier_content) @tag.attribute))
  (#not-eq? @tag.attribute ""))

((combinator
  name: (identifier
    (identifier_content) @tag.attribute))
  (#not-eq? @tag.attribute ""))

((_
  operator: (identifier
    (identifier_content) @keyword.operator))
  (#not-eq? @keyword.operator ""))

((media_query
  modifier: (identifier
    (identifier_content) @keyword.modifier))
  (#not-eq? @keyword.modifier ""))

((function
  keyword: (identifier
    (identifier_content) @keyword))
  (#not-eq? @keyword ""))

([
  (function
    feature: (identifier
      (identifier_content) @property))
  (media_feature
    name: (identifier
      (identifier_content) @property))
  (size_feature
    name: (identifier
      (identifier_content) @property))
  (style_feature
    name: (identifier
      (identifier_content) @property))
  (anchored_feature
    name: (identifier
      (identifier_content) @property))
  (scroll_state_feature
    name: (identifier
      (identifier_content) @property))
]
  (#not-eq? @property ""))

([
  (_
    operator: [
      "<"
      "<="
      ">"
      ">="
      "="
    ] @operator)
  (ratio
    "/" @operator)
]
  (#not-eq? @operator ""))

((attribute_selector
  modifier: (identifier
    (identifier_content) @keyword.modifier))
  (#not-eq? @keyword.modifier ""))

((combinator
  [
    ">"
    "+"
    "~"
    "|"
    "||"
    "/"
  ] @operator)
  (#not-eq? @operator ""))

((attribute_matcher
  [
    "~="
    "|="
    "^="
    "$="
    "*="
    "~"
    "|"
    "^"
    "$"
    "*"
    "="
  ] @operator)
  (#not-eq? @operator ""))

((nesting_selector) @variable.builtin
  (#not-eq? @variable.builtin ""))

([
  (an_plus_b
    [
      "+"
      "-"
    ] @operator)
  (an_plus_b
    (identifier
      "-" @operator))
  (an_plus_b
    (dimension
      unit: (identifier
        "-" @operator)))
]
  (#not-eq? @operator ""))
