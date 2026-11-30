#include "tokens.h"
#include "tree_sitter/parser.h"

#include <string.h>

static void advance(TSLexer *l) {
  l->advance(l, false);
}

static bool finish_lookahead(TSLexer *l, bool matched) {
  if (l->lookahead >= 0x80) advance(l);
  return matched;
}

static bool emit(TSLexer *l, const bool *valid, enum Token token) {
  l->result_symbol = token;
  return valid[token];
}

static bool between(int32_t c, int32_t low, int32_t high) {
  return c >= low && c <= high;
}

static bool digit(int32_t c) {
  return between(c, '0', '9');
}

static bool newline(int32_t c) {
  return c == '\r' || c == '\n' || c == '\f';
}

static bool space(int32_t c) {
  return c == ' ' || c == '\t' || newline(c);
}

static void take_space(TSLexer *l) {
  int32_t c = l->lookahead;
  advance(l);
  if (c == '\r' && l->lookahead == '\n') advance(l);
}

static bool ident_start(int32_t c) {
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

static int32_t input(TSLexer *l) {
  if (l->eof(l)) return -2;
  int32_t c = l->lookahead;
  return c == 0 || between(c, 0xd800, 0xdfff) ? 0xfffd : c;
}

static int hex_digit(int32_t c) {
  if (digit(c)) return c - '0';
  if (between(c, 'A', 'F')) return c - 'A' + 10;
  if (between(c, 'a', 'f')) return c - 'a' + 10;
  return -1;
}

static int32_t escaped(TSLexer *l) {
  int32_t c = input(l);
  if (c < 0) return 0xfffd;
  int value = hex_digit(c);
  advance(l);
  if (value < 0) return c;
  for (unsigned count = 1; count < 6; count++) {
    int next = hex_digit(l->lookahead);
    if (next < 0) break;
    value = value * 16 + next;
    advance(l);
  }
  if (space(l->lookahead)) take_space(l);
  return value == 0 || between(value, 0xd800, 0xdfff) || value > 0x10ffff
    ? 0xfffd
    : value;
}

typedef struct {
  char keyword[20];
  unsigned length;
  bool nondigit_tail;
  bool incomplete_escape;
  bool has_escape;
} Name;

static void append(Name *name, int32_t c) {
  if (name->length == sizeof(name->keyword) - 1) {
    if (!digit(c)) name->nondigit_tail = true;
    return;
  }
  if (between(c, 'A', 'Z')) c += 'a' - 'A';
  name->keyword[name->length++] = between(c, 1, 127) ? (char)c : '?';
}

static bool take_name_character(TSLexer *l, Name *name, int32_t c) {
  advance(l);
  if (c == '\\') {
    name->has_escape = true;
    if (newline(l->lookahead) || input(l) == -1) return false;
    name->incomplete_escape = l->eof(l);
    c = escaped(l);
  }
  append(name, c);
  return true;
}

static bool name_start(TSLexer *l, Name *name) {
  int32_t c = input(l);
  return (ident_start(c) || (name->length && c == '-') || c == '\\') &&
    take_name_character(l, name, c);
}

static void take_leading_dash(TSLexer *l, Name *name) {
  if (l->lookahead == '-') {
    advance(l);
    append(name, '-');
  }
}

static bool name_code_point(int32_t c) {
  return ident_start(c) || digit(c) || c == '-';
}

static bool name_tail(TSLexer *l, Name *name) {
  for (;;) {
    int32_t c = input(l);
    if (!name_code_point(c) && c != '\\') return true;
    if (!take_name_character(l, name, c)) return false;
  }
}

static bool name_piece(TSLexer *l, const bool *v) {
  bool escape = l->lookahead == '\\';
  if (escape) {
    advance(l);
    if (newline(l->lookahead) || input(l) == -1) return false;
    escaped(l);
  } else {
    if (!name_code_point(input(l))) return false;
    do advance(l);
    while (name_code_point(input(l)));
  }
  l->mark_end(l);
  bool more = name_code_point(input(l));
  if (l->lookahead == '\\') {
    advance(l);
    more = !newline(l->lookahead) && input(l) != -1;
  }
  if (escape) return emit(l, v, more ? NAME_ESCAPE : LAST_NAME_ESCAPE);
  return emit(l, v, more ? NAME_TEXT : LAST_NAME_TEXT);
}

typedef struct {
  const char *name;
  enum Token token;
} Keyword;

static const Keyword names[] = {
  {"i", LEX_MODIFIER},
  {"s", LEX_MODIFIER},
  {"of", LEX_OF},
  {"odd", LEX_ODD_EVEN},
  {"even", LEX_ODD_EVEN},
  {"n", LEX_N},
  {"-n", LEX_NEGATIVE_N},
  {"n-", LEX_N_DASH},
  {"-n-", LEX_NEGATIVE_N_DASH}
};
static const char *const legacy_pseudos[] =
  {"before", "after", "first-line", "first-letter"};
static const Keyword groups[] = {
  {"container", LEX_GROUP_KEYWORD},
  {"layer", LEX_GROUP_KEYWORD},
  {"media", LEX_GROUP_KEYWORD},
  {"scope", LEX_GROUP_KEYWORD},
  {"supports", LEX_GROUP_KEYWORD}
};
static const Keyword functions[] = {
  {"is", LEX_FORGIVING_OPEN},
  {"where", LEX_FORGIVING_OPEN},
  {"not", LEX_NOT_OPEN},
  {"has", LEX_HAS_OPEN},
  {"lang", LEX_LANG_OPEN},
  {"dir", LEX_DIR_OPEN},
  {"nth-child", LEX_NTH_CHILD_OPEN},
  {"nth-last-child", LEX_NTH_CHILD_OPEN},
  {"nth-of-type", LEX_NTH_OPEN},
  {"nth-last-of-type", LEX_NTH_OPEN},
  {"nth-col", LEX_NTH_OPEN},
  {"nth-last-col", LEX_NTH_OPEN}
};

static enum Token keyword(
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

static bool prefixed_name(TSLexer *l, const bool *v, int32_t prefix) {
  Name name = {0};
  advance(l);
  l->mark_end(l);
  take_leading_dash(l, &name);
  bool starts_ident = name_start(l, &name);
  if (!starts_ident && prefix == '@') return false;
  name_tail(l, &name);
  if (!name.length) return false;
  if (prefix == '@') {
    if (name.incomplete_escape) return emit(l, v, LEX_AT_KEYWORD_EOF);
    return emit(
      l,
      v,
      keyword(
        v,
        &name,
        groups,
        sizeof(groups) / sizeof(*groups),
        LEX_AT_KEYWORD
      )
    );
  }
  if (name.incomplete_escape)
    return emit(
      l,
      v,
      starts_ident && v[LEX_ID_HASH_EOF] ? LEX_ID_HASH_EOF : LEX_HASH_EOF
    );
  return emit(l, v, starts_ident && v[LEX_ID_HASH] ? LEX_ID_HASH : LEX_HASH);
}

static bool n_digits(const Name *name, unsigned start) {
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

static bool skip_layout(TSLexer *l);

static bool scan_unicode_range(TSLexer *l, const bool *v) {
  unsigned count = 0;
  while (count < 6 && hex_digit(l->lookahead) >= 0) {
    advance(l);
    count++;
  }
  if (count < 6 && l->lookahead == '?') {
    do {
      advance(l);
      count++;
    } while (count < 6 && l->lookahead == '?');
    l->mark_end(l);
    return emit(l, v, UNICODE_RANGE);
  }
  if (!count) return emit(l, v, LEX_IDENTIFIER);
  l->mark_end(l);
  if (l->lookahead == '-') {
    advance(l);
    for (unsigned i = 0; i < 6 && hex_digit(l->lookahead) >= 0; i++) {
      advance(l);
      l->mark_end(l);
    }
  }
  return emit(l, v, UNICODE_RANGE);
}

static bool nested_body_possible(TSLexer *l) {
  int32_t quote = 0;
  int32_t closing = 0;
  size_t depth = 0;
  while (!l->eof(l)) {
    int32_t c = input(l);
    if (!quote && c == '/') {
      if (depth) return true;
      skip_layout(l);
      continue;
    }
    advance(l);
    if (c == '\\') {
      if (newline(l->lookahead)) take_space(l);
      else escaped(l);
    } else if (quote) {
      if (c == quote || newline(c)) quote = 0;
    } else if (c == '"' || c == '\'') {
      if (depth) return true;
      quote = c;
    } else if (c == '(' || c == '[') {
      int32_t end = c == '(' ? ')' : ']';
      if (depth && end != closing) return true;
      closing = end;
      depth++;
    } else if (depth && c == closing) {
      depth--;
    } else if (c == '{' || c == ';' || c == '}') {
      return c == '{' || depth;
    }
  }
  return false;
}

static enum Token name_boundary_token(const bool *v) {
  return v[TYPE_NAME_BOUNDARY] ? TYPE_NAME_BOUNDARY : NAME_BOUNDARY;
}

static bool var_reference_follows(TSLexer *l) {
  Name name = {0};
  if (!skip_layout(l) || (l->lookahead != '-' && l->lookahead != '\\'))
    return false;
  return name_tail(l, &name) &&
    !name.incomplete_escape &&
    name.length > 2 &&
    strncmp(name.keyword, "--", 2) == 0 &&
    skip_layout(l) &&
    (l->eof(l) || l->lookahead == ',' || l->lookahead == ')');
}

static enum Token function_start(TSLexer *l, const bool *v, const Name *name) {
  advance(l);
  if (v[LEX_VAR_REFERENCE_OPEN] && strcmp(name->keyword, "var") == 0)
    return var_reference_follows(l) ? LEX_VAR_REFERENCE_OPEN
                                    : LEX_ORDINARY_OPEN;
  if (strcmp(name->keyword, "url") != 0)
    return keyword(
      v,
      name,
      functions,
      sizeof(functions) / sizeof(*functions),
      LEX_ORDINARY_OPEN
    );
  while (space(l->lookahead)) take_space(l);
  return l->lookahead == '"' || l->lookahead == '\'' ? LEX_QUOTED_URL_OPEN
                                                     : LEX_URL_START;
}

static enum Token
identifier_token(TSLexer *l, const bool *v, const Name *name, bool complete) {
  if (name->incomplete_escape) return LEX_IDENT_EOF;
  if (v[LEX_NTH_NAME] && strcmp(name->keyword, "of") == 0) return LEX_OF;
  bool custom = v[LEX_CUSTOM_NAME] && strncmp(name->keyword, "--", 2) == 0;
  bool range =
    v[LEX_UNICODE_RANGE_NAME] && strcmp(name->keyword, "unicode-range") == 0;
  if (complete && (custom || range) && skip_layout(l) && l->lookahead == ':')
    return custom ? LEX_CUSTOM_NAME : LEX_UNICODE_RANGE_NAME;
  if (v[LEX_N_DIGITS] && n_digits(name, 0)) return LEX_N_DIGITS;
  if (v[LEX_NEGATIVE_N_DIGITS] && name->keyword[0] == '-' && n_digits(name, 1))
    return LEX_NEGATIVE_N_DIGITS;
  if (v[LEX_PSEUDO_NAME] || v[LEX_LEGACY_PSEUDO]) {
    for (
      size_t i = 0; i < sizeof(legacy_pseudos) / sizeof(*legacy_pseudos); i++
    )
      if (strcmp(name->keyword, legacy_pseudos[i]) == 0)
        return LEX_LEGACY_PSEUDO;
    if (v[LEX_PSEUDO_NAME]) return LEX_PSEUDO_NAME;
  }
  enum Token token = keyword(
    v,
    name,
    names,
    sizeof(names) / sizeof(*names),
    v[LEX_NTH_NAME] ? LEX_NTH_NAME : LEX_IDENTIFIER
  );
  if (
    token == LEX_IDENTIFIER &&
    v[PLAIN_IDENTIFIER] &&
    complete &&
    !name->has_escape &&
    !custom &&
    !range
  ) {
    l->mark_end(l);
    return PLAIN_IDENTIFIER;
  }
  return token;
}

static bool
ident_like(TSLexer *l, const bool *v, Name *name, bool name_boundary) {
  bool raw_dash_pair = name->length == 1 && l->lookahead == '-';
  bool range_prefix = !name->length &&
    v[UNICODE_RANGE] &&
    (l->lookahead == 'u' || l->lookahead == 'U');
  bool plain_escape = !name->length && l->lookahead == '\\';
  if (!name_start(l, name)) {
    if (name_boundary && (name->length || plain_escape))
      return emit(l, v, name_boundary_token(v));
    if (!plain_escape) return false;
    l->mark_end(l);
    return emit(
      l,
      v,
      newline(l->lookahead) ? INVALID_ESCAPE_TOKEN : BACKSLASH_DELIMITER
    );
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
  enum Token token = function_start(l, v, name);
  return emit(
    l,
    v,
    name_boundary && !v[token] ? name_boundary_token(v) : token
  );
}

static void digits(TSLexer *l) {
  while (digit(l->lookahead)) advance(l);
}

static bool numeric(TSLexer *l, const bool *v, bool fraction, bool has_sign) {
  bool integer = !fraction;
  enum Token integer_token =
    has_sign ? LEX_SIGNED_INTEGER : LEX_SIGNLESS_INTEGER;
  digits(l);
  if (!fraction && l->lookahead == '.') {
    advance(l);
    if (!digit(l->lookahead))
      return emit(
        l,
        v,
        integer && v[integer_token] ? integer_token : LEX_NUMBER
      );
    integer = false;
    digits(l);
  }
  if (l->lookahead == 'e' || l->lookahead == 'E') {
    advance(l);
    int32_t sign = l->lookahead;
    if (sign == '+' || sign == '-') {
      advance(l);
    }
    if (!digit(l->lookahead)) {
      Name unit = {0};
      if (sign != '+') name_tail(l, &unit);
      return emit(
        l,
        v,
        unit.incomplete_escape ? LEX_DIMENSION_EOF : LEX_DIMENSION
      );
    }
    integer = false;
    digits(l);
  }
  if (l->lookahead == '%') return emit(l, v, PERCENTAGE_NUMBER);
  Name unit = {0};
  take_leading_dash(l, &unit);
  if (!name_start(l, &unit))
    return emit(l, v, integer && v[integer_token] ? integer_token : LEX_NUMBER);
  name_tail(l, &unit);
  if (integer) {
    if (v[LEX_N_DIMENSION] && strcmp(unit.keyword, "n") == 0)
      return emit(l, v, LEX_N_DIMENSION);
    if (v[LEX_N_DASH_DIMENSION] && strcmp(unit.keyword, "n-") == 0)
      return emit(l, v, LEX_N_DASH_DIMENSION);
    if (v[LEX_N_DIGITS_DIMENSION] && n_digits(&unit, 0))
      return emit(l, v, LEX_N_DIGITS_DIMENSION);
  }
  return emit(l, v, unit.incomplete_escape ? LEX_DIMENSION_EOF : LEX_DIMENSION);
}

static bool
text_token(TSLexer *l, const bool *v, enum Token token, int32_t quote) {
  bool consumed = false;
  while (input(l) >= 0) {
    int32_t c = l->lookahead;
    if (token == COMMENT_CONTENT && c == '*') {
      advance(l);
      if (l->lookahead == '/') break;
    } else {
      if (quote && (c == quote || c == '\\' || newline(c))) break;
      advance(l);
    }
    consumed = true;
    l->mark_end(l);
  }
  return consumed && emit(l, v, token);
}

static bool url_forbidden(int32_t c) {
  return c == '"' ||
    c == '\'' ||
    c == '(' ||
    between(c, 1, 8) ||
    c == 11 ||
    between(c, 14, 31) ||
    c == 127;
}

static bool url_part(TSLexer *l, const bool *v) {
  if (v[BAD_URL_REMNANTS]) {
    bool consumed = false;
    while (input(l) >= 0 && l->lookahead != ')') {
      int32_t c = l->lookahead;
      advance(l);
      if (c == '\\' && !newline(l->lookahead)) escaped(l);
      consumed = true;
    }
    return consumed && emit(l, v, BAD_URL_REMNANTS);
  }
  if (space(l->lookahead)) {
    do take_space(l);
    while (space(l->lookahead));
    return !l->eof(l) && l->lookahead != ')' && emit(l, v, BAD_URL_SPACE);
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
  return consumed && emit(l, v, URL_CONTENT);
}

static bool skip_comments(TSLexer *l) {
  while (l->lookahead == '/') {
    advance(l);
    if (l->lookahead != '*') return false;
    advance(l);
    bool star = false;
    while (!l->eof(l)) {
      int32_t c = l->lookahead;
      advance(l);
      if (star && c == '/') break;
      star = c == '*';
    }
  }
  return true;
}

static bool skip_layout(TSLexer *l) {
  do {
    while (space(l->lookahead)) take_space(l);
    if (!skip_comments(l)) return false;
  } while (space(l->lookahead));
  return true;
}

static bool identifier_ahead(TSLexer *l) {
  Name name = {0};
  take_leading_dash(l, &name);
  bool raw_dash_pair = name.length && l->lookahead == '-';
  if (!name_start(l, &name) || (raw_dash_pair && l->lookahead == '>'))
    return false;
  return !name_tail(l, &name) || l->lookahead != '(';
}

static bool descendant_follows(TSLexer *l) {
  do take_space(l);
  while (space(l->lookahead));
  l->mark_end(l);
  if (!skip_layout(l)) return false;
  int32_t c = input(l);
  if (c == '#') {
    advance(l);
    if (l->lookahead != '\\') return name_code_point(input(l));
    advance(l);
    return !newline(l->lookahead) && input(l) != -1;
  }
  if (c == '|') {
    advance(l);
    return !skip_comments(l) || l->lookahead != '|';
  }
  if (c == '.') {
    advance(l);
    return !digit(l->lookahead);
  }
  return c == '&' || c == '*' || c == '[' || c == ':' || identifier_ahead(l);
}

static bool before_component(TSLexer *l) {
  if (l->lookahead != '/') return true;
  l->mark_end(l);
  advance(l);
  return l->lookahead != '*';
}

static bool priority_follows(TSLexer *l) {
  if (!skip_layout(l)) return false;
  for (const char *word = "important"; *word; word++) {
    int32_t c = input(l);
    if (c < 0) return false;
    advance(l);
    if (c == '\\') c = escaped(l);
    if (between(c, 'A', 'Z')) c += 'a' - 'A';
    if (c != *word) return false;
  }
  return skip_layout(l) &&
    (l->eof(l) || l->lookahead == ';' || l->lookahead == '}');
}

static bool
token_start(TSLexer *l, const bool *v, int32_t c, bool name_boundary) {
  if (c == '@' || c == '#') return prefixed_name(l, v, c);
  if (digit(c)) return numeric(l, v, false, false);
  Name name = {0};
  if (c == '-' || c == '+' || c == '.') {
    advance(l);
    if (name_boundary && (digit(l->lookahead) || l->lookahead == '.'))
      return emit(l, v, name_boundary_token(v));
    if (digit(l->lookahead)) return numeric(l, v, c == '.', c != '.');
    if (c != '.' && l->lookahead == '.') {
      advance(l);
      return digit(l->lookahead) && numeric(l, v, true, true);
    }
    if (c != '-') return false;
    append(&name, '-');
  }
  return ident_like(l, v, &name, name_boundary);
}

void *tree_sitter_css_external_scanner_create(void) {
  return NULL;
}
void tree_sitter_css_external_scanner_destroy(void *payload) {
  (void)payload;
}
unsigned
tree_sitter_css_external_scanner_serialize(void *payload, char *buffer) {
  (void)payload;
  (void)buffer;
  return 0;
}
void tree_sitter_css_external_scanner_deserialize(
  void *payload,
  const char *buffer,
  unsigned length
) {
  (void)payload;
  (void)buffer;
  (void)length;
}

bool tree_sitter_css_external_scanner_scan(
  void *payload,
  TSLexer *l,
  const bool *v
) {
  (void)payload;
  if (v[ERROR_SENTINEL]) return false;
  if (v[AT_END] && (l->eof(l) || l->lookahead == '}'))
    return emit(l, v, AT_END);
  if (l->eof(l)) return emit(l, v, v[LAYOUT_END] ? LAYOUT_END : END);
  int32_t c = input(l);
  if (v[MATCHER_EQUALS_BOUNDARY] && c != '=') {
    l->mark_end(l);
    do {
      while (input(l) == -1) advance(l);
      if (!skip_layout(l)) break;
      if (l->lookahead == '=') return emit(l, v, MATCHER_GAP);
      if (l->eof(l)) return emit(l, v, LAYOUT_END);
    } while (input(l) == -1);
    return finish_lookahead(l, emit(l, v, MATCHER_EQUALS_BOUNDARY));
  }
  if (c == -1) {
    do advance(l);
    while (input(l) == -1);
    l->mark_end(l);
    return finish_lookahead(l, emit(l, v, DECODE_ERROR));
  }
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
  if (v[LAST_NAME_TEXT]) return finish_lookahead(l, name_piece(l, v));
  if (v[URL_START_SPACE] && space(c)) {
    take_space(l);
    if (!space(l->lookahead)) return false;
    do {
      l->mark_end(l);
      take_space(l);
    } while (space(l->lookahead));
    return emit(l, v, URL_START_SPACE);
  }
  if (v[COMMENT_CONTENT]) return text_token(l, v, COMMENT_CONTENT, 0);
  if (v[AT_NEWLINE] && newline(c)) return emit(l, v, AT_NEWLINE);
  if ((v[ESCAPE] || v[URL_ESCAPE_EOF]) && c == '\\') {
    advance(l);
    if (v[URL_ESCAPE_EOF] && l->eof(l)) return emit(l, v, URL_ESCAPE_EOF);
    if (newline(l->lookahead)) {
      if (v[BAD_URL_CHARACTER]) return emit(l, v, BAD_URL_CHARACTER);
      take_space(l);
    } else {
      escaped(l);
    }
    return emit(l, v, ESCAPE);
  }
  if (v[SINGLE_TEXT]) return text_token(l, v, SINGLE_TEXT, '\'');
  if (v[DOUBLE_TEXT]) return text_token(l, v, DOUBLE_TEXT, '"');
  if (v[URL_CONTENT] || v[BAD_URL_REMNANTS] || v[BAD_URL_CHARACTER])
    return url_part(l, v);
  if (v[DESCENDANT_COMBINATOR] && space(c))
    return descendant_follows(l) && emit(l, v, DESCENDANT_COMBINATOR);

  if (v[BEFORE_COMMA] && c == ',') return emit(l, v, BEFORE_COMMA);
  if (v[BEFORE_RULE_BODY] && c == '{') return emit(l, v, BEFORE_RULE_BODY);
  bool name_boundary = v[NAME_BOUNDARY] || v[TYPE_NAME_BOUNDARY];
  if (v[TYPE_NAME_BOUNDARY] && (space(c) || c == '/')) {
    l->mark_end(l);
    if (skip_layout(l)) {
      int32_t next = input(l);
      if (l->eof(l)) return emit(l, v, LAYOUT_END);
      if (
        next == -1 ||
        next == '*' ||
        (c == '/' && next == '|') ||
        identifier_ahead(l)
      )
        return false;
    }
    return emit(l, v, TYPE_NAME_BOUNDARY);
  }
  if (
    name_boundary &&
    !(v[TYPE_NAME_BOUNDARY] && (c == '*' || c == '|')) &&
    !ident_start(c) &&
    c != '-' &&
    c != '\\' &&
    !(c == ':' && v[LEX_PSEUDO_NAME])
  ) {
    l->mark_end(l);
    return before_component(l) &&
      finish_lookahead(l, emit(l, v, name_boundary_token(v)));
  }
  if (v[AT_PARENTHESIS] && c == ')') return emit(l, v, AT_PARENTHESIS);
  if (v[AT_BRACKET] && c == ']') return emit(l, v, AT_BRACKET);
  if (v[ATTRIBUTE_NAME_BOUNDARY]) {
    if (c == ']' || c == '=' || c == '~' || c == '$' || c == '^')
      return emit(l, v, ATTRIBUTE_NAME_BOUNDARY);
    if (c == '|' || c == '*') {
      l->mark_end(l);
      advance(l);
      return skip_layout(l) &&
        l->lookahead == '=' &&
        emit(l, v, ATTRIBUTE_NAME_BOUNDARY);
    }
  }
  if (
    v[MISSING_MATCHER] &&
    !space(c) &&
    c != ']' &&
    c != '=' &&
    c != '~' &&
    c != '|' &&
    c != '^' &&
    c != '$' &&
    c != '*'
  )
    return before_component(l) && emit(l, v, MISSING_MATCHER);
  if (v[MISSING_COLON] && !space(c) && c != ':' && c != '{')
    return before_component(l) && emit(l, v, MISSING_COLON);
  if (v[RULE_BOUNDARY] && (c == ';' || c == '}'))
    return emit(l, v, RULE_BOUNDARY);
  if (v[IMPORTANT_BANG] && c == '!') {
    advance(l);
    l->mark_end(l);
    return priority_follows(l) && emit(l, v, IMPORTANT_BANG);
  }
  if (v[DECLARATION_COLON] && c == ':') {
    advance(l);
    l->mark_end(l);
    return !nested_body_possible(l) && emit(l, v, DECLARATION_COLON);
  }
  l->mark_end(l);
  return finish_lookahead(l, token_start(l, v, c, name_boundary));
}
