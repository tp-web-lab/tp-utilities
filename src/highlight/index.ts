/**
 * Highlight native code blocks with a host-provided engine.
 *
 * @example
 * ```typescript
 * import { highlightCode } from "@tp/tp-utilities/highlight";
 * import hljs from "highlight.js/lib/common";
 * await highlightCode(document, { resolve: () => hljs });
 * ```
 * @module highlight
 */

/** Supported subset of the Highlight.js API. */
export interface Highlighter {
	/** Look up a registered language or alias. */
	getLanguage(name: string): unknown;
	/** Highlight a block with its language class or automatic detection. */
	highlightElement?(element: HTMLElement): void;
	/** Return trusted highlighted markup for an explicitly named language. */
	highlight?(
		source: string,
		options: { language: string; ignoreIllegals: boolean },
	): {
		/** Trusted HTML returned by the highlighter. */
		value: string;
	};
}

/** Consumer-specific loading and presentation policy. */
export interface HighlightOptions {
	/** Supply the engine only when a block needs highlighting. */
	resolve(language: string | undefined): Highlighter | Promise<Highlighter>;
	/** Code selector relative to the given root. Defaults to direct children of pre. */
	selector?: string;
	/** Allow unlabeled blocks to use the engine's auto-detection. */
	detect?: boolean;
	/** Apply a palette even on subsequent calls. */
	prepare?(code: HTMLElement): void;
	/** Use the named-language API to preserve inline display and literal text. */
	inline?: boolean;
}

function skip(code: HTMLElement): boolean {
	return !!(
		code.children.length ||
		code.dataset.highlighted ||
		code.dataset.highlightRendered === "true" ||
		code.closest(".nohighlight, .no-highlight, .cm-editor") ||
		code.classList.contains("hljs")
	);
}

/** Highlight only literal code within the supplied subtree. Preserve links, callouts and previous results. */
export async function highlightCode(
	root: ParentNode,
	options: HighlightOptions,
): Promise<void> {
	for (const code of root.querySelectorAll<HTMLElement>(
		options.selector ?? "pre > code",
	)) {
		options.prepare?.(code);
		if (skip(code)) continue;
		const language =
			code.dataset.lang ??
			`${code.className} ${code.parentElement?.className ?? ""}`.match(
				/\blang(?:uage)?-([\w+-]+)/i,
			)?.[1];
		if (language ? !/^[\w+-]+$/.test(language) : !options.detect) continue;
		const engine = await options.resolve(language);
		if (skip(code) || (language && !engine.getLanguage(language))) continue;
		if (options.inline && language && engine.highlight) {
			code.innerHTML = engine.highlight(code.textContent ?? "", {
				language,
				ignoreIllegals: true,
			}).value;
			if (code.parentElement?.localName === "pre") code.classList.add("hljs");
			code.dataset.highlighted = "yes";
		} else if (engine.highlightElement) {
			if (language && code.dataset.lang)
				code.classList.add(`language-${language}`);
			engine.highlightElement(code);
		} else continue;
		code.dataset.highlightRendered = "true";
	}
}

/** A small reStructuredText grammar for Highlight.js instances without RST support. */
export function rstLanguage(): {
	/** Display name. */
	name: string;
	/** Alternate language identifiers. */
	aliases: string[];
	/** Rules recognized in RST source. */
	contains: Array<{
		/** Highlight.js token class. */
		scope: string;
		/** Single token pattern. */
		match?: RegExp;
		/** Start of a delimited run. */
		begin?: RegExp;
		/** End of a delimited run. */
		end?: RegExp;
		/** Keep the opening delimiter outside the token. */
		excludeBegin?: boolean;
		/** Keep the closing delimiter outside the token. */
		excludeEnd?: boolean;
	}>;
} {
	return {
		name: "reStructuredText",
		aliases: ["rest", "restructuredtext"],
		contains: [
			{
				scope: "keyword",
				begin: /^\s*\.\.\s+(?=[\w-]+::)/,
				end: /::/,
				excludeBegin: true,
				excludeEnd: true,
			},
			{ scope: "attr", match: /^\s*:[\w-]+:/ },
			{ scope: "comment", begin: /^\s*\.\.(?:\s|$)/, end: /$/ },
			{ scope: "section", match: /^[=~^"#*+_-]{3,}\s*$/ },
			{ scope: "bullet", match: /^\s*(?:[-+*]|\d+[.)]|\([\d]+\))(?=\s)/ },
			{ scope: "code", begin: /``/, end: /``/ },
			{ scope: "strong", begin: /\*\*/, end: /\*\*/ },
			{ scope: "emphasis", begin: /\*(?=\S)/, end: /\*/ },
			{ scope: "link", begin: /`/, end: /`_{0,2}/ },
			{ scope: "meta", match: /:[\w-]+:/ },
			{ scope: "symbol", match: /\|[^|\n]+\|/ },
			{ scope: "link", match: /\bhttps?:\/\/[^\s<>]+/ },
		],
	};
}
