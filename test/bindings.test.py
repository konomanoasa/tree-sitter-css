import unittest
from importlib.resources import files
from types import CapsuleType

import tree_sitter_css

from tree_sitter import Language, Parser, Query, QueryCursor


class BindingsTest(unittest.TestCase):
    def test_packaged_language_and_query_capture_the_declaration_name(self):
        capsule = tree_sitter_css.language()
        self.assertIsInstance(capsule, CapsuleType)
        language = Language(capsule)
        self.assertEqual(language.name, "css")
        source = b"a { color: red }"
        tree = Parser(language).parse(source)
        self.assertEqual(tree.root_node.type, "stylesheet")
        self.assertFalse(tree.root_node.has_error)
        query = Query(language, tree_sitter_css.HIGHLIGHTS_QUERY)
        properties = QueryCursor(query).captures(tree.root_node)["property"]
        self.assertEqual(sorted(node.start_byte for node in properties), [4])
        package = files(tree_sitter_css)
        self.assertTrue(package.joinpath("py.typed").is_file())
        self.assertTrue(package.joinpath("binding.pyi").is_file())


if __name__ == "__main__":
    unittest.main()
