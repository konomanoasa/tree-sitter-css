use tree_sitter_language::LanguageFn;

unsafe extern "C" {
  fn tree_sitter_css() -> *const ();
  fn tree_sitter_inline_css() -> *const ();
}

pub const LANGUAGE_CSS: LanguageFn =
  unsafe { LanguageFn::from_raw(tree_sitter_css) };
pub const NODE_TYPES_CSS: &str = include_str!("../../src/node-types.json");
pub const HIGHLIGHTS_QUERY_CSS: &str =
  include_str!("../../queries/highlights.scm");

pub const LANGUAGE_INLINE_CSS: LanguageFn =
  unsafe { LanguageFn::from_raw(tree_sitter_inline_css) };
pub const NODE_TYPES_INLINE_CSS: &str =
  include_str!("../../inline_css/src/node-types.json");
pub const HIGHLIGHTS_QUERY_INLINE_CSS: &str =
  include_str!("../../inline_css/queries/highlights.scm");
