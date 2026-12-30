#include <assert.h>

#ifdef TREE_SITTER_REUSE_ALLOCATOR
#include <stdlib.h>
void *(*ts_current_malloc)(size_t) = malloc;
void *(*ts_current_calloc)(size_t, size_t) = calloc;
void (*ts_current_free)(void *) = free;
#endif

#include "../common/scanner.h"

typedef struct {
  TSLexer lexer;
  const int32_t *source;
  unsigned length;
  unsigned position;
  unsigned end;
} Input;

static bool mock_eof(const TSLexer *lexer) {
  const Input *in = (const Input *)lexer;
  return in->position == in->length;
}

static void mock_advance(TSLexer *lexer, bool skip) {
  (void)skip;
  Input *in = (Input *)lexer;
  assert(!mock_eof(lexer));
  in->position++;
  lexer->lookahead = mock_eof(lexer) ? 0 : in->source[in->position];
}

static void mock_mark_end(TSLexer *lexer) {
  Input *in = (Input *)lexer;
  in->end = in->position;
}

static Input mock_input(const int32_t *source, unsigned length) {
  Input in = {
    .lexer =
      {.advance = mock_advance, .mark_end = mock_mark_end, .eof = mock_eof},
    .source = source,
    .length = length,
    .end = UINT32_MAX
  };
  in.lexer.lookahead = length ? source[0] : 0;
  return in;
}

static unsigned expect_scan(
  void *scanner,
  const int32_t *source,
  unsigned length,
  const bool *valid,
  enum Token token,
  unsigned end
) {
  Input in = mock_input(source, length);
  assert(scanner_scan(scanner, &in.lexer, valid));
  assert(in.lexer.result_symbol == token);
  assert((in.end == UINT32_MAX ? in.position : in.end) == end);
  return in.position;
}

static unsigned expect_token(
  const int32_t *source,
  unsigned length,
  enum Token token,
  unsigned end
) {
  bool valid[TOKEN_COUNT] = {false};
  valid[token] = true;
  return expect_scan(NULL, source, length, valid, token, end);
}

static unsigned
expect_range(const int32_t *source, unsigned length, enum Token token) {
  Scanner scanner = {.bounds = {.remaining = 1}};
  const bool valid[TOKEN_COUNT] =
    {[RANGE_SINGLE] = true, [RANGE_INTERVAL] = true, [RANGE_WILDCARD] = true};
  return expect_scan(&scanner, source, length, valid, token, 0);
}

static void restore(void *scanner, void *saved, unsigned expected_length) {
  char buffer[TREE_SITTER_SERIALIZATION_BUFFER_SIZE];
  unsigned length = serialize(saved, buffer);
  assert(length == expected_length);
  deserialize(scanner, buffer, length);
}

static void restored_function_returns_to_its_property(void) {
  Scanner first = {0}, resumed = {0};
  const int32_t name[] = {'c', 'o', 'l', 'o', 'r', ':'};
  const int32_t call[] = {'r', 'g', 'b', '('};
  const int32_t channels[] = {'1', ' ', '2', ' ', '3', ')', ';'};
  const bool start[TOKEN_COUNT] = {[BEGIN_VALUE] = true};
  const bool valid[TOKEN_COUNT] = {
    [TERM_OK] = true,
    [TERM_CALL] = true,
    [TERM_END] = true,
    [TERM_GAP] = true
  };
  expect_scan(&first, name, 6, start, BEGIN_VALUE, 0);
  expect_scan(&first, call, 4, valid, TERM_CALL, 0);
  expect_scan(&first, channels, 7, valid, TERM_OK, 0);
  restore(&resumed, &first, sizeof(unsigned) + 2 * sizeof(unsigned short));
  expect_scan(&resumed, channels + 2, 5, valid, TERM_OK, 0);
  expect_scan(&resumed, channels + 4, 3, valid, TERM_OK, 0);
  expect_scan(&resumed, channels + 5, 2, valid, TERM_END, 0);
  restore(&first, &resumed, sizeof(unsigned) + sizeof(unsigned short));
  expect_scan(&first, channels + 6, 1, valid, TERM_END, 0);
  restore(&resumed, &first, 0);
  assert(resumed.depth == 0);
}

