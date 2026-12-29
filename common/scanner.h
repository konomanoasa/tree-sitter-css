#ifndef TREE_SITTER_CSS_SCANNER_H
#define TREE_SITTER_CSS_SCANNER_H

#ifndef CSS_INLINE
#include "../src/tokens.h"
#include "../src/tree_sitter/alloc.h"
#include "../src/tree_sitter/parser.h"
#include "../src/values.h"
#else
#include "../inline_css/src/tokens.h"
#include "../inline_css/src/tree_sitter/alloc.h"
#include "../inline_css/src/tree_sitter/parser.h"
#include "../inline_css/src/values.h"
#endif

#include <stddef.h>
#include <string.h>

#define ARRAY_LENGTH(array) (sizeof(array) / sizeof((array)[0]))

static inline void advance(TSLexer *l) {
  l->advance(l, false);
}

static inline bool emit(TSLexer *l, const bool *valid, enum Token token) {
  l->result_symbol = token;
  return valid[token];
}

static inline bool between(int32_t c, int32_t low, int32_t high) {
  return c >= low && c <= high;
}

static inline bool digit(int32_t c) {
  return between(c, '0', '9');
}

static inline bool newline(int32_t c) {
  return c == '\r' || c == '\n' || c == '\f';
}

static inline bool space(int32_t c) {
  return c == ' ' || c == '\t' || newline(c);
}

static inline void take_space(TSLexer *l) {
  int32_t c = l->lookahead;
  advance(l);
  if (c == '\r' && l->lookahead == '\n') advance(l);
}

static inline void skip_spaces(TSLexer *l) {
  while (space(l->lookahead)) take_space(l);
}

static inline bool skip_comment(TSLexer *l) {
  advance(l);
  bool star = false;
  while (!l->eof(l)) {
    int32_t c = l->lookahead;
    advance(l);
    if (star && c == '/') return true;
    star = c == '*';
  }
  return false;
}

static inline bool skip_comments(TSLexer *l) {
  while (l->lookahead == '/') {
    advance(l);
    if (l->lookahead != '*') return false;
    skip_comment(l);
  }
  return true;
}

static inline bool skip_layout(TSLexer *l) {
  do {
    skip_spaces(l);
    if (!skip_comments(l)) return false;
  } while (space(l->lookahead));
  return true;
}

static inline bool ident_start(int32_t c) {
  return c == '_' ||
    between(c, 'A', 'Z') ||
    between(c, 'a', 'z') ||
    c == 0xb7 ||
    between(c, 0xc0, 0xd6) ||
    between(c, 0xd8, 0xf6) ||
    between(c, 0xf8, 0x37d) ||
    between(c, 0x37f, 0x1fff) ||
    between(c, 0x200c, 0x200d) ||
    between(c, 0x203f, 0x2040) ||
    between(c, 0x2070, 0x218f) ||
    between(c, 0x2c00, 0x2fef) ||
    between(c, 0x3001, 0xd7ff) ||
    between(c, 0xf900, 0xfdcf) ||
    between(c, 0xfdf0, 0xfffd) ||
    c >= 0x10000;
}

static inline int32_t input(TSLexer *l) {
  if (l->eof(l)) return -2;
  int32_t c = l->lookahead;
  return c == 0 || between(c, 0xd800, 0xdfff) ? 0xfffd : c;
}

static inline bool skip_gap(TSLexer *l) {
  while (skip_layout(l)) {
    if (input(l) != -1) return true;
    advance(l);
  }
  return false;
}

static inline void take_escaped(TSLexer *l) {
  bool high = between(l->lookahead, 0xd800, 0xdbff);
  advance(l);
  if (high && between(l->lookahead, 0xdc00, 0xdfff)) advance(l);
}

static inline int hex_digit(int32_t c) {
  if (digit(c)) return c - '0';
  if (between(c, 'A', 'F')) return c - 'A' + 10;
  if (between(c, 'a', 'f')) return c - 'a' + 10;
  return -1;
}

static inline unsigned take_hex_digits(TSLexer *l, unsigned *value) {
  unsigned count = 0, code = 0;
  while (count < 6) {
    int next = hex_digit(l->lookahead);
    if (next < 0) break;
    code = code * 16 + (unsigned)next;
    advance(l);
    count++;
  }
  if (value) *value = code;
  return count;
}

typedef struct {
  char keyword[48];
  unsigned length;
  bool prefixed;
  bool nondigit_tail;
  bool truncated_escape;
  bool incomplete_escape;
  bool needs_spelling;
  unsigned escape_room;
  unsigned escape_prefix;
} Name;

static inline int32_t read_escape(TSLexer *l, Name *name) {
  int32_t c = input(l);
  if (c < 0) {
    if (name && l->eof(l)) name->escape_room = 6;
    return 0xfffd;
  }
  unsigned value;
  unsigned count = take_hex_digits(l, &value);
  if (!count) {
    take_escaped(l);
    return c;
  }
  if (name && l->eof(l)) {
    name->escape_room = 6 - count;
    name->escape_prefix = value;
  }
  if (space(l->lookahead)) take_space(l);
  return value == 0 || between(value, 0xd800, 0xdfff) || value > 0x10ffff
    ? 0xfffd
    : value;
}

static inline void skip_escape(TSLexer *l) {
  if (newline(l->lookahead)) take_space(l);
  else read_escape(l, NULL);
}

static inline bool hex_escape_start(TSLexer *l, const bool *v) {
  l->mark_end(l);
  take_hex_digits(l, NULL);
  return emit(
    l,
    v,
    space(l->lookahead) ? TERMINATED_HEX_ESCAPE_START : HEX_ESCAPE_START
  );
}

static inline void append(Name *name, int32_t c) {
  if (name->length == sizeof(name->keyword) - 1) {
    name->truncated_escape = !name->nondigit_tail && name->escape_room;
    if (!digit(c)) name->nondigit_tail = true;
    return;
  }
  if (between(c, 'A', 'Z')) c += 'a' - 'A';
  name->keyword[name->length++] = between(c, 1, 127) ? (char)c : '?';
}

static inline bool take_name_character(TSLexer *l, Name *name, int32_t c) {
  advance(l);
  if (c == -1) {
    name->needs_spelling = true;
    c = 0xfffd;
  } else if (c == '\\') {
    name->needs_spelling = true;
    if (newline(l->lookahead)) return false;
    name->incomplete_escape = l->eof(l);
    if (input(l) == -1) {
      advance(l);
      c = 0xfffd;
    } else {
      c = read_escape(l, name);
    }
  }
  append(name, c);
  return true;
}

static inline bool continues_undecodable(const Name *name, int32_t c) {
  return c == -1 && (name->length || name->prefixed);
}

static inline bool name_start(TSLexer *l, Name *name) {
  int32_t c = input(l);
  return (ident_start(c) ||
           (name->length && c == '-') ||
           continues_undecodable(name, c) ||
           c == '\\') &&
    take_name_character(l, name, c);
}

static inline void take_leading_dash(TSLexer *l, Name *name) {
  if (l->lookahead == '-') {
    advance(l);
    append(name, '-');
  }
}

static inline bool identifier_start(TSLexer *l, Name *name) {
  take_leading_dash(l, name);
  bool raw_dash_pair = name->length && l->lookahead == '-';
  return name_start(l, name) && !(raw_dash_pair && l->lookahead == '>');
}

static inline bool name_code_point(int32_t c) {
  return ident_start(c) || digit(c) || c == '-';
}

static inline bool name_tail(TSLexer *l, Name *name) {
  for (;;) {
    int32_t c = input(l);
    if (!name_code_point(c) && c != '\\' && !continues_undecodable(name, c))
      return true;
    if (!take_name_character(l, name, c)) return false;
  }
}

static inline bool digits(TSLexer *l) {
  bool zero = true;
  while (digit(l->lookahead)) {
    if (l->lookahead != '0') zero = false;
    advance(l);
  }
  return zero;
}

static inline bool read_exponent(TSLexer *l, Name *unit) {
  if (l->lookahead != 'e' && l->lookahead != 'E') return false;
  advance(l);
  int32_t sign = l->lookahead;
  if (sign == '+' || sign == '-') advance(l);
  if (digit(l->lookahead)) {
    digits(l);
    return true;
  }
  append(unit, 'e');
  if (sign == '-') append(unit, '-');
  if (sign != '+') name_tail(l, unit);
  return false;
}

static inline void skip_number(TSLexer *l) {
  Name unit = {0};
  digits(l);
  read_exponent(l, &unit);
  if (unit.length) return;
  take_leading_dash(l, &unit);
  if (name_start(l, &unit)) name_tail(l, &unit);
}

static inline void skip_token_ahead(TSLexer *l) {
  Name name = {0};
  switch (l->lookahead) {
    case '!':
      advance(l);
      skip_layout(l);
      name_tail(l, &name);
      skip_layout(l);
      return;
    case '|':
      advance(l);
      skip_comments(l);
      return;
    case '<':
      advance(l);
      if (l->lookahead == '!') advance(l);
      break;
    case '#':
      advance(l);
      name.prefixed = true;
      name_tail(l, &name);
      return;
    case '@':
      name.prefixed = true;
      advance(l);
      break;
    case '+':
    case '.':
      advance(l);
  }
  take_leading_dash(l, &name);
  if (digit(l->lookahead)) skip_number(l);
  else name_tail(l, &name);
  if (l->lookahead == '.') {
    advance(l);
    if (digit(l->lookahead)) skip_number(l);
  }
}

static inline void skip_slashes(TSLexer *l) {
  while (l->lookahead == '/') advance(l);
}

static inline bool finish_lookahead(TSLexer *l, bool matched) {
  if (l->lookahead == '/' && skip_layout(l)) skip_token_ahead(l);
  if (l->lookahead >= 0x80) advance(l);
  return matched;
}

static inline bool name_piece(TSLexer *l, const bool *v) {
  enum Token part = NAME_TEXT;
  enum Token last = LAST_NAME_TEXT;
  if (input(l) == -1) {
    do advance(l);
    while (input(l) == -1);
    l->mark_end(l);
    return emit(l, v, NAME_ERROR);
  }
  l->mark_end(l);
  if (l->lookahead == '\\') {
    part = NAME_ESCAPE;
    last = LAST_NAME_ESCAPE;
    advance(l);
    if (newline(l->lookahead)) return emit(l, v, NAME_END);
    if (input(l) == -1) {
      l->mark_end(l);
      return emit(l, v, BAD_ESCAPE);
    }
    if (hex_digit(l->lookahead) >= 0) return hex_escape_start(l, v);
    skip_escape(l);
  } else if (v[NTH_DASH] && l->lookahead == '-') {
    part = NTH_DASH;
    last = LAST_NTH_DASH;
    advance(l);
  } else if (v[NTH_DIGITS] && digit(l->lookahead)) {
    part = NTH_DIGITS;
    last = LAST_NTH_DIGITS;
    digits(l);
  } else {
    if (!name_code_point(input(l))) return emit(l, v, NAME_END);
    do advance(l);
    while (!v[NTH_DASH] && name_code_point(input(l)));
  }
  l->mark_end(l);
  int32_t next = input(l);
  bool more = next == -1 || name_code_point(next);
  if (next == '\\') {
    advance(l);
    more = !newline(l->lookahead);
    skip_slashes(l);
  }
  return emit(l, v, more ? part : last);
}

typedef struct {
  const char *name;
  enum Token token;
} Keyword;

static const Keyword value_keywords[] = {
  {"inherit", LEX_WIDE_KEYWORD},
  {"initial", LEX_WIDE_KEYWORD},
  {"revert", LEX_WIDE_KEYWORD},
  {"revert-layer", LEX_WIDE_KEYWORD},
  {"unset", LEX_WIDE_KEYWORD},
  {"e", LEX_CALC_KEYWORD},
  {"pi", LEX_CALC_KEYWORD},
  {"infinity", LEX_CALC_KEYWORD},
  {"-infinity", LEX_CALC_KEYWORD},
  {"nan", LEX_CALC_KEYWORD},
  {"none", LEX_NO_LIMIT},
  {"nearest", LEX_ROUNDING_STRATEGY},
  {"up", LEX_ROUNDING_STRATEGY},
  {"down", LEX_ROUNDING_STRATEGY},
  {"to-zero", LEX_ROUNDING_STRATEGY}
};

static const Keyword math_functions[] = {
  {"calc", LEX_UNARY_MATH_OPEN},
  {"progress", LEX_PROGRESS_OPEN},
  {"media-progress", LEX_MEDIA_PROGRESS_OPEN},
  {"container-progress", LEX_CONTAINER_PROGRESS_OPEN},
  {"sibling-index", LEX_SIBLING_OPEN},
  {"sibling-count", LEX_SIBLING_OPEN},
  {"random", LEX_RANDOM_OPEN},
  {"sin", LEX_UNARY_MATH_OPEN},
  {"cos", LEX_UNARY_MATH_OPEN},
  {"tan", LEX_UNARY_MATH_OPEN},
  {"asin", LEX_UNARY_MATH_OPEN},
  {"acos", LEX_UNARY_MATH_OPEN},
  {"atan", LEX_UNARY_MATH_OPEN},
  {"sqrt", LEX_UNARY_MATH_OPEN},
  {"exp", LEX_UNARY_MATH_OPEN},
  {"abs", LEX_UNARY_MATH_OPEN},
  {"sign", LEX_UNARY_MATH_OPEN},
  {"atan2", LEX_BINARY_MATH_OPEN},
  {"pow", LEX_BINARY_MATH_OPEN},
  {"mod", LEX_BINARY_MATH_OPEN},
  {"rem", LEX_BINARY_MATH_OPEN},
  {"min", LEX_LIST_MATH_OPEN},
  {"max", LEX_LIST_MATH_OPEN},
  {"hypot", LEX_LIST_MATH_OPEN},
  {"clamp", LEX_CLAMP_OPEN},
  {"round", LEX_ROUND_OPEN},
  {"log", LEX_LOG_OPEN}
};

