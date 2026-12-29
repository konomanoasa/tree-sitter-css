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

static unsigned expect_scan(
  void *scanner,
  const int32_t *source,
  unsigned length,
  const bool *valid,
  enum Token token,
  unsigned end
) {
  Input in = {
    .lexer =
      {.advance = mock_advance, .mark_end = mock_mark_end, .eof = mock_eof},
    .source = source,
    .length = length,
    .end = UINT32_MAX
  };
  in.lexer.lookahead = length ? source[0] : 0;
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
  return expect_scan(&scanner, source, length, valid, token, 2);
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
  restore(&resumed, &first, BOUNDS_SIZE + 2 + 2 * sizeof(unsigned short));
  expect_scan(&resumed, channels + 2, 5, valid, TERM_OK, 0);
  expect_scan(&resumed, channels + 4, 3, valid, TERM_OK, 0);
  expect_scan(&resumed, channels + 5, 2, valid, TERM_END, 0);
  restore(&first, &resumed, BOUNDS_SIZE + 2 + sizeof(unsigned short));
  expect_scan(&first, channels + 6, 1, valid, TERM_END, 0);
  restore(&resumed, &first, 0);
  assert(resumed.depth == 0);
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
    saved.bounds.remaining = bounded;
    unsigned size = bounded ? BOUNDS_SIZE : 0;
    expect_scan(&saved, url, 4, name, PSEUDO_URL_NAME_BOUNDARY, 0);
    restore(&scanner, &saved, size + 1);
    expect_scan(&scanner, url, 4, after, AFTER_PSEUDO_URL_BOUNDARY, 0);
    restore(&saved, &scanner, size);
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
  assert(scanner.bounds.remaining == 2 && !scanner.bounds.at_eof);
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
  expect_token(at_keyword_eof, 3, LEX_AT_KEYWORD_EOF, 1);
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
#endif
  restored_pseudo_url_boundary_applies_once();
  value_tail_follows_a_complete_declaration();
  deep_value_keeps_inner_terminators();
  return 0;
}
