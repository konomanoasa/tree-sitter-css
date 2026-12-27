package tree_sitter_css

// #cgo CFLAGS: -std=c17
// #include "../c/tree_sitter/tree-sitter-css.h"
import "C"

import "unsafe"

func LanguageCss() unsafe.Pointer {
	return unsafe.Pointer(C.tree_sitter_css())
}

func LanguageInlineCss() unsafe.Pointer {
	return unsafe.Pointer(C.tree_sitter_inline_css())
}
