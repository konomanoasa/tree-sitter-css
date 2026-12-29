use konomanoasa_tree_sitter_css as grammar;
use tree_sitter::{Language, Parser, Query, QueryCursor, StreamingIterator};

fn check_language(
  name: &str,
  language: Language,
  node_types: &str,
  highlights: &str,
) {
  let mut parser = Parser::new();
  parser.set_language(&language).unwrap();
  assert_eq!(language.name(), Some(name));
  let tree = parser.parse("", None).unwrap();
  let root = tree.root_node();
  assert!(!node_types.trim().is_empty());

  let query = Query::new(&language, highlights).unwrap();
  let mut cursor = QueryCursor::new();
  let mut matches = cursor.matches(&query, root, b"".as_slice());
  while matches.next().is_some() {}
}

#[test]
fn css_parses_empty_input_and_runs_highlights() {
  check_language(
    "css",
    grammar::LANGUAGE_CSS.into(),
    grammar::NODE_TYPES_CSS,
    grammar::HIGHLIGHTS_QUERY_CSS,
  );
}

#[test]
fn inline_css_parses_empty_input_and_runs_highlights() {
  check_language(
    "inline_css",
    grammar::LANGUAGE_INLINE_CSS.into(),
    grammar::NODE_TYPES_INLINE_CSS,
    grammar::HIGHLIGHTS_QUERY_INLINE_CSS,
  );
}
