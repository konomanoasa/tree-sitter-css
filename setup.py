import sys
from pathlib import Path

from setuptools import Extension, setup

Path("dist/metadata").mkdir(parents=True, exist_ok=True)

setup(
    options={
        "build": {"build_base": "dist/build"},
        "egg_info": {"egg_base": "dist/metadata"},
    },
    ext_modules=[
        Extension(
            "tree_sitter_css.binding",
            sources=[
                "bindings/python/binding.c",
                "inline_css/src/parser.c",
                "inline_css/src/scanner.c",
                "src/parser.c",
                "src/scanner.c",
            ],
            include_dirs=["src", "inline_css/src"],
            depends=[
                "common/scanner.h",
                "inline_css/src/tokens.h",
                "inline_css/src/tree_sitter/alloc.h",
                "inline_css/src/tree_sitter/parser.h",
                "src/tokens.h",
                "src/tree_sitter/alloc.h",
                "src/tree_sitter/parser.h",
            ],
            extra_compile_args=["/std:c17", "/utf-8"]
            if sys.platform == "win32"
            else ["-std=c17"],
        )
    ],
)
