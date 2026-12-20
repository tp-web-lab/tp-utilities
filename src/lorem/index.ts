/**
 * Generate repeatable text and HTML lists without a DOM.
 *
 * @example
 * ```typescript
 * import { renderLorem } from "@tp/tp-utilities/lorem";
 * const html = renderLorem({ type: "ol", length: 3, seed: 42 });
 * ```
 * @module lorem
 */
import { escapeHtmlAttribute as escapeHtml } from '../html/index.js';
import { mulberry32 } from "../random.js";
import { ASCIIDOC_DICTIONARY, DICTIONARY } from "./dictionary.js";

export { ASCIIDOC_DICTIONARY, DICTIONARY };

/** Kind of placeholder text or list to generate. */
export type LoremType = "sentence" | "title" | "p" | "dl" | "ol" | "ul";

/**
 * Parsed options for lorem generation.
 */
export interface LoremOptions {
	/**
	 * Output kind.
	 */
	type: LoremType;

	/**
	 * Number (or range) of generated top-level items.
	 */
	length: number | string;

	/**
	 * Number (or range) of words for generated sentences.
	 */
	wordsPerSentence: number | string;

	/**
	 * Number (or range) of sentences per paragraph (`type: p`).
	 */
	sentencesPerParagraph: number | string;

	/**
	 * Optional deterministic seed.
	 */
	seed?: number;
}

/**
 * Default lorem directive options.
 */
export const DEFAULT_OPTIONS: LoremOptions = {
	type: "p",
	length: "3-5",
	wordsPerSentence: "4-16",
	sentencesPerParagraph: "3-6",
};

/** Render escaped text or HTML. The AsciiDoc profile preserves its vocabulary and list indentation. */
export function renderLorem(
	input: Partial<LoremOptions> = {},
	profile: "default" | "asciidoc" = "default",
): string {
	const options = { ...DEFAULT_OPTIONS, ...input };
	const random =
		options.seed === undefined ? Math.random : mulberry32(options.seed);
	const dictionary = profile === "asciidoc" ? ASCIIDOC_DICTIONARY : DICTIONARY;
	const indent = profile === "asciidoc" ? "" : "  ";
	const count = (value: string | number) => readRange(value, random);
	function words(size: number | string) {
		return Array.from(
			{ length: count(size) },
			() => dictionary[Math.floor(random() * dictionary.length)] ?? "lorem",
		);
	}
	const sentence = () =>
		`${capitalize(words(options.wordsPerSentence).join(" "))}.`;
	const title = (size: number | string) =>
		words(size).map(capitalize).join(" ");
	const type = readLoremType(options.type);
	if (type === "sentence") return escapeHtml(sentence());
	if (type === "title") return escapeHtml(title(options.wordsPerSentence));
	const items = Array.from({ length: count(options.length) }, () => {
		if (type === "p") {
			const text = Array.from(
				{ length: count(options.sentencesPerParagraph) },
				sentence,
			).join(" ");
			return `<p>${escapeHtml(text)}</p>`;
		}
		if (type === "dl") {
			return `${indent}<dt>${escapeHtml(title("1-3"))}</dt>\n${indent}<dd>${escapeHtml(sentence())}</dd>`;
		}
		return `${indent}<li>${escapeHtml(sentence())}</li>`;
	}).join("\n");
	return type === "p" ? items : `<${type}>\n${items}\n</${type}>`;
}

/**
 * Validates and normalizes lorem type.
 *
 * @param value - Raw type value.
 * @returns Supported type, defaults to `p`.
 */
export function readLoremType(value: string | number): LoremType {
	if (
		value === "sentence" ||
		value === "title" ||
		value === "p" ||
		value === "dl" ||
		value === "ol" ||
		value === "ul"
	) {
		return value;
	}

	return "p";
}

/**
 * Resolves a fixed integer or an inclusive integer range.
 *
 * @param value - Fixed value or range string (`min-max`).
 * @param random - Random number generator.
 * @returns Resolved integer.
 */
function readRange(value: string | number, random: () => number): number {
	if (typeof value === "number") {
		return Math.max(0, Math.floor(value));
	}

	const range = value.match(/^(\d+)\s*-\s*(\d+)$/);

	if (range !== null) {
		const min = Number.parseInt(range[1] ?? "0", 10);
		const max = Number.parseInt(range[2] ?? String(min), 10);
		const lower = Math.min(min, max);
		const upper = Math.max(min, max);

		return lower + Math.floor(random() * (upper - lower + 1));
	}

	return readOptionalInteger(value) ?? 1;
}

/**
 * Reads an optional finite integer.
 *
 * @param value - Raw value.
 * @returns Parsed integer or `undefined`.
 */
export function readOptionalInteger(
	value: string | number | undefined,
): number | undefined {
	if (value === undefined) {
		return undefined;
	}

	if (typeof value === "number") {
		return Number.isFinite(value) ? Math.floor(value) : undefined;
	}

	const parsed = Number.parseInt(value, 10);

	return Number.isFinite(parsed) ? parsed : undefined;
}

/**
 * Capitalizes the first character of a string.
 *
 * @param value - Input text.
 * @returns Capitalized text.
 */
function capitalize(value: string): string {
	return value.charAt(0).toUpperCase() + value.slice(1);
}

