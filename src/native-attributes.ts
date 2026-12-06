import { nativeOptionAttributes } from "./native-presentation.js";

function openingTags(html: string, transform: (tag: string) => string): string {
	const opening = /<[a-zA-Z][^>"']*(?:(?:"[^"]*"|'[^']*')[^>"']*)*>/;
	return html.replace(
		/<!--[\s\S]*?-->|<(script|style|textarea)\b(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1\s*>|<[a-zA-Z][^>"']*(?:(?:"[^"]*"|'[^']*')[^>"']*)*>/gi,
		(token) =>
			token.startsWith("<!--") ? token : token.replace(opening, transform),
	);
}
/** Decode the TP attribute envelope used when line breaks cannot fit a native option. */
export function applyNativeAttributes(html: string): string {
	return openingTags(html, (tag) => {
		const encoded = /\btp-attributes="([^"]*)"/.exec(tag)?.[1];
		if (encoded === undefined) return tag;
		const attrs: unknown = JSON.parse(decodeURIComponent(encoded));
		if (
			!attrs ||
			typeof attrs !== "object" ||
			Array.isArray(attrs) ||
			Object.entries(attrs).some(
				([key, value]) =>
					!/^[a-zA-Z_:][\w:.-]*$/.test(key) || typeof value !== "string",
			)
		)
			throw new SyntaxError("Invalid tp-attributes");
		let result = tag.replace(/\s+tp-attributes="[^"]*"/, "");
		const provenance = / data-tp-pivot-authored=(?:'([^']*)'|"([^"]*)")/.exec(
			result,
		);
		if (provenance) {
			const text = (provenance[1] || provenance[2] || "{}").replace(
				/&(quot|amp|lt|gt|#39);/g,
				(_, key: string) =>
					({ quot: '"', amp: "&", lt: "<", gt: ">", "#39": "'" })[key] || "",
			);
			const authored = JSON.parse(text);
			delete authored["tp-attributes"];
			Object.assign(authored, attrs);
			result = result.replace(
				provenance[0],
				nativeOptionAttributes({
					"data-tp-pivot-authored": JSON.stringify(authored),
				}),
			);
		}
		for (const key of Object.keys(attrs))
			result = result.replace(
				new RegExp(
					` ${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}="[^"]*"`,
					"g",
				),
				"",
			);
		const extra = nativeOptionAttributes(attrs as Record<string, string>)
			.replace(/\r/g, "&#13;")
			.replace(/\n/g, "&#10;")
			.replace(/\t/g, "&#9;");
		return result.replace(/(\/?>)$/, `${extra}$1`);
	});
}

/** Keep CR/LF/tab attribute values intact across HTML serialization and reparsing. */
export function escapeAttributeWhitespace(html: string): string {
	return openingTags(html, (tag) =>
		tag.replace(
			/="([^"]*)"/g,
			(_, value: string) =>
				`="${value.replace(/\r/g, "&#13;").replace(/\n/g, "&#10;").replace(/\t/g, "&#9;")}"`,
		),
	);
}