static const char *const length_units[] = {
  "px",
  "cm",
  "mm",
  "q",
  "in",
  "pc",
  "pt",
  "em",
  "ex",
  "cap",
  "ch",
  "ic",
  "lh",
  "rem",
  "rex",
  "rcap",
  "rch",
  "ric",
  "rlh",
  "vw",
  "vh",
  "vi",
  "vb",
  "vmin",
  "vmax",
  "svw",
  "svh",
  "svi",
  "svb",
  "svmin",
  "svmax",
  "lvw",
  "lvh",
  "lvi",
  "lvb",
  "lvmin",
  "lvmax",
  "dvw",
  "dvh",
  "dvi",
  "dvb",
  "dvmin",
  "dvmax",
  "cqw",
  "cqh",
  "cqi",
  "cqb",
  "cqmin",
  "cqmax"
};

static const char *const syntax_types[] = {
  "angle",
  "color",
  "custom-ident",
  "image",
  "integer",
  "length",
  "length-percentage",
  "number",
  "percentage",
  "resolution",
  "string",
  "time",
  "url",
  "transform-function"
};

static inline enum Token substitution(const Name *name) {
  if (
    strcmp(name->keyword, "var") == 0 || strcmp(name->keyword, "inherit") == 0
  )
    return LEX_VARIABLE_OPEN;
  if (strcmp(name->keyword, "env") == 0) return LEX_ENV_OPEN;
  if (strcmp(name->keyword, "attr") == 0) return LEX_ATTR_OPEN;
  if (strcmp(name->keyword, "random-item") == 0) return LEX_RANDOM_ITEM_OPEN;
  if (strcmp(name->keyword, "if") == 0) return LEX_IF_OPEN;
  if (strncmp(name->keyword, "--", 2) == 0) return LEX_ORDINARY_OPEN;
  return ERROR_SENTINEL;
}

static inline bool
one_of(const Name *name, const char *const *words, size_t count) {
  for (size_t i = 0; i < count; i++)
    if (strcmp(name->keyword, words[i]) == 0) return true;
  return false;
}

static const Keyword names[] = {
  {"none", LEX_NONE_KEYWORD},
  {"i", LEX_MODIFIER},
  {"s", LEX_MODIFIER},
  {"of", LEX_OF},
  {"of", LEX_PROGRESS_OF},
  {"by", LEX_STEP_BY},
#ifndef CSS_INLINE
  {"to", LEX_SCOPE_TO},
  {"layer", LEX_LAYER_WORD},
  {"returns", LEX_RETURNS},
  {"from", LEX_FRAME_WORD},
  {"to", LEX_FRAME_WORD},
  {"fill", LEX_TIMELINE_RANGE},
  {"fit", LEX_TIMELINE_RANGE},
  {"cover", LEX_TIMELINE_RANGE},
  {"contain", LEX_TIMELINE_RANGE},
  {"entry", LEX_TIMELINE_RANGE},
  {"exit", LEX_TIMELINE_RANGE},
  {"entry-crossing", LEX_TIMELINE_RANGE},
  {"exit-crossing", LEX_TIMELINE_RANGE},
  {"device-cmyk", LEX_DEVICE_CMYK},
  {"left", LEX_PAGE_PSEUDO},
  {"right", LEX_PAGE_PSEUDO},
  {"first", LEX_PAGE_PSEUDO},
  {"blank", LEX_PAGE_PSEUDO},
  {"auto", LEX_NAVIGATION},
  {"none", LEX_NAVIGATION},
  {"true", LEX_BOOLEAN_VALUE},
  {"false", LEX_BOOLEAN_VALUE},
#endif
  {"not", LEX_LOGIC_NOT},
  {"else", LEX_BRANCH_ELSE},
  {"only", LEX_ONLY},
  {"and", LEX_LOGIC_AND},
  {"or", LEX_LOGIC_OR},
  {"odd", LEX_ODD_EVEN},
  {"even", LEX_ODD_EVEN},
  {"n", LEX_N},
  {"-n", LEX_NEGATIVE_N},
  {"n-", LEX_N_DASH},
  {"-n-", LEX_NEGATIVE_N_DASH}
};
static const char *const legacy_pseudos[] =
  {"before", "after", "first-line", "first-letter"};
#ifndef CSS_INLINE
static const Keyword at_keywords[] = {
  {"charset", LEX_CHARSET_KEYWORD},
  {"container", LEX_CONTAINER_KEYWORD},
  {"custom-media", LEX_CUSTOM_MEDIA_KEYWORD},
  {"else", LEX_ELSE_KEYWORD},
  {"function", LEX_FUNCTION_KEYWORD},
  {"import", LEX_IMPORT_KEYWORD},
  {"layer", LEX_LAYER_KEYWORD},
  {"media", LEX_MEDIA_KEYWORD},
  {"namespace", LEX_NAMESPACE_KEYWORD},
  {"property", LEX_PROPERTY_KEYWORD},
  {"keyframes", LEX_KEYFRAMES_KEYWORD},
  {"font-face", LEX_FONT_FACE_KEYWORD},
  {"viewport", LEX_VIEWPORT_KEYWORD},
  {"font-feature-values", LEX_FEATURES_KEYWORD},
  {"font-palette-values", LEX_PALETTE_KEYWORD},
  {"color-profile", LEX_PROFILE_KEYWORD},
  {"counter-style", LEX_COUNTER_KEYWORD},
  {"view-transition", LEX_VIEW_KEYWORD},
  {"position-try", LEX_POSITION_KEYWORD},
  {"page", LEX_PAGE_KEYWORD},
  {"top-left-corner", LEX_MARGIN_KEYWORD},
  {"top-left", LEX_MARGIN_KEYWORD},
  {"top-center", LEX_MARGIN_KEYWORD},
  {"top-right", LEX_MARGIN_KEYWORD},
  {"top-right-corner", LEX_MARGIN_KEYWORD},
  {"right-top", LEX_MARGIN_KEYWORD},
  {"right-middle", LEX_MARGIN_KEYWORD},
  {"right-bottom", LEX_MARGIN_KEYWORD},
  {"bottom-right-corner", LEX_MARGIN_KEYWORD},
  {"bottom-right", LEX_MARGIN_KEYWORD},
  {"bottom-center", LEX_MARGIN_KEYWORD},
  {"bottom-left", LEX_MARGIN_KEYWORD},
  {"bottom-left-corner", LEX_MARGIN_KEYWORD},
  {"left-bottom", LEX_MARGIN_KEYWORD},
  {"left-middle", LEX_MARGIN_KEYWORD},
  {"left-top", LEX_MARGIN_KEYWORD},
  {"stylistic", LEX_SINGLE_INDEX_KEYWORD},
  {"swash", LEX_SINGLE_INDEX_KEYWORD},
  {"ornaments", LEX_SINGLE_INDEX_KEYWORD},
  {"annotation", LEX_SINGLE_INDEX_KEYWORD},
  {"styleset", LEX_STYLESET_KEYWORD},
  {"character-variant", LEX_VARIANTS_KEYWORD},
  {"scope", LEX_SCOPE_KEYWORD},
  {"starting-style", LEX_STARTING_STYLE_KEYWORD},
  {"supports", LEX_SUPPORTS_KEYWORD},
  {"supports-condition", LEX_SUPPORTS_CONDITION_KEYWORD},
  {"when", LEX_WHEN_KEYWORD}
};
#endif
static const Keyword functions[] = {
  {"param", LEX_PARAM_OPEN},
  {"media", LEX_MEDIA_OPEN},
  {"supports", LEX_SUPPORTS_OPEN},
  {"selector", LEX_SELECTOR_OPEN},
  {"font-tech", LEX_FONT_TECH_OPEN},
  {"font-format", LEX_FONT_FORMAT_OPEN},
  {"at-rule", LEX_AT_RULE_OPEN},
  {"style", LEX_STYLE_OPEN},
#ifndef CSS_INLINE
  {"layer", LEX_LAYER_OPEN},
  {"src", LEX_SRC_OPEN},
  {"type", LEX_TYPE_FUNCTION_OPEN},
  {"nth", LEX_PAGE_NTH_OPEN},
  {"scroll-state", LEX_SCROLL_STATE_OPEN},
  {"anchored", LEX_ANCHORED_OPEN},
#endif
  {"is", LEX_FORGIVING_OPEN},
  {"where", LEX_FORGIVING_OPEN},
  {"not", LEX_NOT_OPEN},
  {"has", LEX_HAS_OPEN},
  {"host", LEX_HOST_OPEN},
  {"host-context", LEX_HOST_OPEN},
  {"slotted", LEX_SLOTTED_OPEN},
  {"part", LEX_PART_OPEN},
  {"highlight", LEX_HIGHLIGHT_OPEN},
  {"picker", LEX_PART_OPEN},
  {"cue", LEX_CUE_OPEN},
  {"cue-region", LEX_CUE_OPEN},
  {"scroll-button", LEX_SCROLL_BUTTON_OPEN},
  {"view-transition-old", LEX_TRANSITION_OPEN},
  {"view-transition-new", LEX_TRANSITION_OPEN},
  {"view-transition-group", LEX_TRANSITION_OPEN},
  {"view-transition-group-children", LEX_TRANSITION_OPEN},
  {"view-transition-image-pair", LEX_TRANSITION_OPEN},
  {"active-view-transition-type", LEX_TRANSITION_TYPE_OPEN},
  {"lang", LEX_LANG_OPEN},
  {"dir", LEX_IDENT_ARGUMENT_OPEN},
  {"state", LEX_IDENT_ARGUMENT_OPEN},
  {"current", LEX_CURRENT_OPEN},
  {"heading", LEX_HEADING_OPEN},
  {"nth-col", LEX_NTH_OPEN},
  {"nth-last-col", LEX_NTH_OPEN},
  {"nth-child", LEX_NTH_CHILD_OPEN},
  {"nth-last-child", LEX_NTH_CHILD_OPEN},
  {"nth-of-type", LEX_NTH_OPEN},
  {"nth-last-of-type", LEX_NTH_OPEN}
};

static inline enum Token keyword(
  const bool *v,
  const Name *name,
  const Keyword *table,
  size_t count,
  enum Token fallback
) {
  for (size_t i = 0; i < count; i++)
    if (v[table[i].token] && strcmp(name->keyword, table[i].name) == 0)
      return table[i].token;
  return fallback;
}

static inline enum Token final_delimiter(const bool *v, enum Token partial) {
  return v[partial] ? partial : DELIMITER;
}

static inline bool prefixed_name(TSLexer *l, const bool *v, int32_t prefix) {
  Name name = {.prefixed = true};
  advance(l);
  l->mark_end(l);
  take_leading_dash(l, &name);
  if (l->eof(l)) {
    enum Token partial = prefix == '@' ? AT_PREFIX
      : name.length                    ? HASH_DASH_PREFIX
                                       : final_delimiter(v, HASH_PREFIX);
    if (v[partial]) return emit(l, v, partial);
  }
  bool starts_ident = name_start(l, &name);
  if (!starts_ident && prefix == '@') return false;
  name_tail(l, &name);
  if (!name.length) return false;
  if (prefix == '@') {
    if (name.incomplete_escape) return emit(l, v, LEX_AT_KEYWORD_EOF);
#ifndef CSS_INLINE
    return emit(
      l,
      v,
      keyword(v, &name, at_keywords, ARRAY_LENGTH(at_keywords), LEX_AT_KEYWORD)
    );
#else
    return emit(l, v, LEX_AT_KEYWORD);
#endif
  }
  if (name.incomplete_escape)
    return emit(
      l,
      v,
      starts_ident && v[LEX_ID_HASH_EOF] ? LEX_ID_HASH_EOF : LEX_HASH_EOF
    );
  return emit(l, v, starts_ident && v[LEX_ID_HASH] ? LEX_ID_HASH : LEX_HASH);
}

static inline bool n_digits(const Name *name, unsigned start) {
  if (
    name->nondigit_tail ||
    strncmp(name->keyword + start, "n-", 2) != 0 ||
    name->length <= start + 2
  )
    return false;
  for (unsigned i = start + 2; i < name->length; i++)
    if (!digit(name->keyword[i])) return false;
  return true;
}

static inline bool scan_unicode_range(TSLexer *l, const bool *v) {
  if (hex_digit(l->lookahead) < 0 && l->lookahead != '?')
    return emit(l, v, LEX_IDENTIFIER);
  l->mark_end(l);
  unsigned count = take_hex_digits(l, NULL);
  if (count < 6 && l->lookahead == '?') return emit(l, v, RANGE_WILDCARD);
  if (l->lookahead == '-') {
    advance(l);
    if (hex_digit(l->lookahead) >= 0) return emit(l, v, RANGE_INTERVAL);
  }
  return emit(l, v, RANGE_SINGLE);
}

