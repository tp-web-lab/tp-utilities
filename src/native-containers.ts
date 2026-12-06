import { nativeFigureHtml } from "./native-figure.js";
import { nativeMediaHtml, restoreNativeMediaOrder } from "./native-media.js";

const decode = (text: string) =>
	text.replace(
		/&(quot|amp|lt|gt|#39);/g,
		(_, key: string) =>
			({ quot: '"', amp: "&", lt: "<", gt: ">", "#39": "'" })[key] || "",
	);
/** Expand explicitly requested semantic containers after their native children render. */
export function applyNativeContainers(html: string): string {
	const opening = /<(blockquote|tp-native-figure|tp-native-media)\b([^>]*)>/g;
	for (const match of html.matchAll(opening)) {
		const attrs = Object.fromEntries(
			[...(match[2] || "").matchAll(/([\w-]+)="([^"]*)"/g)].map((item) => [
				item[1] || "",
				decode(item[2] || ""),
			]),
		);
		if (
			!attrs["figure-layout"] &&
			!attrs["media-container"] &&
			match[1] !== "tp-native-media"
		)
			continue;
		const pattern = new RegExp(`<\\/?${match[1]}\\b[^>]*>`, "g");
		pattern.lastIndex = match.index + match[0].length;
		let depth = 1,
			end: RegExpExecArray | null = pattern.exec(html);
		while (end) {
			depth += end[0].startsWith("</") ? -1 : 1;
			if (!depth) break;
			end = pattern.exec(html);
		}
		if (!end) throw new SyntaxError("Unclosed native container");
		const content = applyNativeContainers(
			html.slice(match.index + match[0].length, end.index),
		);
		let rendered: string;
		if (attrs["figure-layout"])
			rendered = nativeFigureHtml(content, attrs["figure-layout"]);
		else if (attrs["media-container"]) {
			const media =
				/^\s*(?:<p>)?(<(audio|video)\b[^>]*>)([\s\S]*?)<\/\2>(?:<\/p>)?/.exec(
					content,
				);
			if (!media)
				throw new SyntaxError("Media container requires a native media first");
			let fallback = content.slice(media[0].length);
			if (attrs["media-container"] === "inline")
				fallback = fallback.trim().replace(/^<p>([\s\S]*)<\/p>$/, "$1");
			rendered = restoreNativeMediaOrder(
				`${media[1]}${media[3]}${fallback}</${media[2]}>`,
			);
		} else {
			const { media, ...options } = attrs;
			rendered = nativeMediaHtml(media || "", options, content);
		}
		return applyNativeContainers(
			html.slice(0, match.index) +
				rendered +
				html.slice(end.index + end[0].length),
		);
	}
	return html;
}