static void restored_value_keeps_the_items_already_read(void) {
  Scanner first = {0}, resumed = {0};
  const int32_t name[] = {'b', 'o', 'r', 'd', 'e', 'r', ':'};
  const int32_t value[] =
    {'r', 'e', 'd', ' ', '1', 'p', 'x', ' ', 'r', 'e', 'd', ';'};
  const bool start[TOKEN_COUNT] = {[BEGIN_VALUE] = true};
  const bool valid[TOKEN_COUNT] = {[TERM_OK] = true, [TERM_BAD] = true};
  expect_scan(&first, name, 7, start, BEGIN_VALUE, 0);
  expect_scan(&first, value, 12, valid, TERM_OK, 0);
  restore(&resumed, &first, sizeof(unsigned) + sizeof(unsigned short));
  expect_scan(&resumed, value + 4, 8, valid, TERM_OK, 0);
  expect_scan(&resumed, value + 8, 4, valid, TERM_BAD, 0);
}

static void restored_value_ends_at_its_terminator(void) {
  void *saved = ts_calloc(1, sizeof(Scanner));
  void *scanner = ts_calloc(1, sizeof(Scanner));
  const int32_t value[] = {'a', ' ', ';', ' ', 'b'};
  const bool start[TOKEN_COUNT] = {[BOUNDED_START] = true};
  const bool end[TOKEN_COUNT] = {[VALUE_GAP] = true, [BOUNDED_END] = true};
  expect_scan(saved, value, 5, start, BOUNDED_START, 0);
  restore(scanner, saved, BOUNDS_SIZE);
  assert(expect_scan(scanner, value + 1, 4, end, BOUNDED_END, 0) == 1);
  restore(saved, scanner, 0);
  ts_free(scanner);
  ts_free(saved);
}

static void restored_pseudo_url_boundary_applies_once(void) {
  Scanner saved = {0};
  Scanner scanner = {0};
  const int32_t url[] = {'u', 'r', 'l', '('};
  const bool name[TOKEN_COUNT] = {
    [NAME_BOUNDARY] = true,
    [PSEUDO_URL_NAME_BOUNDARY] = true
  };
  const bool after[TOKEN_COUNT] = {[AFTER_PSEUDO_URL_BOUNDARY] = true};
  for (unsigned bounded = 0; bounded <= 1; bounded++) {
    saved.bounds = (ValueBounds){.remaining = bounded, .end = END_AT_EOF};
    expect_scan(&saved, url, 4, name, PSEUDO_URL_NAME_BOUNDARY, 0);
    restore(&scanner, &saved, bounded ? BOUNDS_SIZE + 2 : 1);
    expect_scan(&scanner, url, 4, after, AFTER_PSEUDO_URL_BOUNDARY, 0);
    restore(&saved, &scanner, bounded ? BOUNDS_SIZE : 0);
    assert(saved.bounds.remaining == bounded);
  }
}

static void value_tail_follows_a_complete_declaration(void) {
  const int32_t value[] = {'(', '"', ')', '/', '*', '"', ')', ';'};
  Scanner scanner = {0};
  const bool start[TOKEN_COUNT] = {[BOUNDED_START] = true};
  const bool tail[TOKEN_COUNT] = {[VALUE_TAIL] = true};
  expect_scan(&scanner, value, 8, start, BOUNDED_START, 0);
  expect_scan(&scanner, value + 3, 5, tail, VALUE_TAIL, 0);
}