static inline bool skip_string(TSLexer *l, int32_t quote) {
  while (!l->eof(l)) {
    int32_t c = l->lookahead;
    if (newline(c)) return false;
    advance(l);
    if (c == quote) break;
    if (c == '\\') skip_escape(l);
  }
  return true;
}

static inline enum Token name_boundary_token(const bool *v) {
  if (v[TYPE_NAME_BOUNDARY]) return TYPE_NAME_BOUNDARY;
  return v[TYPE_NAME_GAP_BOUNDARY] ? TYPE_NAME_GAP_BOUNDARY : NAME_BOUNDARY;
}

static inline bool custom_name(const Name *name) {
  return strncmp(name->keyword, "--", 2) == 0;
}

static inline bool custom_ident(const Name *name) {
  if (strcmp(name->keyword, "default") == 0) return false;
  for (size_t i = 0; i < ARRAY_LENGTH(value_keywords); i++)
    if (
      value_keywords[i].token == LEX_WIDE_KEYWORD &&
      strcmp(name->keyword, value_keywords[i].name) == 0
    )
      return false;
  return true;
}

static inline bool container_name(const Name *name) {
  static const char *const reserved[] = {"none", "not", "and", "or"};
  return custom_ident(name) && !one_of(name, reserved, ARRAY_LENGTH(reserved));
}

static inline bool custom_name_follows(TSLexer *l, Name *name) {
  return (l->lookahead == '-' || l->lookahead == '\\') &&
    name_tail(l, name) &&
    custom_name(name);
}

static inline enum Token
function_start(TSLexer *l, const bool *v, const Name *name) {
  advance(l);
#ifndef CSS_INLINE
  if (v[LEX_SIGNATURE_OPEN] && custom_name(name)) return LEX_SIGNATURE_OPEN;
#endif
  if (v[LEX_VARIABLE_OPEN]) {
    enum Token token = substitution(name);
    if (token != ERROR_SENTINEL) return token;
  }
  if (v[LEX_UNARY_MATH_OPEN]) {
    enum Token math = keyword(
      v,
      name,
      math_functions,
      ARRAY_LENGTH(math_functions),
      LEX_ORDINARY_OPEN
    );
    if (math != LEX_ORDINARY_OPEN) return math;
  }
  if (strcmp(name->keyword, "url") != 0) {
    return keyword(
      v,
      name,
      functions,
      ARRAY_LENGTH(functions),
      LEX_ORDINARY_OPEN
    );
  }
  skip_spaces(l);
  return l->lookahead == '"' || l->lookahead == '\'' ? LEX_QUOTED_URL_OPEN
                                                     : LEX_URL_START;
}

static inline bool extend_escape(const Name *name, unsigned c) {
  for (unsigned i = 0; i < name->escape_room; i++) {
    c >>= 4;
    if (c == name->escape_prefix) return true;
  }
  return false;
}

static inline bool word_prefix(const Name *name, const char *word) {
  size_t length = strlen(word);
  if (name->length > length) return false;
  if (name->length < length && !strncmp(name->keyword, word, name->length))
    return true;
  size_t last = name->length - 1;
  if (strncmp(name->keyword, word, last) != 0) return false;
  unsigned c = (unsigned char)word[last];
  return extend_escape(name, c) ||
    (between((int32_t)c, 'a', 'z') && extend_escape(name, c - 'a' + 'A'));
}

static inline bool nth_n_prefix(const Name *name, bool negative) {
  const char *base = negative ? "-n-" : "n-";
  if (word_prefix(name, base)) return true;
  size_t length = strlen(base);
  if (
    !name->escape_room ||
    strncmp(name->keyword, base, length) ||
    (name->nondigit_tail && !name->truncated_escape)
  )
    return false;
  size_t fixed_length =
    name->truncated_escape ? name->length : name->length - 1;
  for (size_t i = length; i < fixed_length; i++)
    if (!digit(name->keyword[i])) return false;
  return extend_escape(name, '0');
}

#ifndef CSS_INLINE
static inline enum Token
restricted_property(TSLexer *, const bool *, const Name *);
#endif
static inline unsigned short
lookup_value(const ValueEntry *, size_t, const char *);
static inline unsigned short property_rule(const Name *name);

enum ValueMode { NO_BLOCK, ALLOW_BLOCK, TYPED_PROPERTY };
static inline bool ordinary_value_follows(TSLexer *l, enum ValueMode mode);

static inline enum Token
identifier_token(TSLexer *l, const bool *v, const Name *name, bool complete) {
  if (l->eof(l)) {
    if (v[OF_PREFIX] && word_prefix(name, "of")) return OF_PREFIX;
    if (
      v[MODIFIER_PREFIX] && (word_prefix(name, "i") || word_prefix(name, "s"))
    )
      return MODIFIER_PREFIX;
    if (
      v[NTH_PREFIX] && (word_prefix(name, "odd") || word_prefix(name, "even"))
    )
      return NTH_PREFIX;
    if (
      keyword(v, name, names, ARRAY_LENGTH(names), LEX_IDENTIFIER) ==
        LEX_IDENTIFIER &&
      !n_digits(name, 0) &&
      !n_digits(name, 1)
    ) {
      if (v[NTH_N_PREFIX] && nth_n_prefix(name, false)) return NTH_N_PREFIX;
      if (
        v[NTH_PREFIX] && (nth_n_prefix(name, false) || nth_n_prefix(name, true))
      )
        return NTH_PREFIX;
    }
  }
  if (v[LEX_VARIABLE_NAME]) {
    if (custom_name(name) && name->length > 2)
      return name->incomplete_escape ? LEX_VARIABLE_NAME_EOF
                                     : LEX_VARIABLE_NAME;
    if (l->eof(l) && (custom_name(name) || word_prefix(name, "--")))
      return REFERENCE_PREFIX;
  }
  if (name->incomplete_escape) return LEX_IDENTIFIER_EOF;
#ifndef CSS_INLINE
  if (v[LEX_DASHED_NAME] && custom_name(name) && name->length > 2)
    return LEX_DASHED_NAME;
  if (v[LEX_PAGE_NAME]) return LEX_PAGE_NAME;
  if (v[LEX_FAMILY_WORD] && custom_ident(name)) return LEX_FAMILY_WORD;
  if (v[LEX_KEYFRAMES_NAME] || v[LEX_COUNTER_NAME] || v[LEX_VIEW_TYPE]) {
    static const char *const reserved[] = {
      "decimal",
      "disc",
      "square",
      "circle",
      "disclosure-open",
      "disclosure-closed"
    };
    if (custom_ident(name) && strcmp(name->keyword, "none") != 0) {
      if (v[LEX_KEYFRAMES_NAME]) return LEX_KEYFRAMES_NAME;
      if (
        v[LEX_COUNTER_NAME] && !one_of(name, reserved, ARRAY_LENGTH(reserved))
      )
        return LEX_COUNTER_NAME;
      if (v[LEX_VIEW_TYPE] && strncmp(name->keyword, "-ua-", 4) != 0)
        return LEX_VIEW_TYPE;
    }
  }
  if (complete && (v[LEX_POSITION_NAME] || v[LEX_BLOCKED_NAME]))
    return restricted_property(l, v, name);
  if (complete && (v[LEX_SYNTAX_NAME] || v[LEX_NAVIGATION_NAME])) {
    static const Keyword descriptors[] = {
      {"syntax", LEX_SYNTAX_NAME},
      {"inherits", LEX_INHERITS_NAME},
      {"navigation", LEX_NAVIGATION_NAME},
      {"types", LEX_TYPES_NAME}
    };
    enum Token descriptor =
      keyword(v, name, descriptors, ARRAY_LENGTH(descriptors), LEX_IDENTIFIER);
    if (descriptor != LEX_IDENTIFIER && skip_gap(l) && l->lookahead == ':')
      return descriptor;
  }
#endif
  if (v[LEX_SCROLL_DIRECTION]) {
    static const char *const directions[] = {
      "left",
      "right",
      "up",
      "down",
      "inline-start",
      "inline-end",
      "block-start",
      "block-end"
    };
    if (one_of(name, directions, ARRAY_LENGTH(directions)))
      return LEX_SCROLL_DIRECTION;
  }
  if (v[LEX_CACHE_NAME] && custom_name(name)) return LEX_CACHE_NAME;
  if (v[LEX_PER_ELEMENT] && strcmp(name->keyword, "per-element") == 0)
    return LEX_PER_ELEMENT;
  if (v[LEX_ATTR_NAME]) {
    if (v[LEX_ATTRIBUTE_PREFIX] && skip_layout(l) && l->lookahead == '|')
      return LEX_ATTRIBUTE_PREFIX;
    return LEX_ATTR_NAME;
  }
  if (v[LEX_SYNTAX_KEYWORD]) return LEX_SYNTAX_KEYWORD;
  if (v[LEX_ENVIRONMENT_NAME] && custom_ident(name))
    return LEX_ENVIRONMENT_NAME;
  if (
    v[LEX_LINE_NAME] &&
    custom_ident(name) &&
    strcmp(name->keyword, "span") != 0 &&
    strcmp(name->keyword, "auto") != 0
  )
    return LEX_LINE_NAME;
  if (v[LEX_WIDE_KEYWORD] || v[LEX_CALC_KEYWORD]) {
    enum Token value = keyword(
      v,
      name,
      value_keywords,
      ARRAY_LENGTH(value_keywords),
      LEX_IDENTIFIER
    );
    if (value == LEX_ROUNDING_STRATEGY || value == LEX_NO_LIMIT) {
      if (
        !skip_layout(l) ||
        !(l->eof(l) || l->lookahead == ',' || l->lookahead == ')')
      )
        return LEX_IDENTIFIER;
    }
    if (value != LEX_IDENTIFIER) return value;
  }
  if (v[LEX_NTH_NAME] && strcmp(name->keyword, "of") == 0) return LEX_OF;
  if (
    v[BEFORE_LOGIC] &&
    (strcmp(name->keyword, "and") == 0 || strcmp(name->keyword, "or") == 0)
  )
    return BEFORE_LOGIC;
#ifndef CSS_INLINE
  if (v[LEX_CONTAINER_NAME] && container_name(name)) return LEX_CONTAINER_NAME;
#endif
  if (v[LEX_EXTENSION_NAME] && custom_name(name)) return LEX_EXTENSION_NAME;
  if (
    v[LEX_IMPORTANT_KEYWORD] &&
    strcmp(name->keyword, "important") == 0 &&
    skip_layout(l) &&
    (l->lookahead == ')' || l->eof(l))
  )
    return LEX_IMPORTANT_KEYWORD;
  if (
    (v[LEX_CONDITION_NAME] || (v[LEX_SELECTOR_OPEN] && v[LEX_IDENTIFIER])) &&
    (custom_name(name) || strcmp(name->keyword, "not") == 0) &&
    skip_layout(l)
  ) {
    if (l->lookahead == ':') return LEX_IDENTIFIER;
    if (
      v[LEX_CONDITION_NAME] &&
      custom_name(name) &&
      (l->lookahead == ')' || l->eof(l))
    )
      return LEX_CONDITION_NAME;
  }
  if (v[LEX_FONT_TECH]) {
    static const char *const tech[] = {
      "features-opentype",
      "features-aat",
      "features-graphite",
      "color-colrv0",
      "color-colrv1",
      "color-svg",
      "color-sbix",
      "color-cbdt",
      "variations",
      "palettes",
      "incremental"
    };
    if (one_of(name, tech, ARRAY_LENGTH(tech))) return LEX_FONT_TECH;
  }
  if (v[LEX_FONT_FORMAT]) {
    static const char *const formats[] = {
      "collection",
      "embedded-opentype",
      "opentype",
      "svg",
      "truetype",
      "woff",
      "woff2"
    };
    if (one_of(name, formats, ARRAY_LENGTH(formats))) return LEX_FONT_FORMAT;
  }
  if (
    v[LEX_STYLE_NAME] &&
    skip_layout(l) &&
    (l->lookahead == ':' || l->lookahead == ')' || l->eof(l))
  )
    return LEX_STYLE_NAME;
#ifndef CSS_INLINE
  if (
    v[LEX_MEDIA_BOOLEAN] &&
    (strcmp(name->keyword, "true") == 0 ||
      strcmp(name->keyword, "false") == 0) &&
    skip_layout(l) &&
    (l->lookahead == ';' ||
      l->lookahead == '}' ||
      l->lookahead == '{' ||
      l->eof(l))
  )
    return LEX_MEDIA_BOOLEAN;
#endif
  if (v[LEX_MEDIA_TYPE]) {
    static const char *const reserved[] = {"only", "not", "and", "or", "layer"};
    if (!one_of(name, reserved, ARRAY_LENGTH(reserved))) return LEX_MEDIA_TYPE;
  }
  bool custom = v[LEX_CUSTOM_NAME] && custom_name(name);
  bool range =
    v[LEX_UNICODE_RANGE_NAME] && strcmp(name->keyword, "unicode-range") == 0;
  enum Token property =
    v[LEX_LINK_NAME] && strcmp(name->keyword, "link-parameters") == 0
    ? LEX_LINK_NAME
    : LEX_IDENTIFIER;
  if (v[LEX_TYPED_NAME] && property_rule(name)) property = LEX_TYPED_NAME;
#ifndef CSS_INLINE
  for (size_t i = 0; i < ARRAY_LENGTH(descriptor_tables); i++) {
    const DescriptorTable *table = &descriptor_tables[i];
    if (
      v[table->token] &&
      lookup_value(table->values, table->count, name->keyword)
    ) {
      property = table->token;
      break;
    }
  }
#endif
  bool typed = property != LEX_IDENTIFIER;
  if (
    complete && (custom || range || typed) && skip_gap(l) && l->lookahead == ':'
  ) {
    if (custom) return LEX_CUSTOM_NAME;
    advance(l);
    if (ordinary_value_follows(l, typed ? TYPED_PROPERTY : ALLOW_BLOCK))
      return typed ? property : LEX_UNICODE_RANGE_NAME;
  }
  if (v[LEX_N_DIGITS] && n_digits(name, 0)) return LEX_N_DIGITS;
  if (v[LEX_NEGATIVE_N_DIGITS] && name->keyword[0] == '-' && n_digits(name, 1))
    return LEX_NEGATIVE_N_DIGITS;
  if (l->eof(l) && v[LEX_ELEMENT_NAME_EOF]) return LEX_ELEMENT_NAME_EOF;
  enum Token token = keyword(
    v,
    name,
    names,
    ARRAY_LENGTH(names),
    v[LEX_NTH_NAME] ? LEX_NTH_NAME : LEX_IDENTIFIER
  );
  if (
    token == LEX_IDENTIFIER &&
    v[PLAIN_IDENTIFIER] &&
    complete &&
    !name->needs_spelling &&
    !custom &&
    !range &&
    !typed
  ) {
    l->mark_end(l);
    return PLAIN_IDENTIFIER;
  }
  return token;
}

