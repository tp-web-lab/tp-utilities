/** @module html */

/** Encode plain text for an HTML text node. Quotes remain readable. */
export function escapeHtmlText(value: string): string {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;");
}

/** Encode a value for a double-quoted HTML attribute. */
export function escapeHtmlAttribute(value: string): string {
	return escapeHtmlText(value).replaceAll('"', "&quot;");
}

/** Encode plain text including both kinds of quotes for HTML interpolation. */
export function escapeHtml(value: string): string {
	return escapeHtmlAttribute(value).replaceAll("'", "&#39;");
}
