import unittest
from importlib.resources import files
from types import CapsuleType

import tree_sitter_css as grammar

from tree_sitter import Language, Parser, Query, QueryCursor


class BindingsTest(unittest.TestCase):
    def test_parse_empty_input_and_run_highlights(self):
        for name, factory, highlights in [
            ("css", grammar.language_css, grammar.HIGHLIGHTS_QUERY_CSS),
            (
                "inline_css",
                grammar.language_inline_css,
                grammar.HIGHLIGHTS_QUERY_INLINE_CSS,
            ),
        ]:
            with self.subTest(name=name):
                capsule = factory()
                self.assertIsInstance(capsule, CapsuleType)
                language = Language(capsule)
                self.assertEqual(language.name, name)
                root = Parser(language).parse(b"").root_node
                self.assertIsNotNone(root)
                query = Query(language, highlights)
                QueryCursor(query).captures(root)

    def test_package_contains_python_type_files(self):
        package = files(grammar)
        for filename in ("binding.pyi", "py.typed"):
            with self.subTest(filename=filename):
                self.assertTrue(package.joinpath(filename).is_file())


if __name__ == "__main__":
    unittest.main()