static inline enum Token function_or_boundary(
  TSLexer *l,
  const bool *v,
  const Name *name,
  bool name_boundary
) {
  enum Token token = function_start(l, v, name);
  if (token == LEX_URL_START) {
    if (v[PSEUDO_URL_NAME_BOUNDARY] && l->eof(l))
      return PSEUDO_URL_NAME_BOUNDARY;
    skip_slashes(l);
  }
  return name_boundary && !v[token] ? name_boundary_token(v) : token;
}

static inline bool ident_like(
  TSLexer *l,
  const bool *v,
  Name *name,
  bool name_boundary,
  bool bounded,
  const char *channels
) {
  bool raw_dash_pair = name->length == 1 && l->lookahead == '-';
  bool range_prefix = bounded &&
    !name->length &&
    (v[RANGE_SINGLE] || v[RANGE_INTERVAL] || v[RANGE_WILDCARD]) &&
    (l->lookahead == 'u' || l->lookahead == 'U');
  bool plain_escape = !name->length && l->lookahead == '\\';
  if (!name_start(l, name)) {
    if (name_boundary && (name->length || plain_escape))
      return emit(l, v, name_boundary_token(v));
    if (!plain_escape) {
      if (!name->length) advance(l);
      return false;
    }
    l->mark_end(l);
    return emit(l, v, INVALID_ESCAPE_TOKEN);
  }
  if (raw_dash_pair && l->lookahead == '>') {
    if (name_boundary) return emit(l, v, name_boundary_token(v));
    advance(l);
    l->mark_end(l);
    return emit(l, v, CDC);
  }
  if (range_prefix && l->lookahead == '+') {
    advance(l);
    return scan_unicode_range(l, v);
  }
  bool complete = name_tail(l, name);
  if (v[ITEM_START]) {
    int32_t next = input(l);
    if (!complete || (next != ':' && next != '('))
      return emit(l, v, ITEM_START);
  }
  if (
    channels &&
    v[LEX_CALC_KEYWORD] &&
    l->lookahead != '(' &&
    (strcmp(channels, "size") == 0
        ? strcmp(name->keyword, "size") == 0
        : (name->length == 1 && strchr(channels, name->keyword[0])) ||
          strcmp(name->keyword, "alpha") == 0)
  )
    return emit(l, v, LEX_CALC_KEYWORD);
  if (!complete || l->lookahead != '(')
    return emit(l, v, identifier_token(l, v, name, complete));
  return emit(l, v, function_or_boundary(l, v, name, name_boundary));
}

static inline enum Token
number_token(const bool *v, bool integer, bool has_sign) {
  enum Token token = has_sign ? LEX_SIGNED_INTEGER : LEX_SIGNLESS_INTEGER;
  return integer && v[token] ? token : LEX_NUMBER;
}

static inline enum Token dimension_token(const Name *unit) {
  return unit->incomplete_escape ? LEX_DIMENSION_EOF : LEX_DIMENSION;
}

static inline bool
numeric(TSLexer *l, const bool *v, bool fraction, bool has_sign) {
  bool integer = !fraction;
  digits(l);
  if (!fraction && l->lookahead == '.') {
    advance(l);
    if (!digit(l->lookahead))
      return emit(l, v, number_token(v, integer, has_sign));
    integer = false;
    digits(l);
  }
  Name unit = {0};
  if (read_exponent(l, &unit)) integer = false;
  if (unit.length) return emit(l, v, dimension_token(&unit));
  if (l->lookahead == '%') return emit(l, v, PERCENTAGE_NUMBER);
  take_leading_dash(l, &unit);
  if (unit.length && l->eof(l) && v[LEX_DASHED_NUMBER])
    return emit(l, v, LEX_DASHED_NUMBER);
  if (!name_start(l, &unit))
    return emit(l, v, number_token(v, integer, has_sign));
  name_tail(l, &unit);
  if (integer) {
    if (v[LEX_N_DIMENSION] && strcmp(unit.keyword, "n") == 0)
      return emit(l, v, LEX_N_DIMENSION);
    if (v[LEX_N_DASH_DIMENSION] && strcmp(unit.keyword, "n-") == 0)
      return emit(l, v, LEX_N_DASH_DIMENSION);
    if (v[LEX_N_DIGITS_DIMENSION] && n_digits(&unit, 0))
      return emit(l, v, LEX_N_DIGITS_DIMENSION);
    if (l->eof(l) && v[NTH_PREFIX] && nth_n_prefix(&unit, false))
      return emit(l, v, NTH_PREFIX);
  }
  return emit(l, v, dimension_token(&unit));
}

static inline bool comment_part(TSLexer *l, const bool *v, bool bounded) {
  bool consumed = false;
  while (input(l) >= 0) {
    int32_t c = l->lookahead;
    advance(l);
    if (c == '*' && l->lookahead == '/') {
      if (consumed || !bounded) break;
      advance(l);
      return emit(l, v, COMMENT_CLOSE);
    }
    consumed = true;
    l->mark_end(l);
  }
  return consumed && emit(l, v, COMMENT_CONTENT);
}

static inline bool string_part(
  TSLexer *l,
  const bool *v,
  int32_t quote,
  enum Token text,
  enum Token close
) {
  if (l->lookahead == quote) {
    advance(l);
    l->mark_end(l);
    return finish_lookahead(l, emit(l, v, close));
  }
  while (
    input(l) >= 0 &&
    l->lookahead != quote &&
    l->lookahead != '\\' &&
    !newline(l->lookahead)
  )
    advance(l);
  return emit(l, v, text);
}

static inline bool url_forbidden(int32_t c) {
  return c == '"' ||
    c == '\'' ||
    c == '(' ||
    between(c, 1, 8) ||
    c == 11 ||
    between(c, 14, 31) ||
    c == 127;
}

static inline bool skip_url_close(TSLexer *l) {
  advance(l);
  return finish_lookahead(l, false);
}

static inline bool url_part(TSLexer *l, const bool *v, bool bounded) {
  if (v[BAD_URL_REMNANTS]) {
    bool consumed = false;
    while (input(l) >= 0 && l->lookahead != ')') {
      int32_t c = l->lookahead;
      advance(l);
      if (c == '\\' && !newline(l->lookahead)) {
        if (input(l) == -1)
          return emit(l, v, consumed ? BAD_URL_REMNANTS : BAD_ESCAPE);
        skip_escape(l);
      }
      consumed = true;
      l->mark_end(l);
    }
    return consumed ? emit(l, v, BAD_URL_REMNANTS) : skip_url_close(l);
  }
  if (space(l->lookahead)) {
    skip_spaces(l);
    if (v[UNEXPECTED_SPACE] && !l->eof(l) && l->lookahead != ')')
      return emit(l, v, UNEXPECTED_SPACE);
    return bounded && emit(l, v, SPACE);
  }
  if (url_forbidden(l->lookahead)) {
    advance(l);
    return emit(l, v, BAD_URL_CHARACTER);
  }
  bool consumed = false;
  while (
    input(l) >= 0 &&
    l->lookahead != '\\' &&
    l->lookahead != ')' &&
    !space(l->lookahead) &&
    !url_forbidden(l->lookahead)
  ) {
    advance(l);
    consumed = true;
  }
  return consumed ? emit(l, v, URL_CONTENT) : skip_url_close(l);
}

static inline bool name_ahead(TSLexer *l, Name *name) {
  if (!identifier_start(l, name)) return name->length == 1 && l->eof(l);
  name_tail(l, name);
  return true;
}

static inline bool identifier_ahead(TSLexer *l) {
  Name name = {0};
  return name_ahead(l, &name) && l->lookahead != '(';
}

static inline bool element_colon(TSLexer *l, const bool *v) {
  advance(l);
  if (l->lookahead == ':') return false;
  l->mark_end(l);
  if (!skip_comments(l)) return false;
  if (l->lookahead == ':') return emit(l, v, ELEMENT_COLON);
  Name name = {0};
  if (name_ahead(l, &name) && l->lookahead != '(')
    for (size_t i = 0; i < ARRAY_LENGTH(legacy_pseudos); i++)
      if (strcmp(name.keyword, legacy_pseudos[i]) == 0)
        return emit(l, v, ELEMENT_COLON);
  return false;
}

static inline bool reference_follows(TSLexer *l) {
  if (l->lookahead != '|') {
    Name prefix = {0};
    if (!identifier_start(l, &prefix) || !name_tail(l, &prefix)) return false;
    if (!skip_comments(l)) return true;
    if (l->lookahead != '|') return false;
  }
  advance(l);
  Name local = {0};
  return skip_comments(l) &&
    identifier_start(l, &local) &&
    name_tail(l, &local) &&
    !skip_comments(l);
}

static inline bool column_follows(TSLexer *l) {
  advance(l);
  return skip_comments(l) && l->lookahead == '|';
}

static inline bool combinator_follows(TSLexer *l) {
  int32_t c = l->lookahead;
  if (c == '|') return column_follows(l);
  if (c != '>' && c != '+' && c != '~') return false;
  advance(l);
  if (c == '+' && l->lookahead == '.') advance(l);
  return c != '+' || !digit(l->lookahead);
}

static inline bool unit_follows(TSLexer *l) {
  int32_t c = input(l);
  if (c == '#') {
    Name name = {.prefixed = true};
    advance(l);
    name_tail(l, &name);
    return name.length || l->eof(l);
  }
  if (c == '.') {
    advance(l);
    return !digit(l->lookahead);
  }
  return c == '&' || c == '*' || c == '[' || c == ':' || identifier_ahead(l);
}

static inline enum Token selector_space(TSLexer *l) {
  int32_t c = l->lookahead;
  if (c == '{') return SPACE_BEFORE_BRACE;
  if (combinator_follows(l)) return SPACE_BEFORE_COMBINATOR;
  if (c == '+' || (c != '|' && !unit_follows(l))) return SPACE;
  return DESCENDANT_COMBINATOR;
}

static inline bool name_boundary_after_comments(TSLexer *l, const bool *v) {
  skip_comment(l);
  bool comments = skip_comments(l);
  if (l->eof(l)) return emit(l, v, END);
  enum Token token = NAME_BOUNDARY;
  if (comments) {
    int32_t c = input(l);
    Name name = {0};
    if (c == -1) {
      token = SELECTOR_NAME_COMMENTS;
    } else if (name_ahead(l, &name)) {
      if (l->lookahead != '(') token = SELECTOR_NAME_COMMENTS;
      else {
        token = function_or_boundary(l, v, &name, true);
        if (token != NAME_BOUNDARY && token != PSEUDO_URL_NAME_BOUNDARY)
          token = SELECTOR_NAME_COMMENTS;
      }
    }
  }
  return finish_lookahead(l, emit(l, v, token));
}

static inline enum Token end_token(const bool *v) {
  return v[LAYOUT_END] ? LAYOUT_END : END;
}

static inline bool
before_component(TSLexer *l, const bool *v, enum Token token) {
  l->mark_end(l);
  if (l->lookahead == '/') {
    advance(l);
    if (l->lookahead == '*')
      return token == NAME_BOUNDARY &&
        v[SELECTOR_NAME_COMMENTS] &&
        name_boundary_after_comments(l, v);
    if (l->eof(l)) {
      if (v[FINAL_SLASH]) {
        l->mark_end(l);
        return emit(l, v, FINAL_SLASH);
      }
      token = end_token(v);
    }
  }
  return finish_lookahead(l, emit(l, v, token));
}

static inline bool matcher_start(int32_t c) {
  return c == '=' || c == '~' || c == '|' || c == '^' || c == '$' || c == '*';
}

