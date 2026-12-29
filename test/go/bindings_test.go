package tree_sitter_css_test

import (
	"testing"

	grammar "github.com/konomanoasa/tree-sitter-css/bindings/go"
	sitter "github.com/tree-sitter/go-tree-sitter"
)

func TestParseEmptyInput(t *testing.T) {
	for _, tc := range []struct {
		name     string
		language *sitter.Language
	}{
		{"css", sitter.NewLanguage(grammar.LanguageCss())},
		{"inline_css", sitter.NewLanguage(grammar.LanguageInlineCss())},
	} {
		t.Run(tc.name, func(t *testing.T) {
			parser := sitter.NewParser()
			defer parser.Close()
			if err := parser.SetLanguage(tc.language); err != nil {
				t.Fatal(err)
			}
			tree := parser.Parse([]byte{}, nil)
			if tree == nil {
				t.Fatal("parser returned no tree")
			}
			defer tree.Close()
			if tree.RootNode() == nil {
				t.Fatal("tree has no root node")
			}
		})
	}
}