static void value_lookahead_crosses_a_comment_sequence_once(void) {
  Scanner scanner = {0};
  const int32_t name[] = {'m', 'a', 'r', 'g', 'i', 'n', ':'};
  const int32_t first[] = {'0', '/'};
  const int32_t next[] =
    {'/', '*', '*', '/', ' ', '/', '*', '*', '/', '0', ' '};
  const int32_t priority[] =
    {' ', '/', '*', '*', '/', '!', 'i', 'm', 'p', 'o', 'r', 't', 'a', 'n', 't'};
  const bool start[TOKEN_COUNT] = {[BEGIN_VALUE] = true};
  const bool part[TOKEN_COUNT] = {[TERM_OK] = true};
  const bool boundary[TOKEN_COUNT] =
    {[TERM_OK] = true, [TERM_CONTINUE] = true, [TERM_END] = true};
  expect_scan(&scanner, name, 7, start, BEGIN_VALUE, 0);
  expect_scan(&scanner, first, 2, part, TERM_OK, 0);
  assert(expect_scan(&scanner, next, 11, boundary, TERM_CONTINUE, 0) == 9);
  Input comment = mock_input(next, 11);
  assert(!scanner_scan(&scanner, &comment.lexer, part));
  assert(comment.position == 1);
  Input whitespace = mock_input(next + 4, 7);
  assert(!scanner_scan(&scanner, &whitespace.lexer, part));
  assert(whitespace.position == 0);
  expect_scan(&scanner, next + 9, 2, part, TERM_OK, 0);
  expect_scan(&scanner, priority, 15, boundary, TERM_END, 0);
}

static void substitution_start_preserves_the_function_name(void) {
  const bool start[TOKEN_COUNT] = {
    [SUBSTITUTION] = true,
    [LEX_ORDINARY_OPEN] = true
  };
  const int32_t variable[] = {'v', 'a', 'r', '('};
  const int32_t ordinary[] = {'v', 'a', 'r', 's', '('};
  expect_scan(NULL, variable, 4, start, SUBSTITUTION, 0);
  expect_token(variable, 4, LEX_VARIABLE_OPEN, 0);
  expect_scan(NULL, ordinary, 5, start, LEX_ORDINARY_OPEN, 0);
}

#ifndef CSS_INLINE
static void rule_start_distinguishes_a_following_else(void) {
  const bool start[TOKEN_COUNT] = {
    [RULE_NAME] = true,
    [LEX_ELSE_KEYWORD] = true
  };
  const int32_t branch[] = {'@', 'e', 'l', 's', 'e', '{'};
  const int32_t rule[] = {'@', 'm', 'e', 'd', 'i', 'a', ' '};
  expect_scan(NULL, branch, 6, start, LEX_ELSE_KEYWORD, 0);
  expect_scan(NULL, rule, 7, start, RULE_NAME, 0);
  expect_token(rule, 7, LEX_MEDIA_KEYWORD, 0);
}
#endif

static void deep_value_keeps_inner_terminators(void) {
  enum { DEPTH = 100 };
  int32_t value[2 * DEPTH + 2];
  for (unsigned i = 0; i < DEPTH; i++) {
    value[i] = '(';
    value[DEPTH + 1 + i] = ')';
  }
  value[DEPTH] = ';';
  value[2 * DEPTH + 1] = ';';
  Scanner scanner = {0};
  const bool start[TOKEN_COUNT] = {[BOUNDED_START] = true};
  unsigned length = 2 * DEPTH + 2;
  assert(
    expect_scan(&scanner, value, length, start, BOUNDED_START, 0) == length - 1
  );
  assert(scanner.bounds.remaining == 2 && scanner.bounds.end == END_IN_SOURCE);
}