static inline enum Token priority_name(TSLexer *l) {
  bool layout = skip_layout(l);
  if (l->eof(l)) return PARTIAL_BANG;
  Name name = {0};
  if (!layout || !name_start(l, &name) || !name_tail(l, &name))
    return ERROR_SENTINEL;
  if (strcmp(name.keyword, "important") != 0)
    return l->eof(l) && word_prefix(&name, "important") ? PARTIAL_BANG
                                                        : ERROR_SENTINEL;
  return IMPORTANT_BANG;
}

static inline bool declaration_end(int32_t c) {
#ifdef CSS_INLINE
  return c == ';';
#else
  return c == ';' || c == '}';
#endif
}

static inline enum Token priority_suffix(TSLexer *l) {
  enum Token token = priority_name(l);
  if (token == IMPORTANT_BANG) {
    bool layout = skip_layout(l);
#ifdef CSS_INLINE
    if (!layout && l->eof(l)) return PARTIAL_BANG;
#endif
    if (!layout || !(l->eof(l) || declaration_end(l->lookahead)))
      token = ERROR_SENTINEL;
  }
  if (token == ERROR_SENTINEL) skip_token_ahead(l);
  return token;
}

static inline bool nth_plus(TSLexer *l, const bool *v) {
  l->mark_end(l);
  do {
    while (input(l) == -1) advance(l);
    if (!skip_comments(l)) return emit(l, v, l->eof(l) ? FINAL_PLUS : NTH_PLUS);
  } while (input(l) == -1);
  if (l->eof(l)) return emit(l, v, FINAL_PLUS);
  Name name = {0};
  return emit(l, v, name_ahead(l, &name) ? NTH_SIGN : NTH_PLUS);
}

static inline bool standalone_sign(TSLexer *l, int32_t sign) {
  int32_t c = input(l);
  if (c == '.') {
    advance(l);
    return !digit(l->lookahead);
  }
  return !digit(c) &&
    (sign == '+' || (c != '-' && c != '\\' && !ident_start(c)));
}

static inline bool sum_follows(TSLexer *l) {
  if (!skip_layout(l)) return false;
  int32_t sign = l->lookahead;
  if (sign != '+' && sign != '-') return false;
  advance(l);
  return standalone_sign(l, sign);
}

static inline bool token_start(
  TSLexer *l,
  const bool *v,
  int32_t c,
  bool name_boundary,
  bool bounded,
  const char *channels
) {
  if (c == '*' && v[BEFORE_MATH_OPERATOR])
    return emit(l, v, BEFORE_MATH_OPERATOR);
  if (c == '/') {
    advance(l);
    if (v[BEFORE_MATH_OPERATOR] && l->lookahead != '*')
      return emit(l, v, BEFORE_MATH_OPERATOR);
    if (v[NO_LEFT_SPACE]) return false;
    if (v[BEFORE_COMMENT] && l->lookahead == '*')
      return emit(l, v, BEFORE_COMMENT);
    if (v[REFERENCE_SLASH] && !l->eof(l)) {
      l->mark_end(l);
      return reference_follows(l) && emit(l, v, REFERENCE_SLASH);
    }
    l->mark_end(l);
    return l->eof(l) && emit(l, v, final_delimiter(v, FINAL_SLASH));
  }
#ifndef CSS_INLINE
  if (c == '<') {
    const char *rest = "!--";
    advance(l);
    l->mark_end(l);
    while (*rest && l->lookahead == *rest) {
      advance(l);
      rest++;
    }
    return *rest && l->eof(l) && emit(l, v, final_delimiter(v, CDO_PREFIX));
  }
#endif
  if (c == '@' || c == '#') return prefixed_name(l, v, c);
  if (digit(c)) return numeric(l, v, false, false);
  Name name = {0};
  if (c == '-' || c == '+' || c == '.') {
    advance(l);
    if (c != '.' && (v[BEFORE_MATH_OPERATOR] || v[NO_LEFT_SPACE])) {
      bool fraction = l->lookahead == '.';
      if (standalone_sign(l, c)) {
        if (v[BEFORE_MATH_SIGN]) return emit(l, v, BEFORE_MATH_SIGN);
        return emit(
          l,
          v,
          v[BEFORE_MATH_OPERATOR] ? BEFORE_MATH_OPERATOR : NO_LEFT_SPACE
        );
      }
      if (fraction) return numeric(l, v, true, true);
    }
    if (l->eof(l) && c != '.') {
      enum Token partial = c == '-' ? FINAL_DASH : DELIMITER;
      if (c == '+') partial = FINAL_PLUS;
      l->mark_end(l);
      return emit(l, v, final_delimiter(v, partial));
    }
    if (name_boundary && (digit(l->lookahead) || l->lookahead == '.'))
      return emit(l, v, name_boundary_token(v));
    if (digit(l->lookahead)) return numeric(l, v, c == '.', c != '.');
    if (c != '.' && l->lookahead == '.') {
      advance(l);
      return digit(l->lookahead) && numeric(l, v, true, true);
    }
    if (c == '+' && v[NTH_PLUS]) return nth_plus(l, v);
    if (c != '-') return false;
    append(&name, '-');
  }
  return ident_like(l, v, &name, name_boundary, bounded, channels);
}

static inline bool boundary_character(int32_t c) {
  return space(c) || c == '/' || c == '!' || c == ';' || c == '}';
}

typedef struct {
  TSLexer lexer;
  TSLexer *source;
  uint64_t count;
  uint64_t limit;
  uint64_t marked;
  bool has_mark;
} ValueLexer;

static inline bool value_eof(const TSLexer *lexer) {
  const ValueLexer *v = (const ValueLexer *)lexer;
  return v->source->eof(v->source) ||
    (v->count == v->limit && boundary_character(v->source->lookahead));
}

static inline void value_advance(TSLexer *lexer, bool skip) {
  ValueLexer *v = (ValueLexer *)lexer;
  int32_t c = lexer->lookahead;
  if (boundary_character(c)) v->count++;
  v->source->advance(v->source, skip);
  lexer->lookahead = value_eof(lexer) ? 0 : v->source->lookahead;
}

static inline void value_mark(TSLexer *lexer) {
  ValueLexer *v = (ValueLexer *)lexer;
  v->marked = v->count;
  v->has_mark = true;
  v->source->mark_end(v->source);
}

static inline ValueLexer value_lexer(TSLexer *source, uint64_t limit) {
  ValueLexer v = {
    .lexer =
      {.advance = value_advance, .mark_end = value_mark, .eof = value_eof},
    .source = source,
    .limit = limit
  };
  v.lexer.lookahead = value_eof(&v.lexer) ? 0 : source->lookahead;
  return v;
}

static inline void skip_url(TSLexer *l) {
  while (!l->eof(l)) {
    int32_t c = l->lookahead;
    advance(l);
    if (c == ')') break;
    if (c == '\\' && !newline(l->lookahead)) skip_escape(l);
  }
}

enum {
  VALUE_SPACE = -3,
  VALUE_COMMENT = -4,
  VALUE_ATOM = -5,
  IMPORTANT_NAME = -6,
  SUBSTITUTION_NAME = -7
};

static inline int32_t ordinary_token(TSLexer *l, bool cdo_tail) {
  int32_t c = input(l);
  if (space(c)) {
    take_space(l);
    return VALUE_SPACE;
  }
  if (c == '/') {
    advance(l);
    if (l->lookahead != '*') return c;
    skip_comment(l);
    return VALUE_COMMENT;
  }
  if (c == '"' || c == '\'') {
    advance(l);
    skip_string(l, c);
    return VALUE_ATOM;
  }
  bool prefixed = c == '@' || c == '#';
  if (!name_code_point(c) && c != '\\' && !prefixed) {
    advance(l);
    return c;
  }

  Name name = {.prefixed = prefixed};
  if (prefixed) advance(l);
  if (c != '#') {
    take_leading_dash(l, &name);
    if (cdo_tail && c == '-' && l->lookahead == '-') {
      advance(l);
      return VALUE_ATOM;
    }
    if (digit(l->lookahead)) {
      skip_number(l);
      return VALUE_ATOM;
    }
  }
  bool complete = name_tail(l, &name);
  if (l->lookahead != '(' || !complete)
    return complete && !prefixed && strcmp(name.keyword, "important") == 0
      ? IMPORTANT_NAME
      : VALUE_ATOM;

  if (prefixed) return VALUE_ATOM;
  if (substitution(&name) != ERROR_SENTINEL) return SUBSTITUTION_NAME;
  if (strcmp(name.keyword, "url") != 0) return VALUE_ATOM;
  advance(l);
  skip_spaces(l);
  if (l->lookahead == '"' || l->lookahead == '\'') return '(';
  skip_url(l);
  return VALUE_ATOM;
}

typedef struct {
  uint64_t remaining;
  uint64_t priority;
  bool at_eof;
  bool substituted;
} ValueBounds;

enum { BOUNDS_SIZE = offsetof(ValueBounds, at_eof) + sizeof(bool) };

typedef struct {
  ValueBounds bounds;
  bool after_pseudo_url_boundary;
  unsigned short depth;
  unsigned short states
    [(TREE_SITTER_SERIALIZATION_BUFFER_SIZE - BOUNDS_SIZE - 2) /
      sizeof(unsigned short)];
} Scanner;

typedef struct {
  const char *kind;
  Name name;
  bool call;
} ValueToken;

static inline unsigned short
lookup_value(const ValueEntry *table, size_t count, const char *name) {
  size_t first = 0;
  while (first < count) {
    size_t mid = first + (count - first) / 2;
    int order = strcmp(name, table[mid].name);
    if (!order) return table[mid].state;
    if (order < 0) count = mid;
    else first = mid + 1;
  }
  return 0;
}

static inline unsigned short property_rule(const Name *name) {
  return lookup_value(
    value_properties,
    ARRAY_LENGTH(value_properties),
    name->keyword
  );
}

static inline bool value_name(TSLexer *l, Name *name) {
  return identifier_start(l, name) && name_tail(l, name);
}

static inline const char *value_dimension(const Name *unit) {
  static const char *const angles[] = {"deg", "rad", "grad", "turn"};
  static const char *const times[] = {"s", "ms"};
  static const char *const resolutions[] = {"x", "dpi", "dpcm", "dppx"};
  if (one_of(unit, length_units, ARRAY_LENGTH(length_units))) return "<length>";
  if (one_of(unit, angles, ARRAY_LENGTH(angles))) return "<angle>";
  if (one_of(unit, times, ARRAY_LENGTH(times))) return "<time>";
  if (one_of(unit, resolutions, ARRAY_LENGTH(resolutions)))
    return "<resolution>";
  if (strcmp(unit->keyword, "fr") == 0) return "<flex>";
  if (strcmp(unit->keyword, "db") == 0) return "<decibel>";
  if (strcmp(unit->keyword, "st") == 0) return "<semitone>";
  if (strcmp(unit->keyword, "hz") == 0 || strcmp(unit->keyword, "khz") == 0)
    return "<frequency>";
  return "<dimension>";
}

static inline const char *value_number(TSLexer *l, Name *unit) {
  bool whole = true;
  bool integral = digit(l->lookahead);
  bool zero = digits(l);
  if (l->lookahead == '.') {
    advance(l);
    if (!digit(l->lookahead))
      return !integral ? "<delimiter>" : zero ? "<zero>" : "<integer>";
    zero = digits(l) && zero;
    whole = false;
  }
  if (read_exponent(l, unit)) whole = false;
  if (!unit->length && l->lookahead == '%') return "<percent>";
  if (unit->length || value_name(l, unit)) return value_dimension(unit);
  return zero ? "<zero>" : whole ? "<integer>" : "<number>";
}

static inline const char *value_kind(TSLexer *l, ValueToken *part) {
  int32_t c = input(l);
  if (c == ',') return ",";
  if (c == '/') {
    advance(l);
    return l->lookahead == '*' ? NULL : "/";
  }
  if (c == '"' || c == '\'') return "<string>";
  if (c == '[') return "<brackets>";
  if (c == '(') return "<parentheses>";
  if (c == '#') {
    advance(l);
    name_tail(l, &part->name);
    Name hex = part->name;
    if (
      hex.length != 3 && hex.length != 4 && hex.length != 6 && hex.length != 8
    )
      return "<hash>";
    for (unsigned i = 0; i < hex.length; i++)
      if (hex_digit(hex.keyword[i]) < 0) return "<hash>";
    return "<hex>";
  }
  if (c == '-' || c == '+') {
    advance(l);
    if (digit(l->lookahead) || l->lookahead == '.')
      return value_number(l, &part->name);
    if (c == '+') return "<delimiter>";
    append(&part->name, c);
  } else if (digit(c) || c == '.') return value_number(l, &part->name);
  if (!name_start(l, &part->name) || !name_tail(l, &part->name))
    return "<delimiter>";
  if (l->lookahead != '(') return "<ident>";
  part->call = true;
  if (strcmp(part->name.keyword, "url") == 0) {
    advance(l);
    skip_spaces(l);
    part->call = l->lookahead == '\'' || l->lookahead == '"';
    return "<url>";
  }
  for (size_t i = 0; i < ARRAY_LENGTH(math_functions); i++)
    if (strcmp(part->name.keyword, math_functions[i].name) == 0)
      return "<math>";
  return "<function>";
}

