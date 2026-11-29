use konomanoasa_tree_sitter_css as css;
use tree_sitter::{Parser, Query, QueryCursor, StreamingIterator};

#[test]
fn parses_css_and_captures_the_declaration_name() {
  let source = "a { color: red }";
  let language = css::LANGUAGE.into();
  let mut parser = Parser::new();
  parser.set_language(&language).unwrap();
  let tree = parser.parse(source, None).unwrap();
  assert_eq!(tree.root_node().kind(), "stylesheet");
  assert!(!tree.root_node().has_error());
  assert!(css::NODE_TYPES.contains("\"syntax_issue\""));
  let query = Query::new(&language, css::HIGHLIGHTS_QUERY).unwrap();
  let mut cursor = QueryCursor::new();
  let mut captures =
    cursor.captures(&query, tree.root_node(), source.as_bytes());
  let mut properties = Vec::new();
  while let Some((matched, index)) = captures.next() {
    let capture = matched.captures()[*index];
    if query.capture_names()[capture.index as usize] == "property" {
      properties.push(capture.node.utf8_text(source.as_bytes()).unwrap());
    }
  }
  assert_eq!(properties, ["color"]);
}
