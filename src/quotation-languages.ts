/** Supported web language scopes and deterministic outer/inner quotation marks. */
export const babelLanguages: Record<string, string> = {
	fr: "french",
	en: "english",
	de: "ngerman",
	es: "spanish",
	it: "italian",
	pt: "portuguese",
	nl: "dutch",
};
/** Return opening and closing marks for the language and nesting level. */
export function quotationMarks(
	language: string,
	inner: boolean,
): [string, string] {
	const pairs: Record<string, [[string, string], [string, string]]> = {
		fr: [
			["«\u00a0", "\u00a0»"],
			["“", "”"],
		],
		en: [
			["“", "”"],
			["‘", "’"],
		],
		de: [
			["„", "“"],
			["‚", "‘"],
		],
		es: [
			["«", "»"],
			["“", "”"],
		],
		it: [
			["«", "»"],
			["“", "”"],
		],
		pt: [
			["«", "»"],
			["“", "”"],
		],
		nl: [
			["‘", "’"],
			["“", "”"],
		],
	};
	const pair = pairs[language];
	if (!pair)
		throw new SyntaxError(`Unsupported quotation language: ${language}`);
	return pair[inner ? 1 : 0];
}