static inline unsigned value_match(const ValueToken *token, const char *test) {
  if (
    strcmp(test, "<any>") == 0 ||
    (strcmp(test, "<sum>") == 0 && strcmp(token->kind, ",") != 0) ||
    (strcmp(test, "<component>") == 0 && strcmp(token->kind, ",") != 0)
  )
    return 1;
  if (test[0] == '<' && strcmp(token->kind, test) == 0) return 3;
  if ((test[0] == ',' || test[0] == '/') && strcmp(token->kind, test) == 0)
    return 6;
  if (strcmp(token->kind, "<ident>") == 0) {
    if (strcmp(test, "<custom>") == 0 && custom_ident(&token->name)) return 4;
    if (strcmp(test, "<container-name>") == 0 && container_name(&token->name))
      return 4;
    if (
      strcmp(test, "<dashed>") == 0 &&
      custom_name(&token->name) &&
      token->name.length > 2
    )
      return 5;
    if (
      strcmp(test, "<color>") == 0 &&
      lookup_value(color_names, ARRAY_LENGTH(color_names), token->name.keyword)
    )
      return 2;
    if (strcmp(test, token->name.keyword) == 0) return 6;
  }
  if (token->call) {
    size_t length = token->name.length;
    if (
      strncmp(token->name.keyword, test, length) == 0 &&
      strncmp(test + length, "()", 2) == 0
    )
      return 6;
  }
  return 0;
}

static inline bool value_prefix(const ValueToken *part, const char *test) {
  const Name *name = &part->name;
  if (strcmp(part->kind, "<ident>") == 0) {
    if (test[0] != '<') return word_prefix(name, test);
    if (strcmp(test, "<math>") == 0) {
      for (size_t i = 0; i < ARRAY_LENGTH(math_functions); i++)
        if (
          word_prefix(name, math_functions[i].name) ||
          strcmp(name->keyword, math_functions[i].name) == 0
        )
          return true;
    }
    if (strcmp(test, "<color>") == 0) {
      for (size_t i = 0; i < ARRAY_LENGTH(color_names); i++)
        if (word_prefix(name, color_names[i].name)) return true;
    }
  }
  if (
    strcmp(test, "<hex>") == 0 &&
    strcmp(part->kind, "<hash>") == 0 &&
    name->length &&
    name->length < 8
  ) {
    for (unsigned i = 0; i < name->length; i++)
      if (hex_digit(name->keyword[i]) < 0) return false;
    return true;
  }
  if (strcmp(test, "<length>") == 0 && strcmp(part->kind, "<dimension>") == 0) {
    for (size_t i = 0; i < ARRAY_LENGTH(length_units); i++)
      if (word_prefix(name, length_units[i])) return true;
  }
  bool number = strcmp(part->kind, "<integer>") == 0 ||
    strcmp(part->kind, "<number>") == 0 ||
    strcmp(part->kind, "<zero>") == 0;
  return number &&
    (strcmp(test, "<length>") == 0 ||
      strcmp(test, "<percent>") == 0 ||
      strcmp(test, "<time>") == 0 ||
      strcmp(test, "<angle>") == 0 ||
      strcmp(test, "<flex>") == 0 ||
      strcmp(test, "<resolution>") == 0);
}

static inline bool value_step(TSLexer *l, const bool *v, Scanner *scanner) {
  if (!scanner || !scanner->depth) return false;
  unsigned short *current = &scanner->states[scanner->depth - 1];
  ValueState state = value_states[*current & 0x7fff];
  int32_t c = input(l);
  l->mark_end(l);
  if (space(c)) {
    if (
      scanner->depth != 1 || !state.accepts || !v[TERM_END] || !skip_layout(l)
    )
      return false;
    c = input(l);
    if (!l->eof(l) && !declaration_end(c)) return false;
  }
  bool end = scanner->depth == 1 ? (declaration_end(c) || c == '!') : c == ')';
  bool eof = l->eof(l);
  if (end && c == '!') {
    advance(l);
    if (priority_suffix(l) == ERROR_SENTINEL) return emit(l, v, TERM_BAD);
  }
  if (end || eof) {
    if (!state.accepts && !(*current & 0x8000) && v[TERM_GAP]) {
      *current |= 0x8000;
      return emit(l, v, eof ? TERM_EOF : TERM_GAP);
    }
    if (!v[TERM_END]) return false;
    scanner->depth--;
    return emit(l, v, TERM_END);
  }
  if (c == ')' || c == ']' || c == '}' || c == -1)
    return emit(l, v, TERM_RECOVERY);
  ValueToken part = {0};
  part.kind = value_kind(l, &part);
  if (!part.kind) return false;
  unsigned best = 0;
  unsigned short next = 0;
  const char *terminal = NULL;
  for (size_t i = state.first; i < state.first + state.count; i++) {
    const ValueEntry *edge = &value_transitions[i];
    unsigned score = value_match(&part, edge->name);
    if (score > best) {
      best = score;
      next = edge->state;
      terminal = edge->name;
    }
  }
  if (!best) {
    if (!v[TERM_BAD]) return false;
    if (l->eof(l) && v[TERM_PARTIAL]) {
      for (size_t i = state.first; i < state.first + state.count; i++)
        if (value_prefix(&part, value_transitions[i].name)) {
          *current |= 0x8000;
          return emit(l, v, TERM_PARTIAL);
        }
    }
    if (!state.accepts && state.count) {
      // Consume a broken slot only when all its alternatives have the same continuation.
      unsigned short after = value_transitions[state.first].state;
      for (size_t i = 1; i < state.count; i++) {
        if (value_transitions[state.first + i].state != after) {
          after = *current;
          break;
        }
      }
      *current = after;
    }
    *current |= 0x8000;
    return emit(l, v, TERM_BAD);
  }
  if (!v[TERM_OK]) return false;
  *current = next;
  if (part.call && best > 1 && scanner->depth < ARRAY_LENGTH(scanner->states)) {
    const char *variant = strchr(terminal, '@');
    unsigned short nested = lookup_value(
      value_functions,
      ARRAY_LENGTH(value_functions),
      variant ? variant + 1 : part.name.keyword
    );
    if (nested) {
      scanner->states[scanner->depth++] = nested;
      return emit(l, v, TERM_CALL);
    }
  }
  if (strcmp(terminal, "<sum>") == 0) return emit(l, v, TERM_SUM);
  if (c == '[' && best > 1) return emit(l, v, TERM_LINES);
  if (c == ',') return emit(l, v, TERM_COMMA);
  if (c == '/') return emit(l, v, TERM_SLASH);
  return emit(l, v, TERM_OK);
}

static inline enum Token ordinary_value_end(
  TSLexer *l,
  const uint64_t *count,
  ValueBounds *bounds,
  enum ValueMode mode
) {
  char local[32];
  char *stack = local;
  size_t capacity = sizeof(local), depth = 0;
  size_t items = 0, items_before_bang = 0;
  bool bang = false, important = false, curly = false;
  bool after_less = false, after_less_bang = false;
  uint64_t token_end = 0, bang_position = 0;
  while (!l->eof(l)) {
    if (!depth && declaration_end(l->lookahead)) break;
    if (!depth && curly && items == 1 && l->lookahead == '!') {
      bang_position = *count;
      advance(l);
      important = priority_name(l) != ERROR_SENTINEL;
      items_before_bang = items;
      items += 2;
      if (!important) break;
      token_end = *count;
      continue;
    }
    uint64_t position = *count;
    int32_t c = ordinary_token(l, after_less_bang);
    if (c == SUBSTITUTION_NAME) bounds->substituted = true;
    if (mode == TYPED_PROPERTY && c == SUBSTITUTION_NAME) {
      if (stack != local) ts_free(stack);
      return ERROR_SENTINEL;
    }
    after_less_bang = after_less && c == '!';
    after_less = c == '<';
    if (c == VALUE_COMMENT) continue;
    token_end = *count;
    if (c == VALUE_SPACE) continue;
#ifdef CSS_INLINE
    if (curly && important && c == '/' && l->eof(l)) break;
#endif
    if (!depth) {
      important = bang && c == IMPORTANT_NAME;
      bang = c == '!';
      if (bang) {
        bang_position = position;
        items_before_bang = items;
      }
      items++;
      if (c == '{') curly = true;
      if (curly && (items > 1 || mode == NO_BLOCK)) break;
    }
    if (c == '(' || c == '[' || c == '{') {
      if (depth == capacity) {
        char *next = capacity <= SIZE_MAX / 2 ? ts_malloc(capacity * 2) : NULL;
        if (!next) {
          if (stack != local) ts_free(stack);
          return ERROR_SENTINEL;
        }
        memcpy(next, stack, depth);
        if (stack != local) ts_free(stack);
        stack = next;
        capacity *= 2;
      }
      stack[depth++] = c == '(' ? ')' : c == '[' ? ']' : '}';
    } else if (depth && c == stack[depth - 1]) {
      depth--;
    }
  }
  if (stack != local) ts_free(stack);
  if (important) items = items_before_bang;
  if (curly && (items != 1 || mode == NO_BLOCK)) return ERROR_SENTINEL;
  if (!items) return EMPTY_VALUE;
  if (depth) token_end = *count;
  bounds->remaining = token_end + 1;
  bounds->priority = important ? bounds->remaining - bang_position : 0;
  bounds->at_eof = l->eof(l);
  return BOUNDED_START;
}

static inline enum Token
value_boundary(ValueLexer *value, const ValueBounds *bounds, const bool *v) {
  TSLexer *l = &value->lexer;
  bool gap = (v[VALUE_GAP] || v[VALUE_TAIL]) &&
    (space(l->lookahead) || l->lookahead == '/');
  if (gap) {
    l->mark_end(l);
    skip_spaces(l);
    while (l->lookahead == '/') {
      advance(l);
      if (l->lookahead != '*') return VALUE_GAP;
      if (!skip_comment(l))
        return value->source->eof(value->source) ? BOUNDED_END : VALUE_TAIL;
      skip_spaces(l);
    }
  }
  if (
    l->eof(l) ||
    (l->lookahead == '!' &&
      bounds->remaining - value->count == bounds->priority)
  )
    return BOUNDED_END;
  return gap ? VALUE_GAP : ERROR_SENTINEL;
}

#ifndef CSS_INLINE
static inline enum Token
restricted_property(TSLexer *l, const bool *v, const Name *name) {
  static const char *const positions[] = {
    "top",
    "right",
    "bottom",
    "left",
    "position-anchor",
    "position-area",
    "align-self",
    "justify-self",
    "place-self",
    "aspect-ratio",
    "inset",
    "inset-inline",
    "inset-block",
    "inset-inline-start",
    "inset-inline-end",
    "inset-block-start",
    "inset-block-end",
    "margin",
    "margin-inline",
    "margin-block",
    "margin-inline-start",
    "margin-inline-end",
    "margin-block-start",
    "margin-block-end",
    "margin-top",
    "margin-left",
    "margin-bottom",
    "margin-right",
    "width",
    "height",
    "inline-size",
    "block-size",
    "min-width",
    "min-height",
    "min-inline-size",
    "min-block-size",
    "max-width",
    "max-height",
    "max-inline-size",
    "max-block-size"
  };

  static const char *const animated[] = {
    "animation",
    "animation-name",
    "animation-duration",
    "animation-delay",
    "animation-direction",
    "animation-fill-mode",
    "animation-iteration-count",
    "animation-play-state",
    "animation-composition",
    "animation-timeline",
    "animation-range",
    "animation-range-start",
    "animation-range-end"
  };
  if (!skip_gap(l) || l->lookahead != ':') return LEX_IDENTIFIER;
  bool position = v[LEX_POSITION_NAME];
  if (position && !one_of(name, positions, ARRAY_LENGTH(positions)))
    return LEX_IDENTIFIER;
  advance(l);
  ValueBounds bounds = {0};
  const uint64_t count = 0;
  if (ordinary_value_end(l, &count, &bounds, ALLOW_BLOCK) == ERROR_SENTINEL)
    return LEX_IDENTIFIER;
  if (
    bounds.priority ||
    (!position && one_of(name, animated, ARRAY_LENGTH(animated)))
  )
    return position ? LEX_IDENTIFIER : LEX_BLOCKED_NAME;
  if (!bounds.substituted) {
    if (v[LEX_LINK_NAME] && strcmp(name->keyword, "link-parameters") == 0)
      return LEX_LINK_NAME;
    if (v[LEX_TYPED_NAME] && property_rule(name)) return LEX_TYPED_NAME;
  }
  if (position) return LEX_POSITION_NAME;
  if (custom_name(name)) return LEX_CUSTOM_NAME;
  return LEX_IDENTIFIER;
}
#endif

static inline bool ordinary_value_follows(TSLexer *l, enum ValueMode mode) {
  const uint64_t count = 0;
  ValueBounds bounds;
  return ordinary_value_end(l, &count, &bounds, mode) != ERROR_SENTINEL;
}

