#ifndef TREE_SITTER_CSS_SCANNER_H
#define TREE_SITTER_CSS_SCANNER_H

#ifndef CSS_INLINE
#include "../src/tokens.h"
#include "../src/tree_sitter/alloc.h"
#include "../src/tree_sitter/parser.h"
#else
#include "../inline_css/src/tokens.h"
#include "../inline_css/src/tree_sitter/alloc.h"
#include "../inline_css/src/tree_sitter/parser.h"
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
  char keyword[20];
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

static inline void digits(TSLexer *l) {
  while (digit(l->lookahead)) advance(l);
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
#ifndef CSS_INLINE
  } else if (v[NTH_DASH] && l->lookahead == '-') {
    part = NTH_DASH;
    last = LAST_NTH_DASH;
    advance(l);
  } else if (v[NTH_DIGITS] && digit(l->lookahead)) {
    part = NTH_DIGITS;
    last = LAST_NTH_DIGITS;
    digits(l);
#endif
  } else {
    if (!name_code_point(input(l))) return emit(l, v, NAME_END);
    do advance(l);
#ifndef CSS_INLINE
    while (!v[NTH_DASH] && name_code_point(input(l)));
#else
    while (name_code_point(input(l)));
#endif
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

#ifndef CSS_INLINE
typedef struct {
  const char *name;
  enum Token token;
} Keyword;

static const Keyword names[] = {
  {"i", LEX_MODIFIER},
  {"s", LEX_MODIFIER},
  {"of", LEX_OF},
  {"to", LEX_SCOPE_TO},
  {"odd", LEX_ODD_EVEN},
  {"even", LEX_ODD_EVEN},
  {"n", LEX_N},
  {"-n", LEX_NEGATIVE_N},
  {"n-", LEX_N_DASH},
  {"-n-", LEX_NEGATIVE_N_DASH}
};
static const char *const legacy_pseudos[] =
  {"before", "after", "first-line", "first-letter"};
static const Keyword at_keywords[] = {
  {"container", LEX_CONDITIONAL_KEYWORD},
  {"else", LEX_CONDITIONAL_KEYWORD},
  {"function", LEX_FUNCTION_KEYWORD},
  {"layer", LEX_LAYER_KEYWORD},
  {"media", LEX_CONDITIONAL_KEYWORD},
  {"scope", LEX_SCOPE_KEYWORD},
  {"starting-style", LEX_STARTING_STYLE_KEYWORD},
  {"supports", LEX_CONDITIONAL_KEYWORD},
  {"when", LEX_CONDITIONAL_KEYWORD}
};
static const Keyword functions[] = {
  {"is", LEX_FORGIVING_OPEN},
  {"where", LEX_FORGIVING_OPEN},
  {"not", LEX_NOT_OPEN},
  {"has", LEX_HAS_OPEN},
  {"host", LEX_HOST_OPEN},
  {"host-context", LEX_HOST_OPEN},
  {"slotted", LEX_SLOTTED_OPEN},
  {"part", LEX_PART_OPEN},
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
#endif

static inline enum Token final_delimiter(const bool *v, enum Token partial) {
  return v[partial] ? partial : DELIMITER;
}

static inline bool prefixed_name(TSLexer *l, const bool *v, int32_t prefix) {
  Name name = {.prefixed = true};
  advance(l);
  l->mark_end(l);
  take_leading_dash(l, &name);
#ifndef CSS_INLINE
  if (l->eof(l)) {
    enum Token partial = prefix == '@' ? AT_PREFIX
      : name.length                    ? HASH_DASH_PREFIX
                                       : final_delimiter(v, HASH_PREFIX);
    if (v[partial]) return emit(l, v, partial);
  }
#endif
  bool starts_ident = name_start(l, &name);
  if (!starts_ident && prefix == '@') return false;
  name_tail(l, &name);
  if (!name.length) return false;
#ifndef CSS_INLINE
  if (prefix == '@') {
    if (name.incomplete_escape) return emit(l, v, LEX_AT_KEYWORD_EOF);
    return emit(
      l,
      v,
      keyword(v, &name, at_keywords, ARRAY_LENGTH(at_keywords), LEX_AT_KEYWORD)
    );
  }
  if (name.incomplete_escape)
    return emit(
      l,
      v,
      starts_ident && v[LEX_ID_HASH_EOF] ? LEX_ID_HASH_EOF : LEX_HASH_EOF
    );
  return emit(l, v, starts_ident && v[LEX_ID_HASH] ? LEX_ID_HASH : LEX_HASH);
#else
  if (prefix == '@')
    return emit(
      l,
      v,
      name.incomplete_escape ? LEX_AT_KEYWORD_EOF : LEX_AT_KEYWORD
    );
  return emit(l, v, name.incomplete_escape ? LEX_HASH_EOF : LEX_HASH);
#endif
}

#ifndef CSS_INLINE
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
#endif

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
#ifndef CSS_INLINE
  if (v[TYPE_NAME_BOUNDARY]) return TYPE_NAME_BOUNDARY;
  return v[TYPE_NAME_GAP_BOUNDARY] ? TYPE_NAME_GAP_BOUNDARY : NAME_BOUNDARY;
#else
  (void)v;
  return ERROR_SENTINEL;
#endif
}

static inline bool custom_name(const Name *name) {
  return strncmp(name->keyword, "--", 2) == 0;
}

static inline bool custom_name_follows(TSLexer *l, Name *name) {
  return (l->lookahead == '-' || l->lookahead == '\\') &&
    name_tail(l, name) &&
    custom_name(name);
}

static inline bool var_reference_follows(TSLexer *l) {
  Name name = {0};
  return skip_layout(l) &&
    custom_name_follows(l, &name) &&
    name.length > 2 &&
    skip_layout(l) &&
    (l->eof(l) || l->lookahead == ',' || l->lookahead == ')');
}

static inline enum Token
function_start(TSLexer *l, const bool *v, const Name *name) {
  advance(l);
  if (v[LEX_VAR_REFERENCE_OPEN] && strcmp(name->keyword, "var") == 0)
    return var_reference_follows(l) ? LEX_VAR_REFERENCE_OPEN
                                    : LEX_ORDINARY_OPEN;
  if (strcmp(name->keyword, "url") != 0) {
#ifndef CSS_INLINE
    return keyword(
      v,
      name,
      functions,
      ARRAY_LENGTH(functions),
      LEX_ORDINARY_OPEN
    );
#else
    return LEX_ORDINARY_OPEN;
#endif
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

#ifndef CSS_INLINE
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
#endif

static inline bool ordinary_value_follows(TSLexer *l, bool block);

static inline enum Token
identifier_token(TSLexer *l, const bool *v, const Name *name, bool complete) {
#ifndef CSS_INLINE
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
#endif
  if (name->incomplete_escape) return LEX_IDENTIFIER_EOF;
#ifndef CSS_INLINE
  if (v[LEX_NTH_NAME] && strcmp(name->keyword, "of") == 0) return LEX_OF;
#endif
  bool custom = v[LEX_CUSTOM_NAME] && custom_name(name);
  bool range =
    v[LEX_UNICODE_RANGE_NAME] && strcmp(name->keyword, "unicode-range") == 0;
  if (complete && (custom || range) && skip_gap(l) && l->lookahead == ':') {
    if (custom) return LEX_CUSTOM_NAME;
    advance(l);
    if (ordinary_value_follows(l, true)) return LEX_UNICODE_RANGE_NAME;
  }
#ifndef CSS_INLINE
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
#else
  enum Token token = LEX_IDENTIFIER;
#endif
  if (
    token == LEX_IDENTIFIER &&
    v[PLAIN_IDENTIFIER] &&
    complete &&
    !name->needs_spelling &&
    !custom &&
    !range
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
#ifndef CSS_INLINE
    if (v[PSEUDO_URL_NAME_BOUNDARY] && l->eof(l))
      return PSEUDO_URL_NAME_BOUNDARY;
#endif
    skip_slashes(l);
  }
  return name_boundary && !v[token] ? name_boundary_token(v) : token;
}

static inline bool
ident_like(TSLexer *l, const bool *v, Name *name, bool name_boundary) {
  bool raw_dash_pair = name->length == 1 && l->lookahead == '-';
  bool range_prefix = !name->length &&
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
  if (!complete || l->lookahead != '(')
    return emit(l, v, identifier_token(l, v, name, complete));
  return emit(l, v, function_or_boundary(l, v, name, name_boundary));
}

static inline enum Token
number_token(const bool *v, bool integer, bool has_sign) {
#ifndef CSS_INLINE
  enum Token token = has_sign ? LEX_SIGNED_INTEGER : LEX_SIGNLESS_INTEGER;
  return integer && v[token] ? token : LEX_NUMBER;
#else
  (void)v;
  (void)integer;
  (void)has_sign;
  return LEX_NUMBER;
#endif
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
  if (unit.length)
    return emit(
      l,
      v,
      unit.incomplete_escape ? LEX_DIMENSION_EOF : LEX_DIMENSION
    );
  if (l->lookahead == '%') return emit(l, v, PERCENTAGE_NUMBER);
  take_leading_dash(l, &unit);
#ifndef CSS_INLINE
  if (unit.length && l->eof(l) && v[LEX_DASHED_NUMBER])
    return emit(l, v, LEX_DASHED_NUMBER);
#endif
  if (!name_start(l, &unit))
    return emit(l, v, number_token(v, integer, has_sign));
  name_tail(l, &unit);
#ifndef CSS_INLINE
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
#endif
  return emit(l, v, unit.incomplete_escape ? LEX_DIMENSION_EOF : LEX_DIMENSION);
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

#ifndef CSS_INLINE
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
#endif

static inline enum Token end_token(const bool *v) {
  return v[LAYOUT_END] ? LAYOUT_END : END;
}

static inline bool
before_component(TSLexer *l, const bool *v, enum Token token) {
  l->mark_end(l);
  if (l->lookahead == '/') {
    advance(l);
    if (l->lookahead == '*')
#ifndef CSS_INLINE
      return token == NAME_BOUNDARY &&
        v[SELECTOR_NAME_COMMENTS] &&
        name_boundary_after_comments(l, v);
#else
      return false;
#endif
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

#ifndef CSS_INLINE
static inline bool matcher_start(int32_t c) {
  return c == '=' || c == '~' || c == '|' || c == '^' || c == '$' || c == '*';
}
#endif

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

#ifndef CSS_INLINE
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
#endif

static inline bool
token_start(TSLexer *l, const bool *v, int32_t c, bool name_boundary) {
  if (c == '/') {
    advance(l);
#ifndef CSS_INLINE
    if (v[BEFORE_COMMENT] && l->lookahead == '*')
      return emit(l, v, BEFORE_COMMENT);
    if (v[REFERENCE_SLASH] && !l->eof(l)) {
      l->mark_end(l);
      return reference_follows(l) && emit(l, v, REFERENCE_SLASH);
    }
#endif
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
#ifndef CSS_INLINE
    if (l->eof(l) && c != '.') {
      enum Token partial =
        final_delimiter(v, c == '-' ? FINAL_DASH : FINAL_PLUS);
      if (v[partial]) {
        l->mark_end(l);
        return emit(l, v, partial);
      }
    }
#endif
    if (name_boundary && (digit(l->lookahead) || l->lookahead == '.'))
      return emit(l, v, name_boundary_token(v));
    if (digit(l->lookahead)) return numeric(l, v, c == '.', c != '.');
    if (c != '.' && l->lookahead == '.') {
      advance(l);
      return digit(l->lookahead) && numeric(l, v, true, true);
    }
#ifndef CSS_INLINE
    if (c == '+' && v[NTH_PLUS]) return nth_plus(l, v);
#endif
    if (c != '-') return false;
    append(&name, '-');
  }
  return ident_like(l, v, &name, name_boundary);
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
  IMPORTANT_NAME = -6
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

  if (prefixed || strcmp(name.keyword, "url") != 0) return VALUE_ATOM;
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
} ValueBounds;

enum { BOUNDS_SIZE = offsetof(ValueBounds, at_eof) + sizeof(bool) };

typedef struct {
  ValueBounds bounds;
#ifndef CSS_INLINE
  bool after_pseudo_url_boundary;
#endif
} Scanner;

static inline enum Token ordinary_value_end(
  TSLexer *l,
  const uint64_t *count,
  ValueBounds *bounds,
  bool block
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
      if (curly && (items > 1 || !block)) break;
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
  if (curly && (items != 1 || !block)) return ERROR_SENTINEL;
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

static inline bool ordinary_value_follows(TSLexer *l, bool block) {
  const uint64_t count = 0;
  ValueBounds bounds;
  return ordinary_value_end(l, &count, &bounds, block) != ERROR_SENTINEL;
}

static inline unsigned serialize(void *payload, char *buffer) {
  const Scanner *scanner = payload;
  if (!scanner) return 0;
#ifndef CSS_INLINE
  if (scanner->after_pseudo_url_boundary) {
    buffer[0] = 1;
    return 1;
  }
#endif
  if (!scanner->bounds.remaining) return 0;
  memcpy(buffer, &scanner->bounds, BOUNDS_SIZE);
  return BOUNDS_SIZE;
}
static inline void
deserialize(void *payload, const char *buffer, unsigned length) {
  Scanner *scanner = payload;
  if (!scanner) return;
#ifndef CSS_INLINE
  scanner->after_pseudo_url_boundary = length == 1;
#endif
  if (length == BOUNDS_SIZE) memcpy(&scanner->bounds, buffer, length);
  else scanner->bounds = (ValueBounds){0};
}

static inline enum Token undecodable_token(TSLexer *l, const bool *v) {
#ifndef CSS_INLINE
  if ((!v[UNDECODABLE_OPERAND] && !v[UNDECODABLE_PROPERTY]) || !skip_layout(l))
    return DECODE_ERROR;
#else
  if (!v[UNDECODABLE_PROPERTY] || !skip_layout(l)) return DECODE_ERROR;
#endif
  int32_t c = l->lookahead;
  if (c == ':' && v[UNDECODABLE_PROPERTY]) {
    advance(l);
    return ordinary_value_follows(l, true) ? UNDECODABLE_PROPERTY
                                           : DECODE_ERROR;
  }
#ifndef CSS_INLINE
  bool selector = c == '{' || c == ',';
  if (c == '-' || c == '\\') {
    Name name = {0};
    selector = !v[UNDECODABLE_PROPERTY] &&
      custom_name_follows(l, &name) &&
      skip_gap(l) &&
      l->lookahead == ':';
  } else if (v[UNDECODABLE_OPERAND] && combinator_follows(l)) {
    return UNDECODABLE_OPERAND;
  }
  return selector && v[UNDECODABLE_SELECTOR] ? UNDECODABLE_SELECTOR
                                             : DECODE_ERROR;
#else
  return DECODE_ERROR;
#endif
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
      ordinary_value_follows(l, true) ? MISSING_PROPERTY_NAME : NON_DECLARATION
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
    ordinary_value_follows(l, colon) ? ITEM_START : NON_DECLARATION
  );
}
#endif

static inline bool scan(TSLexer *l, const bool *v, bool bounded) {
  if (v[LAST_NAME_TEXT]) return finish_lookahead(l, name_piece(l, v));
  if (l->eof(l)) return emit(l, v, end_token(v));
  int32_t c = input(l);
  if (v[HEX_ESCAPE_DIGITS] && hex_digit(c) >= 0) {
    take_hex_digits(l, NULL);
    return emit(l, v, HEX_ESCAPE_DIGITS);
  }
  if (v[ESCAPE_WHITESPACE]) {
    take_space(l);
    return emit(l, v, ESCAPE_WHITESPACE);
  }
#ifndef CSS_INLINE
  if (v[MATCHER_EQUALS_BOUNDARY]) {
    l->mark_end(l);
    bool gap = skip_gap(l);
    if (l->eof(l)) return emit(l, v, LAYOUT_END);
    if (gap && l->lookahead == '=') return emit(l, v, MATCHER_GAP);
    return finish_lookahead(l, emit(l, v, MATCHER_EQUALS_BOUNDARY));
  }
#endif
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
  if (v[UNEXPECTED_SPACE] && space(c)) {
    skip_spaces(l);
    return emit(l, v, UNEXPECTED_SPACE);
  }
  if (bounded) {
    if (c == ';' || c == '}') {
      advance(l);
      return emit(l, v, c == ';' ? VALUE_SEMICOLON : VALUE_RIGHT_BRACE);
    }
    if (c == '/') {
      advance(l);
      if (l->lookahead != '*') return emit(l, v, DELIMITER);
      advance(l);
      return emit(l, v, COMMENT_OPEN);
    }
    if (c == '!') {
      advance(l);
      return emit(l, v, DELIMITER);
    }
    if (c == '<') {
      for (const char *p = "<!--"; *p; p++) {
        if (l->lookahead != *p) return false;
        advance(l);
      }
      return emit(l, v, CDO);
    }
    if (space(c)) {
      skip_spaces(l);
      return emit(l, v, SPACE);
    }
  }
#ifndef CSS_INLINE
  if ((v[DESCENDANT_COMBINATOR] || v[SPACE_BEFORE_BRACE]) && space(c)) {
    skip_spaces(l);
    l->mark_end(l);
    if (!skip_layout(l))
      return v[SPACE_BEFORE_COMBINATOR] &&
        reference_follows(l) &&
        finish_lookahead(l, emit(l, v, SPACE_BEFORE_COMBINATOR));
    enum Token token = selector_space(l);
    return finish_lookahead(l, token != SPACE && emit(l, v, token));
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
  if (v[BEFORE_COMMA] && c == ',') return emit(l, v, BEFORE_COMMA);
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
  if (v[AT_PARENTHESIS] && c == ')') return emit(l, v, AT_PARENTHESIS);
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
#else
  const bool name_boundary = false;
#endif
  if (v[MISSING_COLON] && !space(c) && c != ':' && c != '{')
    return before_component(l, v, MISSING_COLON);
#ifndef CSS_INLINE
  if (v[BEFORE_SEMICOLON] && c == ';') return emit(l, v, BEFORE_SEMICOLON);
  if (v[BEFORE_RIGHT_BRACE] && c == '}') return emit(l, v, BEFORE_RIGHT_BRACE);
#endif
  if (v[IMPORTANT_BANG] && c == '!') {
    advance(l);
    l->mark_end(l);
    return emit(l, v, priority_suffix(l));
  }
  if (v[DECLARATION_COLON] && c == ':') {
    advance(l);
    l->mark_end(l);
    return ordinary_value_follows(l, false) && emit(l, v, DECLARATION_COLON);
  }
#ifndef CSS_INLINE
  if (v[ELEMENT_COLON] && c == ':')
    return finish_lookahead(l, element_colon(l, v));
#endif
  if (space(c) || c == '"' || c == '\'' || (c == '(' && !v[LEX_NUMBER]))
    return false;
  l->mark_end(l);
  bool matched = token_start(l, v, c, name_boundary);
#ifndef CSS_INLINE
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
#endif
  return finish_lookahead(l, matched);
}

static inline bool scanner_scan(void *payload, TSLexer *l, const bool *v) {
  if (v[ERROR_SENTINEL]) return false;
  Scanner *scanner = payload;
  ValueBounds *bounds = scanner ? &scanner->bounds : NULL;
#ifndef CSS_INLINE
  if (
    scanner &&
    scanner->after_pseudo_url_boundary &&
    v[AFTER_PSEUDO_URL_BOUNDARY] &&
    l->lookahead != '/'
  ) {
    scanner->after_pseudo_url_boundary = false;
    return emit(l, v, AFTER_PSEUDO_URL_BOUNDARY);
  }
#endif
  if (v[BOUNDED_START]) {
    l->mark_end(l);
    ValueLexer probe = value_lexer(l, UINT64_MAX);
    ValueBounds next = {0};
    enum Token start =
      ordinary_value_end(&probe.lexer, &probe.count, &next, true);
    if (start == BOUNDED_START) {
      if (!bounds) return false;
      *bounds = next;
    }
    return emit(l, v, start);
  }
  if (!bounds || !bounds->remaining) {
    if (!scan(l, v, false)) return false;
#ifndef CSS_INLINE
    if (scanner && !v[COMMENT_CONTENT])
      scanner->after_pseudo_url_boundary =
        l->result_symbol == PSEUDO_URL_NAME_BOUNDARY;
#endif
    return true;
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
  if (!scan(&value.lexer, v, true)) return false;
  bounds->remaining -= value.has_mark ? value.marked : value.count;
  l->result_symbol = value.lexer.result_symbol;
  return true;
}

#endif
