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

((unicode_range
  operator: "-" @operator)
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
  reference: (identifier
    (identifier_content) @variable))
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

((number_sign) @operator
  (#not-eq? @operator ""))

((at_rule
  name: (at_keyword
    [
      "@"
      (identifier_content)
    ] @keyword.directive))
  (#not-eq? @keyword.directive ""))
