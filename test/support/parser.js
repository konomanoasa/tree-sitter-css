import assert from "node:assert/strict";
import { after } from "node:test";
import css from "@konomanoasa/tree-sitter-css";
import Parser from "tree-sitter";
import { createTreeSitter } from "../../scripts/tree-sitter.js";

const runner = createTreeSitter();
after(() => runner.close());

export function createParser() {
  const parser = new Parser();
  parser.setLanguage(css);
  return parser;
}

export function parseBytes(input, edit = "") {
  const args = ["parse", "--grammar-path", ".", "--encoding", "utf8"];
  if (edit) args.push("--edits", edit);
  const result = runner.run(args, { input });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  return result.stdout;
}
