import { nativeOptionAttributes } from "./native-presentation.js";
/** Grouping and presentation metadata for a native figure. */
export interface NativeFigureLayout {
	/** Position of the figure in the group. */
	index: number;
	/** Positions of elements whose wrappers should be removed. */
	unwrap?: number[];
	/** Number of grouped items. */
	count: number;
	/** Whether the source includes a caption. */
	captionPresent?: boolean;
	/** Whether the figure appears inline. */
	inline?: boolean;
	/** Attributes for the figure element. */
	attributes?: Record<string, string>;
	/** Attributes for the caption element. */
	caption?: Record<string, string>;
}
/** Metadata describes grouping only; the content remains ordinary native markup. */
export function readFigureLayout(source: string): NativeFigureLayout {
	const [range, ...entries] = source.split(";");
	const match = /^(\d+):(\d+):(inline|blocks)$/.exec(range || "");
	if (!match) throw new SyntaxError("Invalid figure-layout");
	const value: NativeFigureLayout = {
		index: Number(match[1]),
		count: Number(match[2]),
		inline: match[3] === "inline",
		attributes: {},
		caption: {},
	};
	for (const entry of entries) {
		if (entry === "caption-present=true") {
			value.captionPresent = true;
			continue;
		}
		if (entry.startsWith("unwrap=")) {
			value.unwrap = entry.slice(7).split(",").map(Number);
			if (value.unwrap.some((index) => !Number.isInteger(index) || index < 0))
				throw new SyntaxError("Invalid figure unwrap index");
			continue;
		}
		const option = /^(figure|caption)\.([^=]+)=(.*)$/.exec(entry);
		if (!option) throw new SyntaxError("Invalid figure-layout attribute");
		const attributes =
			option[1] === "figure" ? value.attributes : value.caption;
		if (attributes)
			attributes[option[2] || ""] = decodeURIComponent(option[3] || "");
	}
	if (
		!Number.isInteger(value.index) ||
		value.index < 0 ||
		!Number.isInteger(value.count) ||
		value.count < 0
	)
		throw new SyntaxError("Invalid figure-layout");
	for (const attrs of [value.attributes, value.caption])
		if (
			attrs &&
			Object.entries(attrs).some(
				([key, v]) =>
					!/^[a-zA-Z_:][\w:.-]*$/.test(key) || typeof v !== "string",
			)
		)
			throw new SyntaxError("Invalid figure attributes");
	return value;
}
/** Split generated HTML at element boundaries, respecting void and raw-text elements. */
export function splitNativeBlocks(html: string): string[] {
	const parts: string[] = [];
	let depth = 0,
		begin = 0;
	const tags =
		/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<\/?[a-zA-Z][^>"']*(?:(?:"[^"]*"|'[^']*')[^>"']*)*>/gi;
	for (const match of html.matchAll(tags)) {
		const tag = match[0];
		if (tag.startsWith("<!--")) continue;
		const name = /^<\/?([\w-]+)/.exec(tag)?.[1]?.toLowerCase();
		if (tag.startsWith("</")) depth--;
		else if (
			!match[1] &&
			!/\/>$/.test(tag) &&
			!/^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/.test(
				name || "",
			)
		)
			depth++;
		if (depth === 0) {
			parts.push(html.slice(begin, match.index + tag.length).trim());
			begin = match.index + tag.length;
		}
	}
	if (depth || html.slice(begin).trim())
		throw new SyntaxError("Invalid figure body");
	return parts;
}
/** Build HTML for a native figure using its layout metadata. */
export function nativeFigureHtml(html: string, source: string): string {
	const layout = readFigureLayout(source);
	const parts = splitNativeBlocks(html);
	if (layout.index + layout.count > parts.length)
		throw new SyntaxError("Invalid figure caption range");
	for (const index of layout.unwrap || []) {
		if (index >= parts.length || !/^<p>/.test(parts[index] || ""))
			throw new SyntaxError("Invalid unwrapped figure paragraph");
		parts[index] = (parts[index] || "").replace(/^<p>([\s\S]*)<\/p>$/, "$1");
	}
	let caption = parts
		.slice(layout.index, layout.index + layout.count)
		.join("\n");
	if (layout.inline) caption = caption.replace(/^<p>([\s\S]*)<\/p>$/, "$1");
	if (layout.count || layout.captionPresent)
		parts.splice(
			layout.index,
			layout.count,
			`<figcaption${nativeOptionAttributes(layout.caption || {})}>${caption}</figcaption>`,
		);
	return `<figure${nativeOptionAttributes(layout.attributes || {})}>${parts.map((part) => part.replace(/^<p>\s*(<img\b[^>]*>)\s*<\/p>$/, "$1")).join("\n")}</figure>`;
}
