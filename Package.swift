// swift-tools-version: 6.0

import PackageDescription

let package = Package(
  name: "TreeSitterCss",
  products: [
    .library(name: "TreeSitterCss", targets: ["TreeSitterCss"])
  ],
  dependencies: [
    .package(
      url: "https://github.com/tree-sitter/swift-tree-sitter", exact: "0.10.0")
  ],
  targets: [
    .target(
      name: "TreeSitterCss",
      path: ".",
      sources: [
        "src/parser.c", "src/scanner.c",
        "inline_css/src/parser.c", "inline_css/src/scanner.c",
      ],
      resources: [.copy("bindings/swift/queries")],
      publicHeadersPath: "bindings/swift",
      cSettings: [.headerSearchPath("src")]
    ),
    .testTarget(
      name: "TreeSitterCssTests",
      dependencies: [
        "TreeSitterCss",
        .product(name: "SwiftTreeSitter", package: "swift-tree-sitter"),
      ],
      path: "test/swift",
      exclude: ["build.test.js"]
    ),
  ],
  cLanguageStandard: .c17
)