static inline unsigned serialize(void *payload, char *buffer) {
  const Scanner *scanner = payload;
  if (!scanner) return 0;
  unsigned length = 0;
  if (scanner->depth) {
    unsigned size = scanner->depth * sizeof(unsigned short);
    memset(buffer, 0, BOUNDS_SIZE + 2);
    memcpy(buffer + BOUNDS_SIZE + 2, scanner->states, size);
    return BOUNDS_SIZE + 2 + size;
  }
  if (scanner->bounds.remaining) {
    memcpy(buffer, &scanner->bounds, BOUNDS_SIZE);
    length = BOUNDS_SIZE;
  }
  if (scanner->after_pseudo_url_boundary) buffer[length++] = 1;
  return length;
}
static inline void
deserialize(void *payload, const char *buffer, unsigned length) {
  Scanner *scanner = payload;
  if (!scanner) return;
  scanner->depth = 0;
  if (
    length > BOUNDS_SIZE + 2 && length <= TREE_SITTER_SERIALIZATION_BUFFER_SIZE
  ) {
    unsigned size = length - BOUNDS_SIZE - 2;
    scanner->depth = size / sizeof(unsigned short);
    memcpy(
      scanner->states,
      buffer + BOUNDS_SIZE + 2,
      scanner->depth * sizeof(unsigned short)
    );
  }
  scanner->after_pseudo_url_boundary = length == 1 || length == BOUNDS_SIZE + 1;
  if (length >= BOUNDS_SIZE) memcpy(&scanner->bounds, buffer, BOUNDS_SIZE);
  else scanner->bounds = (ValueBounds){0};
}

static inline enum Token undecodable_token(TSLexer *l, const bool *v) {
  if ((!v[UNDECODABLE_OPERAND] && !v[UNDECODABLE_PROPERTY]) || !skip_layout(l))
    return DECODE_ERROR;
  int32_t c = l->lookahead;
  if (c == ':' && v[UNDECODABLE_PROPERTY]) {
    advance(l);
    return ordinary_value_follows(l, ALLOW_BLOCK) ? UNDECODABLE_PROPERTY
                                                  : DECODE_ERROR;
  }
  if (v[UNDECODABLE_OPERAND] && combinator_follows(l))
    return UNDECODABLE_OPERAND;
#ifndef CSS_INLINE
  bool selector = c == '{' || c == ',';
  if (c == '-' || c == '\\') {
    Name name = {0};
    selector = !v[UNDECODABLE_PROPERTY] &&
      custom_name_follows(l, &name) &&
      skip_gap(l) &&
      l->lookahead == ':';
  }
  if (selector && v[UNDECODABLE_SELECTOR]) return UNDECODABLE_SELECTOR;
#endif
  return DECODE_ERROR;
}

#ifdef CSS_INLINE
static inline bool other_item(TSLexer *l, const bool *v, enum Token final) {
  if (!l->eof(l)) return emit(l, v, NON_DECLARATION);
  l->mark_end(l);
  return emit(l, v, final);
}

static inline bool inline_item(TSLexer *l, const bool *v, int32_t c) {
  if (space(c) || c == ';' || c == '}' || c == ')' || c == ']') return false;
  l->mark_end(l);
  if (c == '/') {
    advance(l);
    return l->lookahead != '*' && other_item(l, v, FINAL_SLASH);
  }
  if (c == ':') {
    advance(l);
    return emit(
      l,
      v,
      ordinary_value_follows(l, ALLOW_BLOCK) ? MISSING_PROPERTY_NAME
                                             : NON_DECLARATION
    );
  }
  Name name = {.prefixed = c == '@'};
  if (c == '@') {
    advance(l);
    take_leading_dash(l, &name);
    return emit(l, v, name_start(l, &name) ? AT_RULE_START : NON_DECLARATION);
  }
  if (!identifier_start(l, &name)) return other_item(l, v, FINAL_DASH);
  bool complete = name_tail(l, &name);
  if (l->lookahead == '(') return emit(l, v, NON_DECLARATION);
  bool colon = complete && skip_gap(l) && l->lookahead == ':';
  if (colon) {
    if (custom_name(&name)) return emit(l, v, ITEM_START);
    advance(l);
  }
  return emit(
    l,
    v,
    ordinary_value_follows(l, colon ? ALLOW_BLOCK : NO_BLOCK) ? ITEM_START
                                                              : NON_DECLARATION
  );
}
#endif

static inline int32_t syntax_char(TSLexer *l) {
  int32_t c = input(l);
  if (c < 0 || newline(c) || c == '"' || c == '\'') return -1;
  advance(l);
  return c == '\\' ? read_escape(l, NULL) : c;
}

static inline bool syntax_type(const Name *type) {
  return one_of(type, syntax_types, ARRAY_LENGTH(syntax_types));
}

static inline bool syntax_token(TSLexer *l, const bool *v, int32_t raw) {
  if (v[SYNTAX_WORD]) {
    if (name_code_point(raw)) {
      do advance(l);
      while (name_code_point(input(l)));
      return emit(l, v, SYNTAX_WORD);
    }
    l->mark_end(l);
    if (raw == '\\' && name_code_point(syntax_char(l)))
      return emit(l, v, SYNTAX_WORD_ESCAPE);
    return emit(l, v, SYNTAX_WORD_END);
  }
  if (v[SYNTAX_INVALID_WORD]) {
    do advance(l);
    while (
      input(l) >= 0 &&
      !space(l->lookahead) &&
      l->lookahead != '|' &&
      l->lookahead != '"' &&
      l->lookahead != '\'' &&
      l->lookahead != '\\'
    );
    return emit(l, v, SYNTAX_INVALID_WORD);
  }
  if (raw == '"' || raw == '\'' || newline(raw)) {
    if (v[SYNTAX_GAP]) return emit(l, v, SYNTAX_GAP);
    if (newline(raw)) return emit(l, v, AT_NEWLINE);
    if (v[SYNTAX_SINGLE_CLOSE] ? raw == '\'' : raw == '"') {
      advance(l);
      return emit(
        l,
        v,
        raw == '\'' ? SYNTAX_SINGLE_CLOSE : SYNTAX_DOUBLE_CLOSE
      );
    }
  }
  if (space(raw)) return emit(l, v, MULTIPLIER_BOUNDARY);
  l->mark_end(l);
  int32_t c = syntax_char(l);
  if (v[SYNTAX_MULTIPLIER] && (c == '#' || c == '+'))
    return emit(l, v, SYNTAX_MULTIPLIER);
  if (v[SYNTAX_STAR] && c == '*') return emit(l, v, SYNTAX_STAR);
  if (c == '|' && v[SYNTAX_GAP]) return emit(l, v, SYNTAX_GAP);
  if (c == '|' && v[SYNTAX_PIPE]) return emit(l, v, SYNTAX_PIPE);
  if (v[SYNTAX_TYPE] && c == '<') {
    Name type = {0};
    while (name_code_point(c = syntax_char(l))) append(&type, c);
    if (c == '>') {
      if (strcmp(type.keyword, "transform-list") == 0)
        return emit(l, v, SYNTAX_FIXED);
      if (syntax_type(&type)) return emit(l, v, SYNTAX_TYPE);
    }
  } else if (v[SYNTAX_IDENT] && (ident_start(c) || c == '-')) {
    Name name = {0};
    append(&name, c);
    while (name_code_point(c = syntax_char(l))) append(&name, c);
    if (
      custom_ident(&name) &&
      (name.keyword[0] != '-' || (name.length > 1 && !digit(name.keyword[1])))
    )
      return emit(l, v, SYNTAX_IDENT);
  }
  if (raw == '\\') return emit(l, v, SYNTAX_BAD_ESCAPE);
  return emit(l, v, SYNTAX_BAD);
}

