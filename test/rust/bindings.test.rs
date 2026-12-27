use konomanoasa_tree_sitter_css as grammar;
use tree_sitter::{Language, Parser, Query, QueryCursor, StreamingIterator};

#[test]
fn parses_css_and_captures_the_declaration_name() {
  check_language(
    grammar::LANGUAGE_CSS.into(),
    "css",
    "a { color: red }",
    "stylesheet",
    grammar::NODE_TYPES_CSS,
    grammar::HIGHLIGHTS_QUERY_CSS,
    &["a"],
  );
}

#[test]
fn parses_inline_css_and_captures_the_declaration_name() {
  check_language(
    grammar::LANGUAGE_INLINE_CSS.into(),
    "inline_css",
    "color: red",
    "declaration_list",
    grammar::NODE_TYPES_INLINE_CSS,
    grammar::HIGHLIGHTS_QUERY_INLINE_CSS,
    &[],
  );
}

fn check_language(
  language: Language,
  name: &str,
  source: &str,
  root_kind: &str,
  node_types: &str,
  highlights: &str,
  expected_tags: &[&str],
) {
  let mut parser = Parser::new();
  parser.set_language(&language).unwrap();
  assert_eq!(language.name(), Some(name));
  let tree = parser.parse(source, None).unwrap();
  let root = tree.root_node();
  assert_eq!(root.kind(), root_kind);
  assert_eq!(root.byte_range(), 0..source.len());
  assert!(!root.has_error());
  assert!(node_types.contains(&format!("\"{root_kind}\"")));
  assert!(node_types.contains("\"syntax_issue\""));
  let query = Query::new(&language, highlights).unwrap();
  let mut cursor = QueryCursor::new();
  let mut captures = cursor.captures(&query, root, source.as_bytes());
  let mut properties = Vec::new();
  let mut tags = Vec::new();
  while let Some((matched, index)) = captures.next() {
    let capture = matched.captures()[*index];
    let text = capture.node.utf8_text(source.as_bytes()).unwrap();
    match query.capture_names()[capture.index as usize] {
      "property" => properties.push(text),
      "tag" => tags.push(text),
      _ => {}
    }
  }
  assert_eq!(properties, ["color"]);
  assert_eq!(tags, expected_tags);
}
