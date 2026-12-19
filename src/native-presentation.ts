import { validImageTransform } from "./image-transform.js";
import { applyNativeAttributes } from "./native-attributes.js";

/** Explicit native-markup presentation options; no defaults for ordinary content. */
const escapeHtml = (value: string) =>
	value
		.replaceAll("&", "&amp;")
		.replaceAll('"', "&quot;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;");
const decode = (value: string) =>
	value.replace(
		/&(quot|amp|lt|gt|#39);/g,
		(_all, key: string) =>
			({ quot: '"', amp: "&", lt: "<", gt: ">", "#39": "'" })[key as "amp"],
	);
/** Recognized list presentation options. */
export const listOptionNames = [
	"list-label",
	"list-start",
	"list-itemsep",
	"list-topsep",
	"list-leftmargin",
	"list-resume",
	"list-item-labels",
	"list-item-markup",
	"list-item-html",
];
/** Recognized image presentation options. */
export const imageOptionNames = [
	"image-angle",
	"image-scale",
	"image-trim",
	"image-clip",
	"image-fit",
	"image-origin",
	"image-transform",
	"image-attributes",
];
/** Serialize presentation options as HTML attributes. */
export function nativeOptionAttributes(
	options: Record<string, string>,
): string {
	return Object.entries(options)
		.map(([name, value]) => ` ${name}="${escapeHtml(value)}"`)
		.join("");
}
function length(value: string): boolean {
	return /^(?:0|\d+(?:\.\d+)?(?:px|pt|em|rem|ex|cm|mm|in))$/.test(value);
}
/** Convert image options into CSS declarations. */
export function imageOptionStyles(options: Record<string, string>): string {
	const parts: string[] = [];
	if (options["image-transform"]) {
		const value = options["image-transform"];
		if (!validImageTransform(value))
			throw new SyntaxError("Invalid image-transform");
		if (options["image-scale"] || options["image-angle"])
			throw new SyntaxError(
				"image-transform cannot be combined with image-scale or image-angle",
			);
		parts.push(`transform:${value}`);
	}
	const scale = options["image-scale"];
	const angle = options["image-angle"];
	for (const value of [scale, angle])
		if (value && !/^-?\d+(?:\.\d+)?$/.test(value))
			throw new SyntaxError("Invalid image transform");
	if (scale && Number(scale) <= 0)
		throw new SyntaxError("Image scale must be positive");
	if (scale || angle)
		parts.push(
			`transform:${scale ? `scale(${scale})` : ""}${scale && angle ? " " : ""}${angle ? `rotate(${-Number(angle)}deg)` : ""}`,
		);
	if (options["image-fit"]) {
		if (options["image-fit"] !== "contain")
			throw new SyntaxError("Invalid image-fit");
		parts.push("object-fit:contain");
	}
	if (options["image-origin"]) {
		const origin = options["image-origin"];
		if (
			!/^(?:(?:left|center|right|top|bottom|0|\d+(?:\.\d+)?(?:%|px|pt|em|rem))(?:\s+|$)){1,2}$/.test(
				origin,
			)
		)
			throw new SyntaxError("Invalid image-origin");
		parts.push(`transform-origin:${origin}`);
	}
	const trim = options["image-trim"]?.trim().split(/\s+/);
	if (trim && (trim.length !== 4 || trim.some((value) => !length(value))))
		throw new SyntaxError("image-trim expects left bottom right top lengths");
	if (
		options["image-clip"] &&
		!["true", "false"].includes(options["image-clip"])
	)
		throw new SyntaxError("Invalid image-clip");
	if (trim && options["image-clip"] === "true")
		parts.push(`clip-path:inset(${trim[3]} ${trim[2]} ${trim[1]} ${trim[0]})`);
	return parts.join(";");
}
function counter(n: number, type: string): string {
	if (type === "1") return String(n);
	if (type.toLowerCase() === "a") {
		let result = "";
		for (let x = n; x > 0; x = Math.floor((x - 1) / 26))
			result = String.fromCharCode(97 + ((x - 1) % 26)) + result;
		return type === "A" ? result.toUpperCase() : result;
	}
	let result = "";
	let x = n;
	for (const [number, text] of [
		[1000, "M"],
		[900, "CM"],
		[500, "D"],
		[400, "CD"],
		[100, "C"],
		[90, "XC"],
		[50, "L"],
		[40, "XL"],
		[10, "X"],
		[9, "IX"],
		[5, "V"],
		[4, "IV"],
		[1, "I"],
	] as const)
		while (x >= number) {
			result += text;
			x -= number;
		}
	return type === "i" ? result.toLowerCase() : result;
}
/** Consume TP options on generated HTML; keep metadata for lossless re-export. */
export function applyNativePresentation(
	html: string,
	renderInline?: (source: string) => string,
): string {
	const stack: {
		tag: string;
		options: Record<string, string>;
		count: number;
		depth: number;
		index: number;
		labels: (string | null)[];
	}[] = [];
	const resumed = new Map<string, number>();
	return html.replace(
		/<!--[\s\S]*?-->|<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>|<[^>]+>/gi,
		(originalTag) => {
			let tag = originalTag;
			const name = /^<\/?([\w-]+)/.exec(tag)?.[1]?.toLowerCase();
			if (!name) return tag;
			const read = (key: string) =>
				new RegExp(`\\s${key}="([^"]*)"`).exec(tag)?.[1];
			const options: Record<string, string> = {};
			for (const key of name === "img" ? imageOptionNames : listOptionNames) {
				const value = read(key);
				if (value !== undefined) options[key] = decode(value);
			}
			const clean = () => {
				for (const key of Object.keys(options))
					tag = tag.replace(new RegExp(`\\s${key}="[^"]*"`), "");
			};
			const styled = (css: string) =>
				/\sstyle="/.test(tag)
					? tag.replace(/\sstyle="/, ` style="${escapeHtml(css)};`)
					: tag.replace(/>$/, ` style="${escapeHtml(css)}">`);
			if (name === "img" && Object.keys(options).length) {
				clean();
				const css = imageOptionStyles(options);
				tag = css ? styled(css) : tag;
				return options["image-attributes"]
					? applyNativeAttributes(
							tag.replace(
								/\/?>$/,
								`${nativeOptionAttributes({ "tp-attributes": options["image-attributes"] })}>`,
							),
						)
					: tag;
			}
			if (name === "ol" || name === "ul") {
				if (tag.startsWith("</")) {
					const item = stack.pop();
					if (item) resumed.set(`${item.tag}/${item.depth}`, item.count);
					return tag;
				}
				const depth = stack.filter((item) => item.tag === name).length;
				let start = Number(options["list-start"] || read("start") || 1);
				if (!Number.isSafeInteger(start) || start < 1 || start > 100000)
					throw new SyntaxError("Invalid list-start");
				if (
					options["list-resume"] &&
					!["true", "false"].includes(options["list-resume"])
				)
					throw new SyntaxError("Invalid list-resume");
				if (options["list-resume"] === "true")
					start = (resumed.get(`${name}/${depth}`) ?? start - 1) + 1;
				const labels: (string | null)[] = [];
				const labelSource =
					options["list-item-html"] ??
					options["list-item-markup"] ??
					options["list-item-labels"];
				if (labelSource) {
					for (const entry of labelSource.split(";")) {
						const match = /^\s*([1-9][0-9]*)=(.*)$/.exec(entry);
						if (!match || Number(match[1]) > 100000)
							throw new SyntaxError("Invalid list-item-labels");
						const index = Number(match[1]) - 1;
						if (labels[index] !== undefined)
							throw new SyntaxError("Duplicate item label");
						labels[index] = decodeURIComponent(match[2] || "");
					}
				}
				const item = {
					tag: name,
					options,
					count: start - 1,
					depth,
					index: 0,
					labels,
				};
				stack.push(item);
				if (!Object.hasOwn(options, "list-label")) {
					clean();
					return tag.replace(
						/>$/,
						`${nativeOptionAttributes(Object.fromEntries(Object.entries(options).map(([key, value]) => [`data-tp-${key}`, value])))}>`,
					);
				}
				for (const key of ["list-itemsep", "list-topsep", "list-leftmargin"])
					if (options[key] && !length(options[key]))
						throw new SyntaxError(`Invalid ${key}`);
				if (/@(?![1aAiI@])/.test(options["list-label"] || ""))
					throw new SyntaxError("Invalid list-label placeholder");
				clean();
				options["list-start"] = String(start);
				tag = tag.replace(
					/>$/,
					`${nativeOptionAttributes(Object.fromEntries(Object.entries(options).map(([key, value]) => [`data-tp-${key}`, value])))}>`,
				);
				return styled(
					`list-style:none;padding-left:${options["list-leftmargin"] || "1.8em"};margin-block:${options["list-topsep"] || "0.5em"}`,
				);
			}
			if (name === "li" && !tag.startsWith("</")) {
				const item = stack.at(-1);
				if (!item) return tag;
				item.count++;
				const override = item.labels[item.index++];
				if (!Object.hasOwn(item.options, "list-label")) {
					if (override === undefined || override === null) return tag;
					const label = item.options["list-item-html"]
						? override
						: item.options["list-item-markup"] && renderInline
							? renderInline(override)
							: escapeHtml(override);
					return `${styled("list-style:none")}<span data-tp-list-override="">${label}</span> `;
				}
				const label =
					override ??
					(item.options["list-label"] || "").replace(
						/@([1aAiI@])/g,
						(_all, type: string) =>
							type === "@" ? "@" : counter(item.count, type),
					);
				return `${styled(
					`position:relative;margin-block:${item.options["list-itemsep"] || "0.25em"}`,
				)}<span data-tp-list-marker${override !== undefined && override !== null ? ' data-tp-list-override=""' : ""} style="position:absolute;right:100%;padding-right:0.5em;white-space:nowrap">${override !== undefined && override !== null && item.options["list-item-html"] ? label : override !== undefined && override !== null && item.options["list-item-markup"] && renderInline ? renderInline(label) : escapeHtml(label)}</span>`;
			}
			return tag;
		},
	);
}

/** Restore explicit trailing whitespace lost by a native block delimiter. */
export function restoreLiteralTail(
	source: string,
	option: string | undefined,
): string {
	if (option === undefined) return source;
	const tail = option === "-" ? "" : decodeURIComponent(option);
	if (/[^ \t\r\n]/.test(tail)) throw new SyntaxError("Invalid literal-tail");
	return source.replace(/[ \t\r\n]*$/, "") + tail;
}
