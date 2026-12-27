import type { Language } from "tree-sitter";

type Grammar = Language & {
  HIGHLIGHTS_QUERY: string;
};

export declare const css: Grammar;
export declare const inline_css: Grammar;
