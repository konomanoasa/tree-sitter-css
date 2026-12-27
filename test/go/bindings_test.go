package tree_sitter_css_test

import (
	"strings"
	"testing"

	grammar "github.com/konomanoasa/tree-sitter-css/bindings/go"
	sitter "github.com/tree-sitter/go-tree-sitter"
)

func TestParsesStylesheetAndDeclarationList(t *testing.T) {
	for _, tc := range []struct {
		name     string
		language *sitter.Language
		source   string
		rootKind string
	}{
		{"css", sitter.NewLanguage(grammar.LanguageCss()), "a { color: red }", "stylesheet"},
		{"inline_css", sitter.NewLanguage(grammar.LanguageInlineCss()), "color: red", "declaration_list"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			parser := sitter.NewParser()
			defer parser.Close()
			if err := parser.SetLanguage(tc.language); err != nil {
				t.Fatal(err)
			}
			source := []byte(tc.source)
			tree := parser.Parse(source, nil)
			if tree == nil {
				t.Fatal("parser returned no tree")
			}
			defer tree.Close()
			root := tree.RootNode()
			if root.Kind() != tc.rootKind || root.HasError() || root.Utf8Text(source) != tc.source {
				t.Fatalf("expected a complete %s, got %s", tc.rootKind, root.ToSexp())
			}
			if !strings.Contains(root.ToSexp(), "(declaration ") {
				t.Fatalf("expected a declaration, got %s", root.ToSexp())
			}
		})
	}
}
