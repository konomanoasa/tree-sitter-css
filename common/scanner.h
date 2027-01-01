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

enum Exponent { NO_EXPONENT, EXPONENT, CUT_EXPONENT };

static inline enum Exponent read_exponent(TSLexer *l, Name *unit) {
  if (l->lookahead != 'e' && l->lookahead != 'E') return NO_EXPONENT;
  advance(l);
  int32_t sign = l->lookahead;
  if (sign == '+' || sign == '-') advance(l);
  if (digit(l->lookahead)) {
    digits(l);
    return EXPONENT;
  }
  append(unit, 'e');
  if (sign == '+') return l->eof(l) ? CUT_EXPONENT : NO_EXPONENT;
  if (sign == '-') append(unit, '-');
  name_tail(l, unit);
  return NO_EXPONENT;
}

static inline bool cut_exponent(const Name *unit) {
  return !unit->needs_spelling &&
    (strcmp(unit->keyword, "e") == 0 || strcmp(unit->keyword, "e-") == 0);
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

static inline bool finish_character(TSLexer *l, bool matched) {
  if (l->lookahead >= 0x80) advance(l);
  return matched;
}

static inline bool finish_lookahead(TSLexer *l, bool matched) {
  if (l->lookahead == '/' && skip_layout(l)) skip_token_ahead(l);
  return finish_character(l, matched);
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

static const struct {
  const char *name;
  enum ValueKind kind;
} value_units[] = {
  {"px", KIND_LENGTH},
  {"cm", KIND_LENGTH},
  {"mm", KIND_LENGTH},
  {"q", KIND_LENGTH},
  {"in", KIND_LENGTH},
  {"pc", KIND_LENGTH},
  {"pt", KIND_LENGTH},
  {"em", KIND_LENGTH},
  {"ex", KIND_LENGTH},
  {"cap", KIND_LENGTH},
  {"ch", KIND_LENGTH},
  {"ic", KIND_LENGTH},
  {"lh", KIND_LENGTH},
  {"rem", KIND_LENGTH},
  {"rex", KIND_LENGTH},
  {"rcap", KIND_LENGTH},
  {"rch", KIND_LENGTH},
  {"ric", KIND_LENGTH},
  {"rlh", KIND_LENGTH},
  {"vw", KIND_LENGTH},
  {"vh", KIND_LENGTH},
  {"vi", KIND_LENGTH},
  {"vb", KIND_LENGTH},
  {"vmin", KIND_LENGTH},
  {"vmax", KIND_LENGTH},
  {"svw", KIND_LENGTH},
  {"svh", KIND_LENGTH},
  {"svi", KIND_LENGTH},
  {"svb", KIND_LENGTH},
  {"svmin", KIND_LENGTH},
  {"svmax", KIND_LENGTH},
  {"lvw", KIND_LENGTH},
  {"lvh", KIND_LENGTH},
  {"lvi", KIND_LENGTH},
  {"lvb", KIND_LENGTH},
  {"lvmin", KIND_LENGTH},
  {"lvmax", KIND_LENGTH},
  {"dvw", KIND_LENGTH},
  {"dvh", KIND_LENGTH},
  {"dvi", KIND_LENGTH},
  {"dvb", KIND_LENGTH},
  {"dvmin", KIND_LENGTH},
  {"dvmax", KIND_LENGTH},
  {"cqw", KIND_LENGTH},
  {"cqh", KIND_LENGTH},
  {"cqi", KIND_LENGTH},
  {"cqb", KIND_LENGTH},
  {"cqmin", KIND_LENGTH},
  {"cqmax", KIND_LENGTH},
  {"deg", KIND_ANGLE},
  {"grad", KIND_ANGLE},
  {"rad", KIND_ANGLE},
  {"turn", KIND_ANGLE},
  {"s", KIND_TIME},
  {"ms", KIND_TIME},
  {"hz", KIND_FREQUENCY},
  {"khz", KIND_FREQUENCY},
  {"dpi", KIND_RESOLUTION},
  {"dpcm", KIND_RESOLUTION},
  {"dppx", KIND_RESOLUTION},
  {"x", KIND_RESOLUTION},
  {"fr", KIND_FLEX},
  {"db", KIND_DECIBEL},
  {"st", KIND_SEMITONE}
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

static const Keyword substitutions[] = {
  {"attr", LEX_ATTR_OPEN},
  {"env", LEX_ENV_OPEN},
  {"if", LEX_IF_OPEN},
  {"inherit", LEX_INHERIT_OPEN},
  {"random-item", LEX_RANDOM_ITEM_OPEN},
  {"var", LEX_VARIABLE_OPEN}
};

static inline enum Token substitution(const Name *name) {
  for (size_t i = 0; i < ARRAY_LENGTH(substitutions); i++)
    if (strcmp(name->keyword, substitutions[i].name) == 0)
      return substitutions[i].token;
  return strncmp(name->keyword, "--", 2) == 0 ? LEX_DASHED_OPEN
                                              : ERROR_SENTINEL;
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
  {"per-element", LEX_PER_ELEMENT},
  {"left", LEX_SCROLL_DIRECTION},
  {"right", LEX_SCROLL_DIRECTION},
  {"up", LEX_SCROLL_DIRECTION},
  {"down", LEX_SCROLL_DIRECTION},
  {"inline-start", LEX_SCROLL_DIRECTION},
  {"inline-end", LEX_SCROLL_DIRECTION},
  {"block-start", LEX_SCROLL_DIRECTION},
  {"block-end", LEX_SCROLL_DIRECTION},
  {"prev", LEX_SCROLL_DIRECTION},
  {"next", LEX_SCROLL_DIRECTION},
  {"select", LEX_PICKER_NAME},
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
static const Keyword test_words[] = {
  {"features-opentype", LEX_FONT_TECH},
  {"features-aat", LEX_FONT_TECH},
  {"features-graphite", LEX_FONT_TECH},
  {"color-colrv0", LEX_FONT_TECH},
  {"color-colrv1", LEX_FONT_TECH},
  {"color-svg", LEX_FONT_TECH},
  {"color-sbix", LEX_FONT_TECH},
  {"color-cbdt", LEX_FONT_TECH},
  {"variations", LEX_FONT_TECH},
  {"palettes", LEX_FONT_TECH},
  {"incremental", LEX_FONT_TECH},
  {"collection", LEX_FONT_FORMAT},
  {"embedded-opentype", LEX_FONT_FORMAT},
  {"opentype", LEX_FONT_FORMAT},
  {"svg", LEX_FONT_FORMAT},
  {"truetype", LEX_FONT_FORMAT},
  {"woff", LEX_FONT_FORMAT},
  {"woff2", LEX_FONT_FORMAT}
};
static const char *const legacy_pseudos[] =
  {"before", "after", "first-line", "first-letter"};
#ifndef CSS_INLINE
static const Keyword at_keywords[] = {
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
  {"environment-map", LEX_ENVIRONMENT_KEYWORD},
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
  {"picker", LEX_PICKER_OPEN},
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
  {"local-link", LEX_LOCAL_LINK_OPEN},
  {"nth-fragment", LEX_NTH_FRAGMENT_OPEN},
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

#ifndef CSS_INLINE
static inline bool range_follows(const bool *v) {
  return v[RANGE_PREFIX] && v[BEFORE_COMMA];
}
#endif

static inline bool scan_unicode_range(TSLexer *l, const bool *v) {
#ifdef CSS_INLINE
  const bool listed = false;
  const enum Token prefix = ERROR_SENTINEL;
#else
  bool listed = range_follows(v);
  const enum Token prefix = RANGE_PREFIX;
#endif
  if (listed && l->eof(l)) return emit(l, v, prefix);
  if (hex_digit(l->lookahead) < 0 && l->lookahead != '?')
    return emit(l, v, LEX_IDENTIFIER);
  unsigned count = take_hex_digits(l, NULL);
  if (count < 6 && l->lookahead == '?') return emit(l, v, RANGE_WILDCARD);
  if (l->lookahead == '-') {
    advance(l);
    if (listed && l->eof(l)) return emit(l, v, prefix);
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
  if (v[SUBSTITUTION] || v[LEX_VARIABLE_OPEN]) {
    enum Token token = substitution(name);
    if (token != ERROR_SENTINEL) return v[SUBSTITUTION] ? SUBSTITUTION : token;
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

static inline bool keyword_prefix(
  const bool *v,
  const Name *name,
  const Keyword *table,
  size_t count
) {
  for (size_t i = 0; i < count; i++)
    if (v[table[i].token] && word_prefix(name, table[i].name)) return true;
  return false;
}

static inline bool function_prefix(const Name *name, const char *function) {
  return strcmp(name->keyword, function) == 0 || word_prefix(name, function);
}

static inline bool open_prefix(
  const bool *v,
  const Name *name,
  const Keyword *table,
  size_t count
) {
  for (size_t i = 0; i < count; i++)
    if (v[table[i].token] && function_prefix(name, table[i].name)) return true;
  return false;
}

#ifndef CSS_INLINE
static inline enum Token cut_rule(const bool *v, const Name *name) {
  enum Token mark = ERROR_SENTINEL;
  for (size_t i = 0; i < ARRAY_LENGTH(at_keywords); i++) {
    enum Token whole = CUT_KEYWORD;
    enum Token prefix = ERROR_SENTINEL;
    switch (at_keywords[i].token) {
      case LEX_IMPORT_KEYWORD:
      case LEX_NAMESPACE_KEYWORD:
        break;
      case LEX_MARGIN_KEYWORD:
        prefix = MARGIN_RULE_PREFIX;
        break;
      case LEX_SINGLE_INDEX_KEYWORD:
      case LEX_STYLESET_KEYWORD:
      case LEX_VARIANTS_KEYWORD:
        prefix = FEATURE_RULE_PREFIX;
        break;
      case LEX_ELSE_KEYWORD:
        whole = CUT_ELSE;
        prefix = ELSE_PREFIX;
        break;
      case LEX_CONTAINER_KEYWORD:
      case LEX_MEDIA_KEYWORD:
      case LEX_SUPPORTS_KEYWORD:
      case LEX_SUPPORTS_CONDITION_KEYWORD:
      case LEX_WHEN_KEYWORD:
        whole = ERROR_SENTINEL;
        prefix = FUNCTION_RULE_PREFIX;
        break;
      default:
        continue;
    }
    if (strcmp(name->keyword, at_keywords[i].name) == 0)
      return v[prefix] ? ERROR_SENTINEL : whole;
    if (v[prefix] && word_prefix(name, at_keywords[i].name)) mark = prefix;
  }
  return mark;
}
#endif

static inline bool at_name(TSLexer *l, const bool *v) {
  Name name = {.prefixed = true};
  l->mark_end(l);
  advance(l);
  take_leading_dash(l, &name);
  bool starts_ident = name_start(l, &name);
  if (starts_ident) name_tail(l, &name);
  enum Token token = LEX_AT_KEYWORD;
#ifndef CSS_INLINE
  enum Token mark = l->eof(l) ? cut_rule(v, &name) : ERROR_SENTINEL;
  if (v[mark]) return emit(l, v, mark);
  if (v[RULE_NAME]) token = RULE_NAME;
  token = keyword(v, &name, at_keywords, ARRAY_LENGTH(at_keywords), token);
#endif
  if (!starts_ident) return l->eof(l) && emit(l, v, AT_PREFIX);
  return emit(l, v, name.incomplete_escape ? LEX_AT_KEYWORD_EOF : token);
}

static inline bool hash_name(TSLexer *l, const bool *v) {
  Name name = {.prefixed = true};
  advance(l);
  l->mark_end(l);
  take_leading_dash(l, &name);
  if (l->eof(l)) {
    enum Token partial =
      name.length ? HASH_DASH_PREFIX : final_delimiter(v, HASH_PREFIX);
    if (v[partial]) return emit(l, v, partial);
  }
  bool starts_ident = name_start(l, &name);
  name_tail(l, &name);
  if (!name.length) return false;
  if (name.incomplete_escape)
    return emit(
      l,
      v,
      starts_ident && v[LEX_ID_HASH_EOF] ? LEX_ID_HASH_EOF : LEX_HASH_EOF
    );
  return emit(l, v, starts_ident && v[LEX_ID_HASH] ? LEX_ID_HASH : LEX_HASH);
}

enum ValueEnd { END_IN_SOURCE, END_BEFORE_COMMENT, END_AT_EOF };

typedef struct {
  uint64_t remaining;
  uint64_t priority;
  uint8_t end;
  bool substituted;
} ValueBounds;

// Serialized bounds must have odd length to distinguish them from frames.
enum { BOUNDS_SIZE = offsetof(ValueBounds, end) + sizeof(uint8_t) };

typedef struct {
  ValueBounds bounds;
  bool after_pseudo_url_boundary;
  unsigned short depth;
  unsigned items;
  unsigned short frames
    [(TREE_SITTER_SERIALIZATION_BUFFER_SIZE - sizeof(unsigned)) /
      sizeof(unsigned short)];
} Scanner;

enum {
  REPORTED_FRAME = 0x8000,
  WHOLE_FRAME = 0x4000,
  DESCRIPTOR_FRAME = 0x2000,
  FRAME_STATE = 0x1fff
};

static inline const ValueState *value_state(const Scanner *scanner) {
  return &value_states[scanner->frames[scanner->depth - 1] & FRAME_STATE];
}

static inline bool substitution_prefix(const Name *name, bool descriptor) {
  if (!descriptor && (custom_name(name) || word_prefix(name, "--")))
    return true;
  for (size_t i = 0; i < ARRAY_LENGTH(substitutions); i++)
    if (
      (!descriptor || substitutions[i].token == LEX_ENV_OPEN) &&
      function_prefix(name, substitutions[i].name)
    )
      return true;
  return false;
}

static inline bool descriptor_value(const Scanner *typed) {
  return *typed->frames & DESCRIPTOR_FRAME;
}

static inline bool
completes_name(const bool *v, const Scanner *typed, const Name *name) {
  static const enum Token names_with_exceptions[] = {
#ifndef CSS_INLINE
    LEX_KEYFRAMES_NAME,
    LEX_COUNTER_NAME,
    LEX_FAMILY_WORD,
    LEX_PAGE_NAME,
#endif
    LEX_CONTAINER_NAME,
    LEX_ENVIRONMENT_NAME,
    LEX_LINE_NAME,
    LEX_MEDIA_TYPE,
    LEX_ATTR_NAME,
    LEX_ANY_NAME
  };
  for (size_t i = 0; i < ARRAY_LENGTH(names_with_exceptions); i++)
    if (v[names_with_exceptions[i]]) return true;
  if (typed && substitution_prefix(name, descriptor_value(typed))) return true;
  bool dashed = v[LEX_DASHED_NAME] || v[LEX_VARIABLE_NAME];
#ifndef CSS_INLINE
  dashed = dashed || v[LEX_SIGNATURE_OPEN];
#endif
  if (dashed && (custom_name(name) || word_prefix(name, "--"))) return true;
  return keyword_prefix(v, name, names, ARRAY_LENGTH(names)) ||
    keyword_prefix(v, name, value_keywords, ARRAY_LENGTH(value_keywords)) ||
    keyword_prefix(v, name, test_words, ARRAY_LENGTH(test_words)) ||
    open_prefix(v, name, functions, ARRAY_LENGTH(functions));
}

static inline enum Token
unfinished_name(const bool *v, const Scanner *typed, const Name *name) {
  if (v[WORD_PREFIX] && completes_name(v, typed, name)) return WORD_PREFIX;
  return v[NAME_PREFIX] ? NAME_PREFIX : ERROR_SENTINEL;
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

static inline unsigned short value_id(const ValueName *, size_t, const Name *);
static inline unsigned short property_rule(const Name *name);
#ifndef CSS_INLINE
static inline unsigned short
descriptor_rule(const DescriptorTable *table, const Name *name);
#endif

enum ValueMode {
  NO_BLOCK,
  ALLOW_BLOCK,
  ANY_BLOCK,
  RANGE_LIST,
  TYPED_PROPERTY,
  TYPED_DESCRIPTOR
};
static inline enum Token ordinary_value_end(
  TSLexer *l,
  const uint64_t *count,
  ValueBounds *bounds,
  enum ValueMode mode
);

static inline bool media_type(const Name *name) {
  static const char *const reserved[] = {"only", "not", "and", "or", "layer"};
  return !one_of(name, reserved, ARRAY_LENGTH(reserved));
}

enum { NOT_READ = -3, SLASH_AT_EOF = -4 };

static inline int32_t after_layout(TSLexer *l, int32_t *next) {
  if (*next == NOT_READ)
    *next = skip_layout(l) ? input(l) : l->eof(l) ? SLASH_AT_EOF : '/';
  return *next;
}

static inline bool ends_source(int32_t c) {
  return c == -2 || c == SLASH_AT_EOF;
}

static inline enum Token
name_token(TSLexer *l, const bool *v, const Name *name, bool complete) {
  bool dashed = custom_name(name);
  if (v[LEX_VARIABLE_NAME] && dashed && name->length > 2)
    return LEX_VARIABLE_NAME;
  if (v[LEX_DASHED_NAME] && dashed) return LEX_DASHED_NAME;
  int32_t next = complete ? NOT_READ : '\\';
  bool plain = v[PLAIN_IDENTIFIER] && complete && !name->needs_spelling;
#ifndef CSS_INLINE
  if (v[LEX_PAGE_NAME]) return LEX_PAGE_NAME;
  if (v[LEX_FAMILY_WORD] && custom_ident(name)) return LEX_FAMILY_WORD;
  if (v[LEX_KEYFRAMES_NAME] || v[LEX_COUNTER_NAME]) {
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
    }
  }
#endif
  if (v[LEX_ATTR_NAME])
    return v[LEX_ATTRIBUTE_PREFIX] && after_layout(l, &next) == '|'
      ? LEX_ATTRIBUTE_PREFIX
      : LEX_ATTR_NAME;
  if (v[LEX_ANY_NAME]) return LEX_ANY_NAME;
  if (v[LEX_ENVIRONMENT_NAME] && custom_ident(name))
    return LEX_ENVIRONMENT_NAME;
  if (
    v[LEX_LINE_NAME] &&
    custom_ident(name) &&
    strcmp(name->keyword, "span") != 0 &&
    strcmp(name->keyword, "auto") != 0
  )
    return LEX_LINE_NAME;
  bool logic =
    strcmp(name->keyword, "and") == 0 || strcmp(name->keyword, "or") == 0;
  if (logic && v[NAME_PREFIX] && l->eof(l)) return LEX_IDENTIFIER;
  enum Token value = keyword(
    v,
    name,
    value_keywords,
    ARRAY_LENGTH(value_keywords),
    LEX_IDENTIFIER
  );
  if (value != LEX_IDENTIFIER) return value;
  if (v[LEX_NTH_NAME] && strcmp(name->keyword, "of") == 0) return LEX_OF;
  if (logic && v[BEFORE_LOGIC]) return BEFORE_LOGIC;
  if (v[LEX_CONTAINER_NAME] && container_name(name)) return LEX_CONTAINER_NAME;
  if (v[LEX_CONDITION_NAME] && dashed) {
    int32_t c = after_layout(l, &next);
    if (c == ')' || c == -2) return LEX_CONDITION_NAME;
  }
  if (v[LEX_FONT_TECH] || v[LEX_FONT_FORMAT])
    return keyword(
      v,
      name,
      test_words,
      ARRAY_LENGTH(test_words),
      LEX_IDENTIFIER
    );
  if (v[LEX_STYLE_NAME]) {
    int32_t c = after_layout(l, &next);
    if (
      c == ':' || c == ')' || c == ']' || c == '}' || c == -1 || ends_source(c)
    )
      return LEX_STYLE_NAME;
  }
  if (
    (v[LEX_NOT_NAME] || v[LEX_NOT_PROPERTY]) &&
    strcmp(name->keyword, "not") == 0
  ) {
    int32_t c = after_layout(l, &next);
    if (c == ':' && v[LEX_NOT_PROPERTY]) return LEX_NOT_PROPERTY;
    bool compared = c == ':' || c == '<' || c == '>' || c == '=';
    if (v[LEX_NOT_NAME] && (compared || c == ')' || ends_source(c)))
      return LEX_NOT_NAME;
  }
#ifndef CSS_INLINE
  if (
    v[LEX_MEDIA_BOOLEAN] &&
    (strcmp(name->keyword, "true") == 0 || strcmp(name->keyword, "false") == 0)
  ) {
    int32_t c = after_layout(l, &next);
    bool nested = v[BEFORE_RIGHT_BRACE];
    while (c == ')' || c == ']' || c == -1 || (c == '}' && !nested)) {
      advance(l);
      next = NOT_READ;
      c = after_layout(l, &next);
    }
    if (c == ';' || c == '{' || c == '}' || ends_source(c))
      return LEX_MEDIA_BOOLEAN;
  }
#endif
  if (v[LEX_MEDIA_TYPE] && media_type(name)) return LEX_MEDIA_TYPE;
  bool custom = v[LEX_CUSTOM_NAME] && dashed;
  bool range =
    v[LEX_UNICODE_RANGE_NAME] && strcmp(name->keyword, "unicode-range") == 0;
  enum Token property =
    v[LEX_TYPED_NAME] && property_rule(name) ? LEX_TYPED_NAME : LEX_IDENTIFIER;
  enum ValueMode mode =
    property == LEX_IDENTIFIER ? ALLOW_BLOCK : TYPED_PROPERTY;
#ifndef CSS_INLINE
  if (v[LEX_VALUE_DESCRIPTOR]) {
    const char *any =
      v[LEX_REGISTRATION_DESCRIPTOR] ? "initial-value" : "result";
    if (strcmp(name->keyword, any) == 0) property = LEX_VALUE_DESCRIPTOR;
  }
  if (range && v[LEX_FACE_DESCRIPTOR]) mode = RANGE_LIST;
  for (size_t i = 0; i < ARRAY_LENGTH(descriptor_tables); i++) {
    const DescriptorTable *table = &descriptor_tables[i];
    if (v[table->token] && descriptor_rule(table, name)) {
      property = table->token;
      mode = TYPED_DESCRIPTOR;
      break;
    }
  }
#endif
  if (complete && (custom || range || property != LEX_IDENTIFIER)) {
    plain = false;
    if (skip_gap(l) && l->lookahead == ':') {
      if (custom && property == LEX_IDENTIFIER) return LEX_CUSTOM_NAME;
      advance(l);
      const uint64_t count = 0;
      ValueBounds bounds = {0};
      if (ordinary_value_end(l, &count, &bounds, mode) != ERROR_SENTINEL) {
#ifndef CSS_INLINE
        if (mode == RANGE_LIST && !bounds.substituted)
          return LEX_RANGE_DESCRIPTOR;
#endif
        return property == LEX_IDENTIFIER ? LEX_UNICODE_RANGE_NAME : property;
      }
    }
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
  return token == LEX_IDENTIFIER && plain && next == NOT_READ ? PLAIN_IDENTIFIER
                                                              : token;
}

static inline enum Token
cut_name(const bool *v, const Scanner *typed, const Name *name) {
  enum Token prefix = unfinished_name(v, typed, name);
  if (prefix != ERROR_SENTINEL) return prefix;
  if (v[OF_PREFIX] && word_prefix(name, "of")) return OF_PREFIX;
  if (v[MODIFIER_PREFIX] && (word_prefix(name, "i") || word_prefix(name, "s")))
    return MODIFIER_PREFIX;
  if (v[NTH_PREFIX] && (word_prefix(name, "odd") || word_prefix(name, "even")))
    return NTH_PREFIX;
#ifndef CSS_INLINE
  if (
    v[SOURCE_PREFIX] &&
    (function_prefix(name, "url") ||
      (v[LEX_SRC_OPEN] && function_prefix(name, "src")))
  )
    return SOURCE_PREFIX;
  if (v[RANGE_PREFIX]) {
    bool range = range_follows(v) &&
      !name->needs_spelling &&
      strcmp(name->keyword, "u") == 0;
    if (range || function_prefix(name, "env")) return RANGE_PREFIX;
  }
#endif
  if (n_digits(name, 0) || n_digits(name, 1)) return ERROR_SENTINEL;
  if (v[NTH_N_PREFIX] && nth_n_prefix(name, false)) return NTH_N_PREFIX;
  if (v[NTH_PREFIX] && (nth_n_prefix(name, false) || nth_n_prefix(name, true)))
    return NTH_PREFIX;
  return ERROR_SENTINEL;
}

static inline enum Token identifier_token(
  TSLexer *l,
  const bool *v,
  const Scanner *typed,
  const Name *name,
  bool complete
) {
  bool eof = l->eof(l);
  enum Token token = name_token(l, v, name, complete);
  bool generic = token == LEX_IDENTIFIER ||
    token == PLAIN_IDENTIFIER ||
    token == LEX_NTH_NAME;
  if (eof && generic) {
    enum Token prefix = cut_name(v, typed, name);
    if (prefix != ERROR_SENTINEL) return prefix;
  }
  if (name->incomplete_escape)
    return !generic && v[LEX_CUT_NAME] ? LEX_CUT_NAME : LEX_IDENTIFIER_EOF;
  if (token == PLAIN_IDENTIFIER) l->mark_end(l);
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
    if (l->eof(l)) {
      if (v[PSEUDO_URL_NAME_BOUNDARY]) return PSEUDO_URL_NAME_BOUNDARY;
      if (v[NAME_PREFIX]) return NAME_PREFIX;
    }
    skip_slashes(l);
  }
  return name_boundary && !v[token] ? name_boundary_token(v) : token;
}

static inline bool calculation_word(const char *words, const Name *name) {
  if (!words) return false;
  if (*words == '*') return true;
  while (*words) {
    size_t length = 0;
    while (words[length] && words[length] != ' ') length++;
    if (length == name->length && !strncmp(words, name->keyword, length))
      return true;
    words += length + (words[length] == ' ');
  }
  return false;
}

#ifndef CSS_INLINE
static inline enum Token
restricted_item(TSLexer *l, const bool *v, const Name *name, bool complete) {
  static const char *const animated[] = {
    "animation",
    "animation-name",
    "animation-duration",
    "animation-delay",
    "animation-direction",
    "animation-fill-mode",
    "animation-iteration-count",
    "animation-play-state",
    "animation-timeline"
  };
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
  bool position = v[POSITION_MARK];
  const char *const *listed = position ? positions : animated;
  size_t count = position ? ARRAY_LENGTH(positions) : ARRAY_LENGTH(animated);
  bool blocked = (complete && one_of(name, listed, count)) != position;
  bool completes = !position;
  if (l->eof(l))
    for (size_t i = 0; i < count; i++)
      completes = completes || word_prefix(name, listed[i]);
  else completes = false;
  if (l->lookahead == '(') return ITEM_START;
  bool colon = complete && skip_gap(l) && l->lookahead == ':';
  if (colon) advance(l);
  enum ValueMode mode = custom_name(name) ? ANY_BLOCK : ALLOW_BLOCK;
  ValueBounds bounds = {0};
  const uint64_t start = 0;
  if (
    ordinary_value_end(l, &start, &bounds, colon ? mode : NO_BLOCK) ==
      ERROR_SENTINEL ||
    (!blocked && !bounds.priority)
  )
    return ITEM_START;
  if (completes) return WORD_PREFIX;
  return position ? POSITION_MARK : FRAME_MARK;
}
#endif

static inline bool ident_like(
  TSLexer *l,
  const bool *v,
  Name *name,
  bool name_boundary,
  bool bounded,
  const Scanner *typed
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
#ifndef CSS_INLINE
  if (v[FRAME_MARK] || v[POSITION_MARK])
    return emit(l, v, restricted_item(l, v, name, complete));
#endif
  if (v[ITEM_START]) {
    int32_t next = input(l);
    if (!complete || (next != ':' && next != '('))
      return emit(l, v, ITEM_START);
  }
  if (
    v[LEX_CALC_KEYWORD] &&
    complete &&
    l->lookahead != '(' &&
    calculation_word(typed ? value_state(typed)->keywords : NULL, name)
  )
    return emit(l, v, LEX_CALC_KEYWORD);
  if (!complete || l->lookahead != '(')
    return emit(l, v, identifier_token(l, v, typed, name, complete));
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

static inline bool cut_percentage(TSLexer *l, const bool *v) {
#ifdef CSS_INLINE
  (void)v;
  return false && l;
#else
  return l->eof(l) && emit(l, v, PERCENTAGE_PREFIX);
#endif
}

static inline bool cut_number(TSLexer *l, const bool *v, bool integer) {
  if (cut_percentage(l, v)) return true;
  return l->eof(l) &&
    (integer || !v[LEX_SIGNED_INTEGER]) &&
    emit(l, v, NUMBER_PREFIX);
}

static inline bool
numeric(TSLexer *l, const bool *v, bool fraction, bool has_sign) {
  bool integer = !fraction;
  digits(l);
  if (!fraction && l->lookahead == '.') {
    advance(l);
    if (cut_number(l, v, false)) return true;
    if (!digit(l->lookahead))
      return emit(l, v, number_token(v, integer, has_sign));
    integer = false;
    digits(l);
  }
  Name unit = {0};
  enum Exponent exponent = read_exponent(l, &unit);
  if (exponent == CUT_EXPONENT && cut_number(l, v, false)) return true;
  if (exponent == EXPONENT) integer = false;
  if (unit.length)
    return (cut_exponent(&unit) && cut_percentage(l, v)) ||
      emit(l, v, dimension_token(&unit));
  if (l->lookahead == '%') return emit(l, v, PERCENTAGE_NUMBER);
  take_leading_dash(l, &unit);
  if (unit.length && l->eof(l) && v[LEX_DASHED_NUMBER])
    return emit(l, v, LEX_DASHED_NUMBER);
  if (!name_start(l, &unit))
    return (!unit.length && cut_percentage(l, v)) ||
      emit(l, v, number_token(v, integer, has_sign));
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

static inline enum Token reference_slash(TSLexer *l) {
  if (l->eof(l)) return ERROR_SENTINEL;
  bool layout = skip_comments(l);
  Name prefix = {0};
  if (layout && l->eof(l)) return REFERENCE_PREFIX;
  if (layout && l->lookahead != '|') {
    if (!identifier_start(l, &prefix)) return ERROR_SENTINEL;
    if (!name_tail(l, &prefix))
      return l->eof(l) ? REFERENCE_PREFIX : ERROR_SENTINEL;
    if (!skip_comments(l)) return REFERENCE_SLASH;
    if (l->eof(l)) return REFERENCE_PREFIX;
  }
  if (!layout || l->lookahead != '|') return ERROR_SENTINEL;
  advance(l);
  Name local = {0};
  if (!skip_comments(l)) return ERROR_SENTINEL;
  if (l->eof(l)) return REFERENCE_PREFIX;
  if (!identifier_start(l, &local)) return ERROR_SENTINEL;
  if (!name_tail(l, &local))
    return l->eof(l) ? REFERENCE_PREFIX : ERROR_SENTINEL;
  if (!skip_comments(l)) return REFERENCE_SLASH;
  return l->eof(l) ? REFERENCE_PREFIX : ERROR_SENTINEL;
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
  if (v[TERM_EOF]) return TERM_EOF;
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

static inline enum Token priority_suffix(TSLexer *l, bool nested) {
  enum Token token = priority_name(l);
  if (token == IMPORTANT_BANG) {
    bool layout = skip_layout(l);
    if (!layout && l->eof(l)) return PARTIAL_BANG;
    int32_t c = l->lookahead;
    bool end = l->eof(l) || (nested ? c == ')' : declaration_end(c));
    if (!layout || !end) token = ERROR_SENTINEL;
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
  const Scanner *typed
) {
  if (c == '*' && v[BEFORE_MATH_OPERATOR])
    return emit(l, v, BEFORE_MATH_OPERATOR);
  if (c == '/') {
    advance(l);
    if (
      v[BEFORE_MATH_OPERATOR] &&
      l->lookahead != '*' &&
      !(v[FINAL_SLASH] && l->eof(l))
    )
      return emit(l, v, BEFORE_MATH_OPERATOR);
    if (v[NO_LEFT_SPACE]) return false;
    if (v[BEFORE_COMMENT] && l->lookahead == '*')
      return emit(l, v, BEFORE_COMMENT);
    if (v[REFERENCE_SLASH] && !l->eof(l)) {
      l->mark_end(l);
      return emit(l, v, reference_slash(l));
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
  if (c == '@') return at_name(l, v);
  if (c == '#') return hash_name(l, v);
  if (digit(c)) return numeric(l, v, false, false);
  Name name = {0};
  if (c == '-' || c == '+' || c == '.') {
    advance(l);
    if (cut_number(l, v, c != '.')) return true;
    if (c == '-' && l->eof(l)) {
      const Name dash = {.keyword = "-", .length = 1};
      enum Token prefix = unfinished_name(v, typed, &dash);
      if (prefix != ERROR_SENTINEL) return emit(l, v, prefix);
    }
    if (c == '+' && l->eof(l) && v[FINAL_PLUS]) {
      l->mark_end(l);
      return emit(l, v, FINAL_PLUS);
    }
    if (c != '.' && (v[BEFORE_MATH_OPERATOR] || v[NO_LEFT_SPACE])) {
      bool fraction = l->lookahead == '.';
      if (standalone_sign(l, c)) {
        if (cut_number(l, v, false)) return true;
        if (v[BEFORE_MATH_SIGN]) return emit(l, v, BEFORE_MATH_SIGN);
        return emit(
          l,
          v,
          v[BEFORE_MATH_OPERATOR] ? BEFORE_MATH_OPERATOR : NO_LEFT_SPACE
        );
      }
      if (fraction) return numeric(l, v, true, true);
    }
    if (c == '-' && l->eof(l)) {
      l->mark_end(l);
      return emit(l, v, final_delimiter(v, FINAL_DASH));
    }
    if (name_boundary && (digit(l->lookahead) || l->lookahead == '.'))
      return emit(l, v, name_boundary_token(v));
    if (digit(l->lookahead)) return numeric(l, v, c == '.', c != '.');
    if (c != '.' && l->lookahead == '.') {
      advance(l);
      return digit(l->lookahead) ? numeric(l, v, true, true)
                                 : cut_percentage(l, v);
    }
    if (c == '+' && v[NTH_PLUS]) return nth_plus(l, v);
    if (c != '-') return false;
    append(&name, '-');
  }
  return ident_like(l, v, &name, name_boundary, bounded, typed);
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

static inline bool closed_value_eof(const TSLexer *lexer) {
  (void)lexer;
  return false;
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
  IMPORTANT_PREFIX = -7,
  SUBSTITUTION_NAME = -8,
  ENV_NAME = -9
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
  if (prefixed || !complete) return VALUE_ATOM;
  if (l->lookahead != '(') {
    if (strcmp(name.keyword, "important") == 0) return IMPORTANT_NAME;
    return l->eof(l) && word_prefix(&name, "important") ? IMPORTANT_PREFIX
                                                        : VALUE_ATOM;
  }
  enum Token function = substitution(&name);
  if (function == LEX_ENV_OPEN) return ENV_NAME;
  if (function != ERROR_SENTINEL) return SUBSTITUTION_NAME;
  if (strcmp(name.keyword, "url") != 0) return VALUE_ATOM;
  advance(l);
  skip_spaces(l);
  if (l->lookahead == '"' || l->lookahead == '\'') return '(';
  skip_url(l);
  return VALUE_ATOM;
}

typedef struct {
  enum ValueKind kind;
  bool cut_number;
  Name name;
} ValueToken;

static inline unsigned short
value_id(const ValueName *table, size_t count, const Name *name) {
  size_t first = 0;
  while (first < count) {
    size_t mid = first + (count - first) / 2;
    int order = strcmp(name->keyword, table[mid].name);
    if (!order) return table[mid].id;
    if (order < 0) count = mid;
    else first = mid + 1;
  }
  return 0;
}

static inline unsigned short property_rule(const Name *name) {
  return value_id(value_properties, ARRAY_LENGTH(value_properties), name);
}

#ifndef CSS_INLINE
static inline unsigned short
descriptor_rule(const DescriptorTable *table, const Name *name) {
  const ValueName *first = table->values;
  if (strcmp(first->name, "*") == 0) return first->id;
  return value_id(first, table->count, name);
}
#endif

static inline bool value_name(TSLexer *l, Name *name) {
  return identifier_start(l, name) && name_tail(l, name);
}

static inline enum ValueKind value_number(TSLexer *l, ValueToken *token) {
  Name *unit = &token->name;
  bool integer = digit(l->lookahead);
  bool zero = digits(l);
  if (l->lookahead == '.') {
    advance(l);
    if (!digit(l->lookahead)) {
      token->cut_number = l->eof(l);
      if (!integer) return KIND_OTHER;
      return zero ? KIND_ZERO : KIND_INTEGER;
    }
    zero = digits(l) && zero;
    integer = false;
  }
  if (read_exponent(l, unit) == EXPONENT) integer = false;
  if (!unit->length && l->lookahead == '%') return KIND_PERCENTAGE;
  if (unit->length || value_name(l, unit)) {
    for (size_t i = 0; i < ARRAY_LENGTH(value_units); i++)
      if (strcmp(unit->keyword, value_units[i].name) == 0)
        return value_units[i].kind;
    return KIND_OTHER;
  }
  if (zero) return integer ? KIND_ZERO : KIND_DECIMAL_ZERO;
  return integer ? KIND_INTEGER : KIND_NUMBER;
}

static inline enum ValueKind value_hash(TSLexer *l, Name *name) {
  name->prefixed = true;
  name_tail(l, name);
  if (!name->length) return KIND_OTHER;
  for (unsigned i = 0; i < name->length; i++)
    if (hex_digit(name->keyword[i]) < 0) return KIND_HASH;
  switch (name->length) {
    case 3:
    case 4:
    case 6:
    case 8:
      return KIND_HEX;
    default:
      return KIND_HASH;
  }
}

static inline ValueToken value_token(TSLexer *l, int32_t c) {
  ValueToken token = {.kind = KIND_OTHER};
  Name *name = &token.name;
  bool raw_dash_pair = false;
  switch (c) {
    case ',':
      token.kind = KIND_COMMA;
      return token;
    case '"':
    case '\'':
      token.kind = KIND_STRING;
      return token;
    case '[':
      token.kind = KIND_LINE_NAMES;
      return token;
    case '{':
      token.kind = KIND_BLOCK;
      return token;
    case ';':
    case '!':
      token.kind = KIND_COUNT;
      return token;
    case '#':
      advance(l);
      token.kind = value_hash(l, name);
      return token;
    case '-':
    case '+':
      advance(l);
      if (digit(l->lookahead) || l->lookahead == '.') {
        token.kind = value_number(l, &token);
        return token;
      }
      append(name, c);
      if (c == '+') return token;
      raw_dash_pair = l->lookahead == '-';
      break;
    default:
      if (digit(c) || c == '.') {
        token.kind = value_number(l, &token);
        return token;
      }
  }
  if (!name_start(l, name) || (raw_dash_pair && l->lookahead == '>'))
    return token;
  name_tail(l, name);
  if (l->lookahead != '(') {
    token.kind = KIND_IDENTIFIER;
    if (custom_name(name)) token.kind = KIND_DASHED;
    else if (!custom_ident(name)) token.kind = KIND_RESERVED;
    return token;
  }
  token.kind = KIND_FUNCTION;
  for (size_t i = 0; i < ARRAY_LENGTH(math_functions); i++)
    if (strcmp(name->keyword, math_functions[i].name) == 0)
      token.kind = KIND_MATH;
  if (strcmp(name->keyword, "url") == 0) {
    advance(l);
    skip_spaces(l);
    if (l->lookahead != '\'' && l->lookahead != '"') token.kind = KIND_URL;
  }
  append(name, '(');
  return token;
}

static inline const ValueEdge *symbol_edge(
  const Scanner *scanner,
  const ValueState *state,
  unsigned short symbol
) {
  static const ValueEdge excluded = {0};
  const ValueEdge *result = NULL;
  for (unsigned i = 0; i < state->count; i++) {
    const ValueEdge *edge = &value_edges[state->first + i];
    if (edge->symbol != symbol) continue;
    if (!(edge->items & scanner->items)) return edge;
    result = &excluded;
  }
  return result;
}

static inline bool toggle_excludes(const Scanner *scanner, const Name *name) {
  if (strcmp(name->keyword, "calc(") && strcmp(name->keyword, "toggle("))
    return false;
  for (unsigned i = 0; i < scanner->depth; i++)
    if (
      value_states[scanner->frames[i] & FRAME_STATE].accepts == SYMBOL_TOGGLED
    )
      return true;
  return false;
}

static inline const ValueEdge *
value_edge(const Scanner *scanner, const ValueToken *token) {
  if (token->kind == KIND_COUNT || toggle_excludes(scanner, &token->name))
    return NULL;
  const ValueState *state = value_state(scanner);
  const ValueEdge *edge = NULL;
  if (between(token->kind, KIND_IDENTIFIER, KIND_FUNCTION)) {
    unsigned short name =
      value_id(value_names, ARRAY_LENGTH(value_names), &token->name);
    if (name) edge = symbol_edge(scanner, state, name);
  }
  if (!edge) edge = symbol_edge(scanner, state, value_kinds[token->kind]);
  return edge && edge->state ? edge : NULL;
}

static inline bool reads_kind(const Scanner *scanner, enum ValueKind kind) {
  const ValueEdge *edge =
    symbol_edge(scanner, value_state(scanner), value_kinds[kind]);
  return edge && edge->state;
}

static inline bool name_prefix(const Scanner *scanner, const Name *name) {
  if (substitution_prefix(name, descriptor_value(scanner))) return true;
  if (reads_kind(scanner, KIND_IDENTIFIER)) return true;
  if (reads_kind(scanner, KIND_DASHED) && word_prefix(name, "--")) return true;
  if (reads_kind(scanner, KIND_URL) && word_prefix(name, "url(")) return true;
  if (reads_kind(scanner, KIND_MATH))
    for (size_t i = 0; i < ARRAY_LENGTH(math_functions); i++)
      if (function_prefix(name, math_functions[i].name)) return true;
  const ValueState *state = value_state(scanner);
  for (size_t i = 0; i < ARRAY_LENGTH(value_names); i++) {
    if (!word_prefix(name, value_names[i].name)) continue;
    const ValueEdge *edge = symbol_edge(scanner, state, value_names[i].id);
    if (edge && edge->state) return true;
  }
  return false;
}

static inline bool number_prefix(const Scanner *scanner, const Name *unit) {
  bool open = !unit->length || cut_exponent(unit);
  if (
    open &&
    (reads_kind(scanner, KIND_NUMBER) || reads_kind(scanner, KIND_PERCENTAGE))
  )
    return true;
  for (size_t i = 0; i < ARRAY_LENGTH(value_units); i++)
    if (
      (open || word_prefix(unit, value_units[i].name)) &&
      reads_kind(scanner, value_units[i].kind)
    )
      return true;
  return false;
}

static inline bool hash_prefix(const Scanner *scanner, const Name *name) {
  if (reads_kind(scanner, KIND_HASH)) return true;
  if (!reads_kind(scanner, KIND_HEX) || name->length > 8) return false;
  for (unsigned i = 0; i < name->length; i++) {
    if (hex_digit(name->keyword[i]) >= 0) continue;
    const char *digit = "0123456789abcdef";
    while (*digit && !extend_escape(name, (unsigned char)*digit)) digit++;
    if (i + 1 < name->length || !*digit) return false;
  }
  return name->length < 8 || name->escape_room;
}

static inline bool
value_prefix(const Scanner *scanner, const ValueToken *token, int32_t first) {
  const Name *name = &token->name;
  if (first == '/') return true;
  if (first == '#') return hash_prefix(scanner, name);
  if (between(token->kind, KIND_IDENTIFIER, KIND_RESERVED))
    return name_prefix(scanner, name);
  if (strcmp(name->keyword, "-") == 0 || strcmp(name->keyword, "+") == 0) {
    const Name none = {0};
    return reads_kind(scanner, KIND_INTEGER) ||
      number_prefix(scanner, &none) ||
      (first == '-' && name_prefix(scanner, name));
  }
  return (digit(first) || first == '.' || first == '-' || first == '+') &&
    number_prefix(scanner, name);
}

static inline void value_move(unsigned short *frame, unsigned short state) {
  *frame = (*frame & (WHOLE_FRAME | DESCRIPTOR_FRAME)) | state;
}

static inline bool
end_value(TSLexer *l, const bool *v, Scanner *scanner, enum Token token) {
  unsigned short form = value_state(scanner)->accepts;
  if (--scanner->depth) {
    const ValueState *state = value_state(scanner);
    for (unsigned i = 0; i < state->count; i++) {
      const ValueEdge *edge = &value_edges[state->first + i];
      if (edge->symbol != form && edge->symbol != SYMBOL_RETURN) continue;
      scanner->items &= ~edge->items;
      value_move(&scanner->frames[scanner->depth - 1], edge->state);
      break;
    }
  }
  return emit(l, v, token);
}

static inline bool value_step(TSLexer *l, const bool *v, Scanner *scanner) {
  int32_t c = input(l);
  l->mark_end(l);
  bool eof = l->eof(l);
  bool braced = v[TERM_BLOCK_END];
  unsigned short *frame = &scanner->frames[scanner->depth - 1];
  bool settled = value_state(scanner)->accepts || (*frame & REPORTED_FRAME);
  bool argument = (*frame & WHOLE_FRAME) && !braced;
  bool argument_end = argument && (c == ',' || c == ')' || eof);
  if (argument_end) {
    scanner->depth--;
    frame--;
    if (settled)
      settled = value_state(scanner)->accepts || (*frame & REPORTED_FRAME);
    else if (c == ',') {
      *frame |= REPORTED_FRAME;
      return emit(l, v, TERM_GAP);
    }
  }

  bool slash = c == '/';
  if (slash) advance(l);
  bool layout = space(c) || (slash && l->lookahead == '*');
  if (layout) {
    if (!v[TERM_END] || scanner->depth != 1 || !settled) return false;
    if (slash) skip_comment(l);
    if (!skip_layout(l)) return emit(l, v, TERM_CONTINUE);
    c = input(l);
    eof = l->eof(l);
  }

  bool end = c == (braced ? '}' : ')');
  if (scanner->depth == 1) {
    end = declaration_end(c);
    if (c == '!') {
      advance(l);
      end = priority_suffix(l, false) != ERROR_SENTINEL;
    }
  }
  if (end || eof) {
    if (settled)
      return end_value(l, v, scanner, braced ? TERM_BLOCK_END : TERM_END);
    *frame |= REPORTED_FRAME;
    return emit(l, v, eof ? TERM_EOF : TERM_GAP);
  }
  if (layout) return emit(l, v, TERM_CONTINUE);
  if (c == -1) *frame |= REPORTED_FRAME;
  if (c == ')' || c == ']' || c == '}' || c == -1)
    return emit(l, v, TERM_RECOVERY);

  ValueToken token = {.kind = KIND_SLASH};
  if (!slash) token = value_token(l, c);
  const ValueEdge *edge = value_edge(scanner, &token);
  if (edge && edge->start == START_WHOLE) {
    value_move(frame, edge->state);
    *++frame = (*scanner->frames & FRAME_STATE) | WHOLE_FRAME;
    scanner->depth++;
    scanner->items = 0;
    if (token.kind == KIND_BLOCK) return emit(l, v, TERM_BLOCK);
    edge = value_edge(scanner, &token);
  }
  bool gap = edge && edge->start == START_GAP && !(*frame & REPORTED_FRAME);
  bool unfinished = !edge || gap || (token.cut_number && !edge->start);
  bool partial = unfinished && l->eof(l) && value_prefix(scanner, &token, c);
  if (!edge || (gap && partial)) {
    unsigned short next = value_state(scanner)->recovery;
    if (next) value_move(frame, next);
    else *frame |= REPORTED_FRAME;
    return emit(l, v, partial ? TERM_PARTIAL : TERM_BAD);
  }
  if (gap) {
    *frame |= REPORTED_FRAME;
    return emit(l, v, TERM_GAP);
  }
  bool property = scanner->depth == 1 || (*frame & WHOLE_FRAME);
  if (token.kind == KIND_COMMA && property) scanner->items = 0;
  scanner->items |= edge->items;
  value_move(frame, edge->state);
  if (partial) return emit(l, v, TERM_PARTIAL);
  if (token.kind == KIND_COMMA) return emit(l, v, TERM_COMMA);
  if (edge->start == START_ANY) return emit(l, v, TERM_ANY);
  if (edge->start == START_SUM) return emit(l, v, TERM_SUM);
#ifndef CSS_INLINE
  if (edge->start == START_SYNTAX) return emit(l, v, TERM_SYNTAX);
#endif
  if (slash) return emit(l, v, TERM_SLASH);
  if (token.kind == KIND_LINE_NAMES) return emit(l, v, TERM_LINES);
  if (!edge->start) return emit(l, v, TERM_OK);
  if (scanner->depth + 1 >= ARRAY_LENGTH(scanner->frames))
    return emit(l, v, TERM_ANY);
  scanner->frames[scanner->depth++] = edge->start;
  return emit(l, v, TERM_CALL);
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
  bool descriptor = mode == RANGE_LIST || mode == TYPED_DESCRIPTOR;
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
    bool substituted = c == ENV_NAME || (c == SUBSTITUTION_NAME && !descriptor);
    if (substituted) bounds->substituted = true;
    if (substituted && mode >= TYPED_PROPERTY) {
      if (stack != local) ts_free(stack);
      return ERROR_SENTINEL;
    }
    after_less_bang = after_less && c == '!';
    after_less = c == '<';
    if (c == VALUE_COMMENT) continue;
    token_end = *count;
    if (c == VALUE_SPACE) continue;
#ifdef CSS_INLINE
    bool final_slash = curly;
#else
    bool final_slash = mode == RANGE_LIST && !curly;
#endif
    if (final_slash && important && c == '/' && l->eof(l)) break;
    if (!depth) {
      important = bang &&
        (c == IMPORTANT_NAME || (c == IMPORTANT_PREFIX && mode == RANGE_LIST));
      bang = c == '!';
      if (bang) {
        bang_position = position;
        items_before_bang = items;
      }
      items++;
      if (c == '{') curly = true;
      if (curly && mode != ANY_BLOCK && (items > 1 || mode == NO_BLOCK)) break;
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
  if (bang && mode == RANGE_LIST && l->eof(l)) important = true;
  if (important) items = items_before_bang;
  if (curly && mode != ANY_BLOCK && (items != 1 || mode == NO_BLOCK))
    return ERROR_SENTINEL;
  if (depth) token_end = *count;
  bounds->priority = important ? token_end + 1 - bang_position : 0;
  if (!items) return EMPTY_VALUE;
  bounds->remaining = token_end + 1;
  bounds->end = !l->eof(l) ? END_IN_SOURCE
    : token_end == *count  ? END_AT_EOF
                           : END_BEFORE_COMMENT;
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

static inline bool ordinary_value_follows(TSLexer *l, enum ValueMode mode) {
  const uint64_t count = 0;
  ValueBounds bounds;
  return ordinary_value_end(l, &count, &bounds, mode) != ERROR_SENTINEL;
}

static inline unsigned serialize(void *payload, char *buffer) {
  const Scanner *scanner = payload;
  if (!scanner) return 0;
  if (scanner->depth) {
    unsigned size = scanner->depth * sizeof(*scanner->frames);
    memcpy(buffer, &scanner->items, sizeof(scanner->items));
    memcpy(buffer + sizeof(scanner->items), scanner->frames, size);
    return sizeof(scanner->items) + size;
  }
  if (!scanner->bounds.remaining) {
    *buffer = 1;
    return scanner->after_pseudo_url_boundary;
  }
  memcpy(buffer, &scanner->bounds, BOUNDS_SIZE);
  if (!scanner->after_pseudo_url_boundary) return BOUNDS_SIZE;
  memset(buffer + BOUNDS_SIZE, 1, 2);
  return BOUNDS_SIZE + 2;
}

static inline void
deserialize(void *payload, const char *buffer, unsigned length) {
  Scanner *scanner = payload;
  if (!scanner) return;
  scanner->bounds = (ValueBounds){0};
  scanner->after_pseudo_url_boundary = false;
  scanner->depth = 0;
  scanner->items = 0;
  if (length % 2) {
    scanner->after_pseudo_url_boundary =
      length == 1 || length == BOUNDS_SIZE + 2;
    if (length >= BOUNDS_SIZE) memcpy(&scanner->bounds, buffer, BOUNDS_SIZE);
  } else if (length > sizeof(scanner->items)) {
    unsigned size = length - sizeof(scanner->items);
    memcpy(&scanner->items, buffer, sizeof(scanner->items));
    memcpy(scanner->frames, buffer + sizeof(scanner->items), size);
    scanner->depth = size / sizeof(*scanner->frames);
  }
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

static inline int32_t syntax_char(TSLexer *l, Name *name) {
  for (;;) {
    int32_t c = input(l);
    if (c < 0 || newline(c) || c == '"' || c == '\'') return -1;
    advance(l);
    if (c != '\\') return c;
    if (l->eof(l)) return -1;
    if (!newline(l->lookahead)) return read_escape(l, name);
    take_space(l);
  }
}

static inline enum Token syntax_type(const Name *type) {
  if (strcmp(type->keyword, "transform-list") == 0) return FIXED_TYPE_OPEN;
  return one_of(type, syntax_types, ARRAY_LENGTH(syntax_types))
    ? TYPE_OPEN
    : ERROR_SENTINEL;
}

static inline bool syntax_type_prefix(const Name *type) {
  for (size_t i = 0; i < ARRAY_LENGTH(syntax_types); i++)
    if (word_prefix(type, syntax_types[i])) return true;
  return word_prefix(type, "transform-list");
}

static inline bool escape_prefix(const Name *name, const char *characters) {
  for (; *characters; characters++)
    if (extend_escape(name, (unsigned char)*characters)) return true;
  return false;
}

static inline bool name_escape_prefix(const Name *name) {
  return name->escape_room > 1 ||
    (name->escape_room && name->escape_prefix > 1);
}

static inline bool syntax_name_code_point(int32_t c) {
  return name_code_point(c) || c == '\\';
}

static inline int32_t syntax_name(TSLexer *l, Name *name) {
  int32_t c;
  while (syntax_name_code_point(c = syntax_char(l, name))) append(name, c);
  return c;
}

static inline void skip_syntax_text(TSLexer *l) {
  do advance(l);
  while (
    input(l) >= 0 &&
    !space(l->lookahead) &&
    l->lookahead != '|' &&
    l->lookahead != '"' &&
    l->lookahead != '\'' &&
    l->lookahead != '\\'
  );
}

static inline enum Token
syntax_component(TSLexer *l, const bool *v, int32_t c, Name *name) {
  if (v[SYNTAX_TYPE] && c == '<') {
    c = syntax_name(l, name);
    enum Token type = syntax_type(name);
    if (
      type != ERROR_SENTINEL && (c < 0 || c == '>' || escape_prefix(name, ">"))
    )
      return c == '>' ? type == TYPE_OPEN ? SYNTAX_TYPE : SYNTAX_FIXED
                      : WORD_PREFIX;
    if (c >= 0 && name->escape_room) append(name, c);
    return !name->length || syntax_type_prefix(name) ? WORD_PREFIX
                                                     : ERROR_SENTINEL;
  }
  if (v[SYNTAX_IDENT] && (ident_start(c) || c == '-' || c == '\\')) {
    append(name, c);
    c = syntax_name(l, name);
    if (name->keyword[0] == '-' && digit(name->keyword[1]))
      return ERROR_SENTINEL;
    bool cut = c >= 0 && name_escape_prefix(name);
    return !cut && custom_ident(name) && strcmp(name->keyword, "-") != 0
      ? SYNTAX_IDENT
      : WORD_PREFIX;
  }
  return ERROR_SENTINEL;
}

static inline bool syntax_token(TSLexer *l, const bool *v, int32_t raw) {
  if (v[SYNTAX_WORD]) {
    if (name_code_point(raw)) {
      do advance(l);
      while (name_code_point(input(l)));
      l->mark_end(l);
      return finish_character(l, emit(l, v, SYNTAX_WORD));
    }
    l->mark_end(l);
    if (raw != '\\') return finish_character(l, emit(l, v, SYNTAX_END));
    advance(l);
    bool word = l->eof(l) ||
      newline(l->lookahead) ||
      syntax_name_code_point(read_escape(l, NULL));
    return emit(l, v, word ? SYNTAX_WORD_ESCAPE : SYNTAX_END);
  }
  if (v[SYNTAX_MULTIPLIER]) {
    l->mark_end(l);
    int32_t c = raw;
    enum Token token = SYNTAX_MULTIPLIER;
    if (raw == '\\') {
      advance(l);
      if (newline(l->lookahead)) {
        take_space(l);
        c = syntax_char(l, NULL);
        token = SYNTAX_WORD_ESCAPE;
      } else c = read_escape(l, NULL);
    }
    return emit(l, v, c == '+' || c == '#' ? token : SYNTAX_END);
  }
  bool quote = raw == '"' || raw == '\'';
  bool close = raw == (v[SYNTAX_SINGLE_CLOSE] ? '\'' : '"');
  if (v[SYNTAX_QUOTE]) {
    if (!quote || close) return emit(l, v, SYNTAX_END);
    skip_syntax_text(l);
    return emit(l, v, SYNTAX_QUOTE);
  }
  if (v[SYNTAX_INVALID_WORD]) {
    if (v[SYNTAX_BAD_ESCAPE] && raw == '\\')
      return emit(l, v, SYNTAX_BAD_ESCAPE);
    skip_syntax_text(l);
    return emit(l, v, SYNTAX_INVALID_WORD);
  }
  if (close || newline(raw)) {
    if (v[SYNTAX_GAP]) return emit(l, v, SYNTAX_GAP);
    if (newline(raw)) return emit(l, v, AT_NEWLINE);
    advance(l);
    return emit(l, v, raw == '\'' ? SYNTAX_SINGLE_CLOSE : SYNTAX_DOUBLE_CLOSE);
  }
  if (space(raw)) {
    do take_space(l);
    while (space(input(l)) && !newline(l->lookahead));
    return emit(l, v, SPACE);
  }
  l->mark_end(l);
  Name name = {0};
  int32_t c = raw;
  advance(l);
  if (raw == '\\') {
    bool cut = l->eof(l);
    if (cut || newline(l->lookahead)) {
      if (!cut) take_space(l);
      l->mark_end(l);
      return emit(l, v, ESCAPE);
    }
    c = read_escape(l, &name);
    if (space(c)) return emit(l, v, SYNTAX_SPACE);
  }
  if (c == '*' && v[SYNTAX_STAR]) return emit(l, v, SYNTAX_STAR);
  if (c == '|' && v[SYNTAX_GAP]) return emit(l, v, SYNTAX_GAP);
  if (c == '|' && v[SYNTAX_PIPE]) return emit(l, v, SYNTAX_PIPE);
  bool cut = name.escape_room;
  enum Token token = syntax_component(l, v, c, &name);
  if (
    cut &&
    token == ERROR_SENTINEL &&
    (escape_prefix(&name, "\t\n\f\r ") ||
      (v[SYNTAX_PIPE] && escape_prefix(&name, "|")) ||
      (v[SYNTAX_IDENT] && name_escape_prefix(&name)))
  )
    token = WORD_PREFIX;
  if (token != ERROR_SENTINEL && (token != WORD_PREFIX || l->eof(l)))
    return emit(l, v, token);
  return emit(l, v, raw == '\\' ? SYNTAX_BAD_ESCAPE : SYNTAX_BAD);
}

static inline bool
scan(TSLexer *l, const bool *v, bool bounded, const Scanner *typed) {
  if (v[LAST_NAME_TEXT]) return finish_lookahead(l, name_piece(l, v));
  int32_t c = input(l);
  if (c < 0 && v[SYNTAX_END]) {
    l->mark_end(l);
    return emit(l, v, SYNTAX_END);
  }
  if (c == -2) return emit(l, v, end_token(v));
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
  if (v[COMPARISON_GAP] && c == '/') {
    l->mark_end(l);
    if (skip_comments(l) && l->lookahead == '=')
      return emit(l, v, COMPARISON_GAP);
    return false;
  }
  if (v[OPERAND_SPACE] && !(bounded && c == '/')) {
    if (space(c)) {
      skip_spaces(l);
      return emit(l, v, OPERAND_SPACE);
    }
    l->mark_end(l);
    if (c == '/') {
      bool comments = skip_comments(l);
      if (l->eof(l)) return !comments && emit(l, v, OPERAND_SPACE);
      if (comments && space(l->lookahead)) return false;
    }
    return emit(l, v, NO_RIGHT_SPACE);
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
  if (
    v[SYNTAX_SINGLE_CLOSE] ||
    v[SYNTAX_DOUBLE_CLOSE] ||
    v[SYNTAX_WORD] ||
    v[SYNTAX_MULTIPLIER] ||
    v[SYNTAX_INVALID_WORD] ||
    v[SYNTAX_QUOTE]
  )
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
    return skip_layout(l) &&
      (l->lookahead == '.' ||
        (v[LEX_ENVIRONMENT_NAME] && l->lookahead != ')')) &&
      emit(l, v, TRANSITION_GAP);
  }
#ifndef CSS_INLINE
  bool page = v[PAGE_GAP] || v[LEX_PAGE_PSEUDO];
  if (space(c) && (page || (v[UNEXPECTED_SPACE] && v[BEFORE_LAYER_DOT]))) {
    skip_spaces(l);
    l->mark_end(l);
    if (!skip_layout(l)) return false;
    if (l->lookahead == ':') return emit(l, v, PAGE_GAP);
    if (l->lookahead == '.') {
      advance(l);
      return v[LAYER_END] &&
        !digit(l->lookahead) &&
        emit(l, v, UNEXPECTED_SPACE);
    }
    Name name = {0};
    return name_ahead(l, &name) &&
      (page || l->lookahead != '(') &&
      emit(l, v, UNEXPECTED_SPACE);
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
    v[BEFORE_BRANCH_VALUE] &&
    !space(c) &&
    c != ':' &&
    c != ']' &&
    c != '}' &&
    (c == ')' || c == ';' || !v[LEX_MEDIA_OPEN]) &&
    !(bounded && c == '/')
  ) {
    if (v[LEX_LOGIC_AND] && (ident_start(c) || c == '\\')) {
      l->mark_end(l);
      Name name = {0};
      enum Token token = BEFORE_BRANCH_VALUE;
      if (!name_ahead(l, &name) || l->lookahead == '(')
        return emit(l, v, token);
      if (!name.incomplete_escape)
        token = keyword(v, &name, names, ARRAY_LENGTH(names), token);
      if (token == BEFORE_BRANCH_VALUE && l->eof(l)) {
        enum Token prefix = unfinished_name(v, typed, &name);
        if (prefix != ERROR_SENTINEL) token = prefix;
      }
      return finish_lookahead(l, emit(l, v, token));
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
    bool comments = skip_comments(l);
    if (l->eof(l)) return emit(l, v, PARTIAL_TYPE_OPEN);
    if (!comments || !name_start(l, &type) || !name_tail(l, &type))
      return false;
    if (l->eof(l) && syntax_type_prefix(&type))
      return emit(l, v, PARTIAL_TYPE_OPEN);
    enum Token open = syntax_type(&type);
    comments = skip_comments(l);
    if (l->eof(l)) open = open == ERROR_SENTINEL ? open : PARTIAL_TYPE_OPEN;
    else if (!comments || l->lookahead != '>') return false;
    return emit(l, v, open);
  }
  if (v[SYNTAX_GAP] && c == '|') return emit(l, v, SYNTAX_GAP);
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
  if (v[TEST_BANG] && c == '!') {
    advance(l);
    l->mark_end(l);
    enum Token token = priority_suffix(l, true);
    if (token == IMPORTANT_BANG) return emit(l, v, TEST_BANG);
    if (token == PARTIAL_BANG && v[PARTIAL_BANG])
      return emit(l, v, PARTIAL_BANG);
    return emit(l, v, VALUE_BANG);
  }
  if (v[BEFORE_VALUE_END]) {
    if (declaration_end(c)) return emit(l, v, BEFORE_VALUE_END);
    if (c == '!') {
      l->mark_end(l);
      advance(l);
      return priority_suffix(l, false) != ERROR_SENTINEL &&
        emit(l, v, BEFORE_VALUE_END);
    }
  }
  if (v[AT_PARENTHESIS] && c == ')') return emit(l, v, AT_PARENTHESIS);
  if ((v[DESCENDANT_COMBINATOR] || v[SPACE_BEFORE_BRACE]) && space(c)) {
    skip_spaces(l);
    l->mark_end(l);
    if (!skip_layout(l))
      return v[SPACE_BEFORE_COMBINATOR] &&
        reference_slash(l) != ERROR_SENTINEL &&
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
      if (l->eof(l) && v[FINAL_SLASH]) {
        l->mark_end(l);
        return emit(l, v, FINAL_SLASH);
      }
      if (l->lookahead != '*') {
        if (v[BEFORE_BRANCH_VALUE]) return emit(l, v, BEFORE_BRANCH_VALUE);
        if (v[OPERAND_SPACE]) return emit(l, v, NO_RIGHT_SPACE);
        if (v[BEFORE_MATH_OPERATOR]) return emit(l, v, BEFORE_MATH_OPERATOR);
        l->mark_end(l);
        if (v[REFERENCE_SLASH]) {
          return emit(l, v, reference_slash(l));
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
  if (
    v[MISSING_MATCHER] &&
    !space(c) &&
    c != ']' &&
    c != ')' &&
    c != '}' &&
    !matcher_start(c)
  ) {
    l->mark_end(l);
    if (c == '\\') {
      advance(l);
      bool invalid = newline(l->lookahead);
      if (invalid) l->mark_end(l);
      enum Token token = invalid ? INVALID_ESCAPE_TOKEN : MISSING_MATCHER;
      return finish_lookahead(l, emit(l, v, token));
    }
    return before_component(l, v, MISSING_MATCHER);
  }
  if (v[MISSING_COLON] && !space(c) && c != ':' && c != '{')
    return before_component(l, v, MISSING_COLON);
  if (v[BEFORE_RIGHT_BRACE] && c == '}') return emit(l, v, BEFORE_RIGHT_BRACE);
#ifndef CSS_INLINE
  if (v[AT_RIGHT_BRACE] && !v[VALUE_RIGHT_BRACE] && c == '}')
    return emit(l, v, AT_RIGHT_BRACE);
#endif
  if (v[IMPORTANT_BANG] && c == '!') {
    advance(l);
    l->mark_end(l);
    return emit(l, v, priority_suffix(l, false));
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
  bool matched = token_start(l, v, c, name_boundary, bounded, typed);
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
    if (descriptor) state = descriptor_rule(descriptor, &name);
    else
#endif
      state = property_rule(&name);
    if (!state) return false;
    scanner->frames[0] = state;
    if (begin != BEGIN_VALUE) scanner->frames[0] |= DESCRIPTOR_FRAME;
    scanner->depth = 1;
    scanner->items = 0;
    return emit(l, v, begin);
  }
  if (v[TERM_OK] || v[TERM_END] || v[TERM_BLOCK_END]) {
    bool nested =
      v[SUM_SPACE] ? l->lookahead != ',' && l->lookahead != ')' : v[DELIMITER];
    if (!nested || l->eof(l))
      return scanner &&
        scanner->depth &&
        finish_character(l, value_step(l, v, scanner));
  }
  if (
    scanner &&
    scanner->after_pseudo_url_boundary &&
    v[AFTER_PSEUDO_URL_BOUNDARY] &&
    l->lookahead != '/'
  ) {
    scanner->after_pseudo_url_boundary = false;
    return emit(l, v, AFTER_PSEUDO_URL_BOUNDARY);
  }
#ifdef CSS_INLINE
  bool ranges = false;
#else
  bool ranges = v[RANGE_START];
#endif
  if (v[BOUNDED_START] || ranges) {
    l->mark_end(l);
    ValueLexer probe = value_lexer(l, UINT64_MAX);
    ValueBounds next = {0};
    enum Token start = ordinary_value_end(
      &probe.lexer,
      &probe.count,
      &next,
      ranges ? RANGE_LIST : ALLOW_BLOCK
    );
    if (start == BOUNDED_START) {
      if (!bounds) return false;
      *bounds = next;
#ifndef CSS_INLINE
      if (ranges) start = RANGE_START;
#endif
    }
    return emit(l, v, start);
  }
  if (!bounds || !bounds->remaining)
    return scan(l, v, false, scanner && scanner->depth ? scanner : NULL);
  ValueLexer value = value_lexer(l, bounds->remaining - 1);
  bool closed[ERROR_SENTINEL + 1] = {false};
  if (bounds->end != END_AT_EOF) {
    enum Token limit = bounds->end == END_IN_SOURCE ? END : NAME_PREFIX;
    memcpy(closed, v, limit * sizeof(*v));
    v = closed;
  }
  if (v[BOUNDED_END] || v[VALUE_TAIL]) {
    enum Token token = value_boundary(&value, bounds, v);
    if (token == BOUNDED_END) *bounds = (ValueBounds){0};
    if (token != ERROR_SENTINEL) return emit(l, v, token);
  }
  if (value_eof(&value.lexer) && (v[SEGMENT_END] || v[LINE_SEGMENT_END])) {
    enum Token closed = v[LINE_SEGMENT_END] ? LINE_SEGMENT_END : SEGMENT_END;
    if (bounds->end == END_IN_SOURCE) return emit(l, v, closed);
    l->mark_end(l);
    if (
      v[LINE_SEGMENT_END] &&
      (v[SINGLE_CLOSE] || v[DOUBLE_CLOSE]) &&
      !skip_string(l, v[SINGLE_CLOSE] ? '\'' : '"')
    )
      return emit(l, v, closed);
    return emit(l, v, end_token(v));
  }
  if (value_eof(&value.lexer) && bounds->end == END_IN_SOURCE) {
    value.lexer.lookahead = v[AT_BRACKET] ? ']' : ')';
    value.lexer.eof = closed_value_eof;
  }
  if (!scan(&value.lexer, v, true, NULL)) return false;
  bounds->remaining -= value.has_mark ? value.marked : value.count;
  l->result_symbol = value.lexer.result_symbol;
  return true;
}

static inline bool scanner_scan(void *payload, TSLexer *l, const bool *v) {
  if (!scan_token(payload, l, v)) return finish_character(l, false);
  Scanner *scanner = payload;
  if (scanner && !v[COMMENT_CONTENT])
    scanner->after_pseudo_url_boundary =
      l->result_symbol == PSEUDO_URL_NAME_BOUNDARY;
  return true;
}

#endif