int main(void) {
  const int32_t column[] = {'|', '|', 'a'};
  expect_token(column, 3, COLUMN_OPERATOR, 2);
  const int32_t split_column[] = {'|', '/', '*', '*', '/', '|'};
  assert(expect_token(split_column, 6, COLUMN_BAR, 1) == 5);
  const int32_t escaped_url[] =
    {'\\', '7', '5', 'r', 'l', '(', ' ', ' ', '"', 'x', '"', ')'};
  expect_token(escaped_url, 12, LEX_QUOTED_URL_OPEN, 0);
  const int32_t number_before_dot[] = {'1', '2', '.', 'x'};
  expect_token(number_before_dot, 4, LEX_NUMBER, 0);
  const int32_t embedded_nul[] = {'-', 0, 'a'};
  expect_token(embedded_nul, 3, PLAIN_IDENTIFIER, 3);
  expect_token(embedded_nul, 3, LAST_NAME_TEXT, 3);
  const int32_t bad_bytes[] = {-1, -1, 0xfffd};
  expect_token(bad_bytes, 3, DECODE_ERROR, 2);
  const int32_t gap_behind_bad_bytes[] = {' ', 'a'};
  expect_token(gap_behind_bad_bytes, 2, NAMESPACE_GAP, 0);
  const int32_t range_limit[] = {'U', '+', '1', '2', '3', '4', '5', '6', '7'};
  assert(expect_range(range_limit, 9, RANGE_SINGLE) == 8);
  const int32_t range_end_limit[] =
    {'U', '+', '0', '-', '0', '0', 'f', 'f', 'f', 'f', '1'};
  assert(expect_range(range_end_limit, 11, RANGE_INTERVAL) == 4);
  const int32_t range_before_dash[] = {'U', '+', '0', '-', 'x'};
  assert(expect_range(range_before_dash, 5, RANGE_SINGLE) == 4);
  const int32_t wildcard[] = {'u', '+', '?', '?', '-', 'f'};
  expect_range(wildcard, 6, RANGE_WILDCARD);
  const int32_t dimension_eof[] = {'1', 'e', 'm', '\\'};
  expect_token(dimension_eof, 4, LEX_DIMENSION_EOF, 0);
  const int32_t hash_eof[] = {'#', '1', '\\'};
  expect_token(hash_eof, 3, LEX_HASH_EOF, 1);
  const int32_t id_eof[] = {'#', 'a', '\\'};
  expect_token(id_eof, 3, LEX_ID_HASH_EOF, 1);
  const int32_t at_keyword_eof[] = {'@', 'x', '\\'};
  expect_token(at_keyword_eof, 3, LEX_AT_KEYWORD_EOF, 0);
  const int32_t escape_eof[] = {'\\'};
  expect_token(escape_eof, 1, URL_ESCAPE_EOF, 1);
  expect_token(escape_eof, 1, ESCAPE, 1);
  const int32_t crlf[] = {'\r', '\n', ' '};
  expect_token(crlf, 3, ESCAPE_WHITESPACE, 2);
  const int32_t escaped_name_tail[] = {'a', '\\', 'a', '\\', 'a'};
  assert(expect_token(escaped_name_tail, 5, HEX_ESCAPE_DIGITS, 1) == 1);
  expect_token(NULL, 0, END, 0);
  const int32_t modifier_before_numbers[] =
    {'i', '/', '*', '*', '/', '-', '1', '-', '1', '-', '1'};
  assert(expect_token(modifier_before_numbers, 11, LEX_MODIFIER, 0) == 8);
  restored_function_returns_to_its_property();
  restored_value_keeps_the_items_already_read();
  restored_value_ends_at_its_terminator();
#ifdef CSS_INLINE
  const bool item[TOKEN_COUNT] =
    {[NON_DECLARATION] = true, [ITEM_START] = true, [AT_RULE_START] = true};
  const int32_t nested[] = {'a', ':', 'x', '{', '}'};
  expect_scan(NULL, nested, 5, item, NON_DECLARATION, 0);
  const int32_t custom[] = {'-', '-', 'a', ':', 'x', '{', '}'};
  expect_scan(NULL, custom, 7, item, ITEM_START, 0);
  const int32_t at_rule[] = {'@', 'x', ';'};
  expect_scan(NULL, at_rule, 3, item, AT_RULE_START, 0);
#else
  rule_start_distinguishes_a_following_else();
#endif
  substitution_start_preserves_the_function_name();
  restored_pseudo_url_boundary_applies_once();
  value_tail_follows_a_complete_declaration();
  value_lookahead_crosses_a_comment_sequence_once();
  deep_value_keeps_inner_terminators();
  return 0;
}
