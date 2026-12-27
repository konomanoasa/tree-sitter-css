import Foundation
import SwiftTreeSitter
import TreeSitterCss
import XCTest

final class TreeSitterCssTests: XCTestCase {
  func testCssHighlightsSelectorAndProperty() throws {
    try checkHighlights(
      Language(language: tree_sitter_css()), grammar: "css",
      source: "a { color: red }",
      rootType: "stylesheet", propertyStart: 4,
      tags: [NSRange(location: 0, length: 1)])
  }

  func testInlineCssHighlightsProperty() throws {
    try checkHighlights(
      Language(language: tree_sitter_inline_css()), grammar: "inline_css",
      source: "color: red",
      rootType: "declaration_list", propertyStart: 0, tags: [])
  }

  private func checkHighlights(
    _ language: Language, grammar: String, source: String, rootType: String,
    propertyStart: Int,
    tags: [NSRange]
  ) throws {
    let parser = Parser()
    try parser.setLanguage(language)
    let tree = try XCTUnwrap(parser.parse(source))
    let root = try XCTUnwrap(tree.rootNode)
    XCTAssertEqual(root.nodeType, rootType)
    XCTAssertFalse(root.hasError)
    XCTAssertEqual(root.range, NSRange(location: 0, length: source.utf16.count))

    let query = try Query(
      language: language,
      data: bundledHighlights(for: grammar))
    let highlights = query.execute(in: tree).resolve(
      with: .init(string: source)
    ).highlights()
    let matches = highlights.filter { $0.name == "property" }.map(\.range)
    XCTAssertEqual(matches, [NSRange(location: propertyStart, length: 5)])
    XCTAssertEqual(highlights.filter { $0.name == "tag" }.map(\.range), tags)
  }

  private func bundledHighlights(for grammar: String) throws -> Data {
    #if os(macOS)
      let runner = Bundle(for: Self.self).bundleURL
    #else
      let runner = URL(fileURLWithPath: CommandLine.arguments[0])
        .resolvingSymlinksInPath()
    #endif
    let products = runner.deletingLastPathComponent()
    let entries = try FileManager.default.contentsOfDirectory(
      at: products, includingPropertiesForKeys: nil)
    let target = "TreeSitterCss"
    let resources = try XCTUnwrap(
      entries.first {
        $0.deletingPathExtension().lastPathComponent.hasSuffix("_\(target)")
      },
      "Missing \(target) resources in \(products.path)")
    let root = Bundle(url: resources)?.resourceURL ?? resources
    return try Data(
      contentsOf: root.appendingPathComponent(
        "queries/\(grammar)/highlights.scm"))
  }
}
