import assert from "node:assert/strict";
import { after } from "node:test";
import Parser from "tree-sitter";
import { css } from "../../bindings/node/index.js";
import { createTreeSitter } from "../../scripts/tree-sitter.js";

export function createParser(language = css) {
  const parser = new Parser();
  parser.setLanguage(language);
  return parser;
}

const runner = createTreeSitter();
after(() => runner.close());

export function parseBytes(input, edit = "", scope = "source.css") {
  const args = [
    "parse",
    "--config-path",
    runner.configPath,
    "--scope",
    scope,
    "--encoding",
    "utf8",
  ];
  if (edit) args.push("--edits", edit);
  const result = runner.run(args, { input });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  return result.stdout;
}
