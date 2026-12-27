import unittest
from importlib.resources import files
from types import CapsuleType

import tree_sitter_css as grammar

from tree_sitter import Language, Parser, Query, QueryCursor


class BindingsTest(unittest.TestCase):
    def test_css_captures_the_selector_and_declaration_name(self):
        self.check_highlights(
            grammar.language_css(),
            "css",
            b"a { color: red }",
            "stylesheet",
            grammar.HIGHLIGHTS_QUERY_CSS,
            4,
            [b"a"],
        )

    def test_inline_css_captures_the_declaration_name(self):
        self.check_highlights(
            grammar.language_inline_css(),
            "inline_css",
            b"color: red",
            "declaration_list",
            grammar.HIGHLIGHTS_QUERY_INLINE_CSS,
            0,
            [],
        )

    def check_highlights(
        self,
        capsule: CapsuleType,
        name: str,
        source: bytes,
        root: str,
        highlights: str,
        start: int,
        tags: list[bytes],
    ):
        self.assertIsInstance(capsule, CapsuleType)
        language = Language(capsule)
        self.assertEqual(language.name, name)
        tree = Parser(language).parse(source)
        self.assertEqual(tree.root_node.type, root)
        self.assertFalse(tree.root_node.has_error)
        self.assertEqual(tree.root_node.text, source)
        query = Query(language, highlights)
        captures = QueryCursor(query).captures(tree.root_node)
        self.assertEqual(
            [(node.start_byte, node.text) for node in captures["property"]],
            [(start, b"color")],
        )
        self.assertEqual([node.text for node in captures.get("tag", [])], tags)

    def test_package_contains_python_type_files(self):
        package = files(grammar)
        for filename in ("binding.pyi", "py.typed"):
            with self.subTest(filename=filename):
                self.assertTrue(package.joinpath(filename).is_file())


if __name__ == "__main__":
    unittest.main()
