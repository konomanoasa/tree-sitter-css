import css from "@konomanoasa/tree-sitter-css";
import Parser from "tree-sitter";

export function createParser() {
  const parser = new Parser();
  parser.setLanguage(css);
  return parser;
}