static inline bool
scan(TSLexer *l, const bool *v, bool bounded, const char *channels) {
  if (v[LAST_NAME_TEXT]) return finish_lookahead(l, name_piece(l, v));
  if (l->eof(l))
    return emit(l, v, v[SYNTAX_WORD_END] ? SYNTAX_WORD_END : end_token(v));
  int32_t c = input(l);
  if (v[HEX_ESCAPE_DIGITS] && hex_digit(c) >= 0) {
    take_hex_digits(l, NULL);
    return emit(l, v, HEX_ESCAPE_DIGITS);
  }
  if (v[ESCAPE_WHITESPACE]) {
    take_space(l);
    return emit(l, v, ESCAPE_WHITESPACE);
  }
  if (v[MATCHER_EQUALS_BOUNDARY]) {
    l->mark_end(l);
    bool gap = skip_gap(l);
    if (l->eof(l)) return emit(l, v, LAYOUT_END);
    if (gap && l->lookahead == '=') return emit(l, v, MATCHER_GAP);
    return finish_lookahead(l, emit(l, v, MATCHER_EQUALS_BOUNDARY));
  }
  if (c == -1) {
    if (v[ESCAPED_DECODE_ERROR]) {
      advance(l);
      return emit(l, v, ESCAPED_DECODE_ERROR);
    }
    do advance(l);
    while (input(l) == -1);
    l->mark_end(l);
    if (v[BAD_ESCAPE] || v[COMMENT_CONTENT]) skip_slashes(l);
    return finish_lookahead(l, emit(l, v, undecodable_token(l, v)));
  }
#ifdef CSS_INLINE
  if (v[NON_DECLARATION]) return finish_lookahead(l, inline_item(l, v, c));
#endif
  if (v[SYNTAX_BAD] || v[SYNTAX_WORD] || v[SYNTAX_INVALID_WORD])
    return syntax_token(l, v, c);
  if (v[LAST_DIGITS] && digit(c)) {
    digits(l);
    l->mark_end(l);
    if (v[BEFORE_FRACTION] && l->lookahead == '.') {
      advance(l);
      if (digit(l->lookahead)) return emit(l, v, BEFORE_FRACTION);
    } else if (
      v[BEFORE_EXPONENT] && (l->lookahead == 'e' || l->lookahead == 'E')
    ) {
      advance(l);
      if (l->lookahead == '+' || l->lookahead == '-') advance(l);
      if (digit(l->lookahead)) return emit(l, v, BEFORE_EXPONENT);
    }
    return emit(l, v, LAST_DIGITS);
  }
  if (v[EXPONENT_MARKER]) {
    advance(l);
    return emit(l, v, EXPONENT_MARKER);
  }
  if (v[URL_START_SPACE] && space(c)) {
    take_space(l);
    if (!space(l->lookahead)) return bounded && emit(l, v, SPACE);
    do {
      l->mark_end(l);
      take_space(l);
    } while (space(l->lookahead));
    return emit(l, v, URL_START_SPACE);
  }
  if (v[COMMENT_CONTENT]) return comment_part(l, v, bounded);
  if (v[AT_NEWLINE] && newline(c)) return emit(l, v, AT_NEWLINE);
  if ((v[ESCAPE] || v[URL_ESCAPE_EOF]) && c == '\\') {
    advance(l);
    if (input(l) == -1) return emit(l, v, BAD_ESCAPE);
    if (v[URL_ESCAPE_EOF] && l->eof(l)) return emit(l, v, URL_ESCAPE_EOF);
    if (v[BAD_URL_CHARACTER] && newline(l->lookahead))
      return emit(l, v, BAD_URL_CHARACTER);
    if (hex_digit(l->lookahead) >= 0) return hex_escape_start(l, v);
    skip_escape(l);
    return emit(l, v, ESCAPE);
  }
  if (v[SINGLE_CLOSE])
    return string_part(l, v, '\'', SINGLE_TEXT, SINGLE_CLOSE);
  if (v[DOUBLE_CLOSE]) return string_part(l, v, '"', DOUBLE_TEXT, DOUBLE_CLOSE);
  if (v[URL_CONTENT] || v[BAD_URL_REMNANTS] || v[BAD_URL_CHARACTER])
    return url_part(l, v, bounded);
  if (v[TRANSITION_GAP] && space(c)) {
    skip_spaces(l);
    l->mark_end(l);
    return skip_layout(l) && l->lookahead != ')' && emit(l, v, TRANSITION_GAP);
  }
#ifndef CSS_INLINE
  if (v[PAGE_GAP] && space(c)) {
    skip_spaces(l);
    l->mark_end(l);
    return skip_layout(l) && l->lookahead == ':' && emit(l, v, PAGE_GAP);
  }
  if (v[BEFORE_LAYER_DOT] && (v[LAYER_END] ? space(c) : c == '.')) {
    l->mark_end(l);
    if (skip_layout(l) && l->lookahead == '.') {
      advance(l);
      if (!digit(l->lookahead)) return emit(l, v, BEFORE_LAYER_DOT);
    }
    return emit(l, v, LAYER_END);
  }
#endif
  if (v[UNEXPECTED_SPACE] && space(c)) {
    skip_spaces(l);
    return emit(l, v, UNEXPECTED_SPACE);
  }
  if (v[MULTIPLIER_BOUNDARY] && space(c))
    return emit(l, v, MULTIPLIER_BOUNDARY);
  if (v[BEFORE_COLON] && c == ':') return emit(l, v, BEFORE_COLON);
  if (v[BEFORE_SEMICOLON] && c == ';') return emit(l, v, BEFORE_SEMICOLON);
  if (
    v[BEFORE_BRANCH_VALUE] && !space(c) && c != ':' && !(bounded && c == '/')
  ) {
    if (v[LEX_LOGIC_AND] && (ident_start(c) || c == '\\')) {
      l->mark_end(l);
      Name name = {0};
      if (
        name_ahead(l, &name) && l->lookahead != '(' && !name.incomplete_escape
      )
        return finish_lookahead(
          l,
          emit(
            l,
            v,
            keyword(v, &name, names, ARRAY_LENGTH(names), BEFORE_BRANCH_VALUE)
          )
        );
      return emit(l, v, BEFORE_BRANCH_VALUE);
    }
    return before_component(l, v, BEFORE_BRANCH_VALUE);
  }
  if (v[SYNTAX_STRING] && (c == '"' || c == '\''))
    return emit(l, v, SYNTAX_STRING);
  if ((bounded || v[TYPE_OPEN]) && c == '<') {
    advance(l);
    if (bounded && l->lookahead == '!') {
      for (const char *p = "!--"; *p; p++) {
        if (l->lookahead != *p) return false;
        advance(l);
      }
      return emit(l, v, CDO);
    }
    if (!v[TYPE_OPEN]) return false;
    l->mark_end(l);
    Name type = {0};
    if (!skip_comments(l)) return false;
    if (l->eof(l)) return emit(l, v, PARTIAL_TYPE_OPEN);
    if (!name_start(l, &type) || !name_tail(l, &type) || !skip_comments(l))
      return false;
    if (l->eof(l)) {
      if (
        word_prefix(&type, "transform-list") ||
        strcmp(type.keyword, "transform-list") == 0
      )
        return emit(l, v, PARTIAL_TYPE_OPEN);
      for (size_t i = 0; i < ARRAY_LENGTH(syntax_types); i++)
        if (
          word_prefix(&type, syntax_types[i]) ||
          strcmp(type.keyword, syntax_types[i]) == 0
        )
          return emit(l, v, PARTIAL_TYPE_OPEN);
      return false;
    }
    if (l->lookahead != '>') return false;
    if (strcmp(type.keyword, "transform-list") == 0)
      return emit(l, v, FIXED_TYPE_OPEN);
    return syntax_type(&type) && emit(l, v, TYPE_OPEN);
  }
  if (v[BEFORE_COMMA] && c == ',') return emit(l, v, BEFORE_COMMA);
  if (space(c) && v[SUM_SPACE]) {
    skip_spaces(l);
    l->mark_end(l);
    return sum_follows(l) ? emit(l, v, SUM_SPACE)
                          : bounded && emit(l, v, SPACE);
  }
  if (!bounded && space(c) && v[BEFORE_MATH_OPERATOR] && !v[BEFORE_MATH_SIGN]) {
    l->mark_end(l);
    return sum_follows(l) && emit(l, v, BEFORE_MATH_OPERATOR);
  }
  if (v[OPERAND_SPACE] && !(bounded && c == '/')) {
    if (space(c)) {
      skip_spaces(l);
      return emit(l, v, OPERAND_SPACE);
    }
    l->mark_end(l);
    if (c == '/' && skip_comments(l) && (space(l->lookahead) || l->eof(l)))
      return false;
    return emit(l, v, NO_RIGHT_SPACE);
  }
  if (v[BEFORE_VALUE_END]) {
    if (declaration_end(c)) return emit(l, v, BEFORE_VALUE_END);
    if (c == '!') {
      l->mark_end(l);
      advance(l);
      return priority_suffix(l) != ERROR_SENTINEL &&
        emit(l, v, BEFORE_VALUE_END);
    }
  }
  if (v[AT_PARENTHESIS] && c == ')') return emit(l, v, AT_PARENTHESIS);
  if ((v[DESCENDANT_COMBINATOR] || v[SPACE_BEFORE_BRACE]) && space(c)) {
    skip_spaces(l);
    l->mark_end(l);
    if (!skip_layout(l))
      return v[SPACE_BEFORE_COMBINATOR] &&
        reference_follows(l) &&
        finish_lookahead(l, emit(l, v, SPACE_BEFORE_COMBINATOR));
    enum Token token = selector_space(l);
    return finish_lookahead(
      l,
      (bounded || token != SPACE) && emit(l, v, token)
    );
  }
  if (bounded) {
    if (c == ';' || c == '}') {
      advance(l);
      return emit(l, v, c == ';' ? VALUE_SEMICOLON : VALUE_RIGHT_BRACE);
    }
    if (c == '/') {
      l->mark_end(l);
      advance(l);
      if (l->lookahead != '*') {
        if (v[BEFORE_BRANCH_VALUE]) return emit(l, v, BEFORE_BRANCH_VALUE);
        if (v[OPERAND_SPACE]) return emit(l, v, NO_RIGHT_SPACE);
        if (v[BEFORE_MATH_OPERATOR]) return emit(l, v, BEFORE_MATH_OPERATOR);
        l->mark_end(l);
        if (v[REFERENCE_SLASH]) {
          return reference_follows(l) && emit(l, v, REFERENCE_SLASH);
        }
        return emit(l, v, v[VALUE_SLASH] ? VALUE_SLASH : DELIMITER);
      }
      if (v[BEFORE_COMMENT]) return emit(l, v, BEFORE_COMMENT);
      advance(l);
      l->mark_end(l);
      return emit(l, v, COMMENT_OPEN);
    }
    if (c == '!') {
      advance(l);
      return emit(l, v, v[VALUE_BANG] ? VALUE_BANG : DELIMITER);
    }
    if (space(c)) {
      skip_spaces(l);
      return emit(l, v, SPACE);
    }
  }
  if ((v[COLUMN_OPERATOR] || v[COLUMN_BAR]) && c == '|') {
    advance(l);
    if (l->lookahead == '|') {
      advance(l);
      return emit(l, v, COLUMN_OPERATOR);
    }
    l->mark_end(l);
    bool comments = skip_comments(l);
    if (l->eof(l)) return emit(l, v, FINAL_BAR);
    return comments && l->lookahead == '|' && emit(l, v, COLUMN_BAR);
  }
  if (v[BEFORE_RULE_BODY] && c == '{') return emit(l, v, BEFORE_RULE_BODY);
  if (v[NAMESPACE_GAP] && !v[LEX_IDENTIFIER]) return emit(l, v, NAMESPACE_GAP);
  bool type_name = v[TYPE_NAME_BOUNDARY] || v[TYPE_NAME_GAP_BOUNDARY];
  bool name_boundary = v[NAME_BOUNDARY] || type_name;
  if (type_name && (space(c) || c == '/')) {
    l->mark_end(l);
    bool layout = v[TYPE_NAME_GAP_BOUNDARY]
      ? skip_comments(l) && !space(l->lookahead)
      : skip_layout(l);
    if (l->eof(l)) return emit(l, v, LAYOUT_END);
    int32_t next = input(l);
    if (layout && (next == -1 || next == '*' || identifier_ahead(l)))
      return finish_lookahead(l, emit(l, v, NAMESPACE_GAP));
    skip_token_ahead(l);
    return finish_lookahead(l, emit(l, v, name_boundary_token(v)));
  }
  if (
    name_boundary &&
    !(type_name && c == '*') &&
    !ident_start(c) &&
    c != '-' &&
    c != '\\'
  )
    return before_component(l, v, name_boundary_token(v));
  if (v[AT_BRACKET] && c == ']') return emit(l, v, AT_BRACKET);
  if (v[ATTRIBUTE_NAME_BOUNDARY]) {
    bool layout = v[LAYOUT_END] && (space(c) || c == '/');
    if (layout || c == '|' || c == '*') l->mark_end(l);
    if (layout) {
      bool skipped = skip_layout(l);
      if (l->eof(l)) return emit(l, v, LAYOUT_END);
      if (!skipped) return emit(l, v, NAMESPACE_GAP);
      c = input(l);
    }
    if (c == '|' || c == '*') {
      if (c == '|' && v[FINAL_STAR]) return emit(l, v, ATTRIBUTE_NAME_BOUNDARY);
      advance(l);
      bool skipped = skip_comments(l);
      if (c == '*' && v[FINAL_STAR] && l->eof(l)) return emit(l, v, FINAL_STAR);
      skipped = skipped && skip_layout(l);
      if (l->eof(l) && emit(l, v, PARTIAL_MATCHER)) return true;
      if (skipped && l->lookahead == '=')
        return emit(l, v, ATTRIBUTE_NAME_BOUNDARY);
      return layout && emit(l, v, NAMESPACE_GAP);
    }
    if (c == ']' || matcher_start(c))
      return emit(l, v, ATTRIBUTE_NAME_BOUNDARY);
    if (layout) return emit(l, v, NAMESPACE_GAP);
  }
  if (v[MISSING_MATCHER] && !space(c) && c != ']' && !matcher_start(c))
    return before_component(l, v, MISSING_MATCHER);
  if (v[MISSING_COLON] && !space(c) && c != ':' && c != '{')
    return before_component(l, v, MISSING_COLON);
  if (v[BEFORE_RIGHT_BRACE] && c == '}') return emit(l, v, BEFORE_RIGHT_BRACE);
  if (v[IMPORTANT_BANG] && c == '!') {
    advance(l);
    l->mark_end(l);
    return emit(l, v, priority_suffix(l));
  }
  if (v[DECLARATION_COLON] && c == ':') {
    advance(l);
    l->mark_end(l);
    return ordinary_value_follows(l, NO_BLOCK) && emit(l, v, DECLARATION_COLON);
  }
  if (v[ELEMENT_COLON] && c == ':')
    return finish_lookahead(l, element_colon(l, v));
  if (space(c) || c == '"' || c == '\'' || (c == '(' && !v[LEX_NUMBER]))
    return false;
  l->mark_end(l);
  bool matched = token_start(l, v, c, name_boundary, bounded, channels);
  if (
    matched &&
    (v[LEX_NTH_NAME] || v[LEX_N] || v[LEX_N_DIMENSION]) &&
    skip_layout(l)
  ) {
    if (l->lookahead == '+' || l->lookahead == '-') {
      advance(l);
      skip_layout(l);
    }
    skip_token_ahead(l);
  }
  if (v[LEX_MODIFIER]) {
    if (l->lookahead == '%') advance(l);
    skip_token_ahead(l);
  }
  return finish_lookahead(l, matched);
}

static inline bool scan_token(void *payload, TSLexer *l, const bool *v) {
  if (v[ERROR_SENTINEL]) return false;
  Scanner *scanner = payload;
  ValueBounds *bounds = scanner ? &scanner->bounds : NULL;
  enum Token begin = BEGIN_VALUE;
#ifndef CSS_INLINE
  const DescriptorTable *descriptor = NULL;
  for (size_t i = 0; i < ARRAY_LENGTH(descriptor_tables); i++)
    if (v[descriptor_tables[i].begin]) {
      descriptor = &descriptor_tables[i];
      begin = descriptor->begin;
      break;
    }
#endif
  if (v[begin] && scanner) {
    Name name = {0};
    l->mark_end(l);
    if (!value_name(l, &name)) return false;
    unsigned short state;
#ifndef CSS_INLINE
    if (descriptor)
      state = lookup_value(descriptor->values, descriptor->count, name.keyword);
    else
#endif
      state = property_rule(&name);
    if (!state) return false;
    scanner->states[0] = state;
    scanner->depth = 1;
    return emit(l, v, begin);
  }
  if (
    (v[TERM_OK] || v[TERM_END]) &&
    !(v[SUM_SPACE] && !l->eof(l) && l->lookahead != ',' && l->lookahead != ')')
  )
    return value_step(l, v, scanner);
  if (
    scanner &&
    scanner->after_pseudo_url_boundary &&
    v[AFTER_PSEUDO_URL_BOUNDARY] &&
    l->lookahead != '/'
  ) {
    scanner->after_pseudo_url_boundary = false;
    return emit(l, v, AFTER_PSEUDO_URL_BOUNDARY);
  }
  if (v[BOUNDED_START]) {
    l->mark_end(l);
    ValueLexer probe = value_lexer(l, UINT64_MAX);
    ValueBounds next = {0};
    enum Token start =
      ordinary_value_end(&probe.lexer, &probe.count, &next, ALLOW_BLOCK);
    if (start == BOUNDED_START) {
      if (!bounds) return false;
      *bounds = next;
    }
    return emit(l, v, start);
  }
  if (!bounds || !bounds->remaining) {
    const char *channels = scanner && scanner->depth
      ? value_states[scanner->states[scanner->depth - 1] & 0x7fff].channels
      : NULL;
    return scan(l, v, false, channels);
  }
  ValueLexer value = value_lexer(l, bounds->remaining - 1);
  if (v[BOUNDED_END] || v[VALUE_TAIL]) {
    enum Token token = value_boundary(&value, bounds, v);
    if (token == BOUNDED_END) *bounds = (ValueBounds){0};
    if (token != ERROR_SENTINEL) return emit(l, v, token);
  }
  if (value_eof(&value.lexer) && (v[SEGMENT_END] || v[LINE_SEGMENT_END])) {
    enum Token closed = v[LINE_SEGMENT_END] ? LINE_SEGMENT_END : SEGMENT_END;
    if (!bounds->at_eof) return emit(l, v, closed);
    l->mark_end(l);
    if (
      v[LINE_SEGMENT_END] &&
      (v[SINGLE_CLOSE] || v[DOUBLE_CLOSE]) &&
      !skip_string(l, v[SINGLE_CLOSE] ? '\'' : '"')
    )
      return emit(l, v, closed);
    return emit(l, v, END);
  }
  if (!scan(&value.lexer, v, true, NULL)) return false;
  bounds->remaining -= value.has_mark ? value.marked : value.count;
  l->result_symbol = value.lexer.result_symbol;
  return true;
}

static inline bool scanner_scan(void *payload, TSLexer *l, const bool *v) {
  if (!scan_token(payload, l, v)) return false;
  Scanner *scanner = payload;
  if (scanner && !v[COMMENT_CONTENT])
    scanner->after_pseudo_url_boundary =
      l->result_symbol == PSEUDO_URL_NAME_BOUNDARY;
  return true;
}

#endif
