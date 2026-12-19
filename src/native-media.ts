import { splitNativeBlocks } from "./native-figure.js";
/** Semantic media options shared by the TP markup parsers. */
export const mediaOptionNames = [
	"src",
	"controls",
	"autoplay",
	"loop",
	"muted",
	"preload",
	"poster",
	"aria-label",
	"width",
	"height",
	"id",
	"sources",
	"tracks",
	"fallback-inline",
	"children-order",
	"fallback-unwrap",
	"tp-attributes",
];
const escapeHtml = (value: string) =>
	value
		.replaceAll("&", "&amp;")
		.replaceAll('"', "&quot;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll("\n", "&#10;")
		.replaceAll("\r", "&#13;")
		.replaceAll("\t", "&#9;");
/** Render a native media element with the supplied presentation options. */
export function nativeMediaHtml(
	kind: string,
	options: Record<string, string>,
	fallback = "",
): string {
	if (!["audio", "video"].includes(kind))
		throw new SyntaxError("Media kind must be audio or video");
	const attrs: Record<string, string> = {};
	for (const [name, value] of Object.entries(options)) {
		if (!mediaOptionNames.includes(name))
			throw new SyntaxError(`Unknown media option: ${name}`);
		if (
			[
				"sources",
				"tracks",
				"fallback-inline",
				"children-order",
				"fallback-unwrap",
			].includes(name)
		)
			continue;
		if (["controls", "autoplay", "loop", "muted"].includes(name)) {
			if (!["", "true", "false"].includes(value))
				throw new SyntaxError(`Invalid media boolean: ${name}`);
			if (value !== "false") attrs[name] = "";
		} else if (value) attrs[name] = value;
	}
	if (attrs.preload && !["none", "metadata", "auto"].includes(attrs.preload))
		throw new SyntaxError("Invalid media preload");
	const serial = (attributes: Record<string, string>) =>
		Object.entries(attributes)
			.map(([key, value]) => ` ${key}="${escapeHtml(value)}"`)
			.join("");
	const children = ["sources", "tracks"]
		.map((key) => {
			if (!options[key]) return "";
			const items: unknown = JSON.parse(options[key]);
			if (!Array.isArray(items))
				throw new SyntaxError(`${key} must be a JSON array`);
			return items
				.map((item) => {
					if (!item || typeof item !== "object" || Array.isArray(item))
						throw new SyntaxError(`Invalid ${key} entry`);

					const values: Record<string, string> = {};
					for (const [name, value] of Object.entries(item)) {
						if (
							!/^[a-zA-Z_:][\w:.-]*$/.test(name) ||
							(typeof value !== "string" &&
								!(name === "default" && typeof value === "boolean"))
						)
							throw new SyntaxError(`Invalid ${key} attribute`);
						if (name === "default") {
							if (value === true || value === "true" || value === "")
								values.default = "";
							else if (value !== false && value !== "false")
								throw new SyntaxError("Invalid track default");
						} else values[name] = String(value);
					}
					if (!values.src) throw new SyntaxError(`Missing ${key} URL`);
					if (
						key === "tracks" &&
						values.kind &&
						![
							"subtitles",
							"captions",
							"descriptions",
							"chapters",
							"metadata",
						].includes(values.kind)
					)
						throw new SyntaxError("Invalid track kind");
					return `<${key === "sources" ? "source" : "track"}${serial(values)}>`;
				})
				.join("");
		})
		.join("");
	if (options["fallback-inline"] === "true")
		fallback = fallback.trim().replace(/^<p>([\s\S]*)<\/p>$/, "$1");
	if (options["children-order"])
		attrs["data-tp-children-order"] = options["children-order"];
	if (options["fallback-unwrap"])
		attrs["data-tp-fallback-unwrap"] = options["fallback-unwrap"];
	const result = `<${kind}${serial(attrs)}>${children}${fallback}</${kind}>`;
	return fallback || !options["children-order"]?.includes("b")
		? restoreNativeMediaOrder(result)
		: result;
}
/** Expand native syntax placeholders, without adding presentation defaults. */
export function applyNativeMedia(html: string): string {
	const decode = (value: string) =>
		value.replace(
			/&(quot|#39|amp|lt|gt);/g,
			(_all, key: string) =>
				({ quot: '"', "#39": "'", amp: "&", lt: "<", gt: ">" })[key as "amp"],
		);
	return html.replace(
		/<(?:img|tp-native-media)\b([^>]*?)(?:\/>|>)(?:<\/tp-native-media>)?/g,
		(all, raw: string) => {
			const attrs = Object.fromEntries(
				[...raw.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [
					m[1],
					decode(m[2] || ""),
				]),
			);
			const kind = attrs.media;
			if (!kind) return all;
			const options: Record<string, string> = {};
			for (const [name, value] of Object.entries(attrs)) {
				if (name === "media" || name === "alt") continue;
				const key = name.replace(/^media-/, "");
				if (key !== "src" || value !== "tp-media-sources") options[key] = value;
			}
			if (attrs.alt && !options["aria-label"])
				options["aria-label"] = attrs.alt;
			return nativeMediaHtml(kind, options);
		},
	);
}

/** Restore source, track and native fallback groups after their content has rendered. */
export function restoreNativeMediaOrder(html: string): string {
	return html.replace(
		/<(audio|video)\b([^>]*data-tp-children-order="([^"]*)"[^>]*)>([\s\S]*?)<\/\1>/g,
		(_all, kind: string, raw: string, order: string, body: string) => {
			const groups: Record<string, string[]> = { s: [], t: [], b: [] };
			for (const part of splitNativeBlocks(body))
				groups[
					/^<source\b/.test(part) ? "s" : /^<track\b/.test(part) ? "t" : "b"
				]?.push(part);
			const unwrap =
				/data-tp-fallback-unwrap="([^"]*)"/
					.exec(raw)?.[1]
					?.split(",")
					.map(Number) || [];
			for (const index of unwrap) {
				if (!/^<p>/.test(groups.b?.[index] || ""))
					throw new SyntaxError("Invalid media fallback unwrap");
				groups.b[index] = (groups.b[index] || "").replace(
					/^<p>([\s\S]*)<\/p>$/,
					"$1",
				);
			}
			const keys = order.split(",");
			if (
				new Set(keys).size !== keys.length ||
				keys.length !==
					Object.values(groups).reduce((n, items) => n + items.length, 0)
			)
				throw new SyntaxError("Invalid media children order");
			const content = keys
				.map((key) => {
					const match = /^([stb])(\d+)$/.exec(key);
					const value = match && groups[match[1] || ""]?.[Number(match[2])];
					if (value === undefined || value === null)
						throw new SyntaxError("Invalid media child index");
					return value;
				})
				.join("");
			return `<${kind}${raw.replace(/ data-tp-(?:children-order|fallback-unwrap)="[^"]*"/g, "")}>${content}</${kind}>`;
		},
	);
}
