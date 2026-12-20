#include <assert.h>
#include "../src/tree_sitter/parser.h"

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

#include "../src/scanner.c"

static unsigned expect_token(
  const int32_t *source,
  unsigned length,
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
  bool valid[TOKEN_COUNT] = {false};
  valid[token] = true;
  assert(tree_sitter_css_external_scanner_scan(NULL, &in.lexer, valid));
  assert(in.lexer.result_symbol == token);
  assert((in.end == UINT32_MAX ? in.position : in.end) == end);
  return in.position;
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
  const int32_t range_limit[] = {'U', '+', '1', '2', '3', '4', '5', '6', '7'};
  assert(expect_token(range_limit, 9, RANGE_SINGLE, 2) == 8);
  const int32_t range_end_limit[] =
    {'U', '+', '0', '-', '0', '0', 'f', 'f', 'f', 'f', '1'};
  assert(expect_token(range_end_limit, 11, RANGE_INTERVAL, 2) == 4);
  const int32_t range_before_dash[] = {'U', '+', '0', '-', 'x'};
  assert(expect_token(range_before_dash, 5, RANGE_SINGLE, 2) == 4);
  const int32_t wildcard[] = {'u', '+', '?', '?', '-', 'f'};
  expect_token(wildcard, 6, RANGE_WILDCARD, 2);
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
  return 0;
}
