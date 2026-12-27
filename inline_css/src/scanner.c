#define CSS_INLINE
#include "../../common/scanner.h"

void *tree_sitter_inline_css_external_scanner_create(void) {
  return ts_calloc(1, sizeof(Scanner));
}
void tree_sitter_inline_css_external_scanner_destroy(void *payload) {
  ts_free(payload);
}
unsigned
tree_sitter_inline_css_external_scanner_serialize(void *payload, char *buffer) {
  return serialize(payload, buffer);
}
void tree_sitter_inline_css_external_scanner_deserialize(
  void *payload,
  const char *buffer,
  unsigned length
) {
  deserialize(payload, buffer, length);
}
bool tree_sitter_inline_css_external_scanner_scan(
  void *payload,
  TSLexer *lexer,
  const bool *valid
) {
  return scanner_scan(payload, lexer, valid);
}
