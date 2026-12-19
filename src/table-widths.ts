/** Explicit table dimensions shared by the markup parsers; no default presentation. */
export function tableWidthSpec(value: string): string[] {
	const widths = value.trim().split(/[ ,]+/);
	if (
		!widths.length ||
		widths.some(
			(width) =>
				!/^(?:auto|(?:[1-9]\d*(?:\.\d+)?|0?\.\d+)?\*|(?:\d+(?:\.\d+)?)(?:px|pt|em|rem|ex|cm|mm|in|%))$/.test(
					width,
				),
		)
	)
		throw new SyntaxError("Invalid column-widths");
	return widths;
}
/** Resolve weighted widths against the space left by fixed columns. */
export function columnWidthStyles(widths: string[]): string[] {
	const flexible = widths.map((width) =>
		width.endsWith("*") ? Number(width.slice(0, -1) || 1) : 0,
	);
	const total = flexible.reduce((a, b) => a + b, 0);
	const fixed = widths.filter(
		(width) => width !== "auto" && !width.endsWith("*"),
	);
	return widths.map((width, index) =>
		flexible[index]
			? `calc((100%${fixed.map((value) => ` - ${value}`).join("")}) * ${flexible[index]} / ${total})`
			: width,
	);
}
/** Build table styles and column markup from a width specification. */
export function tableWidthMarkup(
	value: string,
	width = "",
	layout = "",
): {
	/** CSS declarations for the table style attribute. */
	style: string;
	/** Column group markup. */
	columns: string;
} {
	const widths = tableWidthSpec(value);
	if (
		width &&
		!/^(?:auto|\d+(?:\.\d+)?(?:px|pt|em|rem|ex|cm|mm|in|%))$/.test(width)
	)
		throw new SyntaxError("Invalid table-width");
	if (layout && !["auto", "fixed"].includes(layout))
		throw new SyntaxError("Invalid table-layout");
	const styles = columnWidthStyles(widths);
	const resolved =
		width || (widths.some((value) => value.endsWith("*")) ? "100%" : "");
	return {
		style: `${resolved ? `width:${resolved};` : ""}${layout ? `table-layout:${layout};` : ""}`,
		columns: `<colgroup>${widths.map((value, index) => `<col data-tp-column-width="${value}" style="width:${styles[index]}">`).join("")}</colgroup>`,
	};
}
/** Apply only explicit, validated attributes on table openings. */
export function applyTableWidths(html: string): string {
	return html.replace(
		/<table\b([^>]*)>(\s*<caption\b[^>]*>[\s\S]*?<\/caption>)?\s*(?:<colgroup>[\s\S]*?<\/colgroup>)?/g,
		(original, attrs: string, caption = "") => {
			const read = (name: string) =>
				new RegExp(`(?:^|\\s)(?:data-tp-)?${name}="([^"]*)"`).exec(
					attrs,
				)?.[1] || "";
			const value = read("column-widths");
			if (!value) return original;
			const result = tableWidthMarkup(
				value,
				read("table-width"),
				read("table-layout"),
			);
			const clean = attrs.replace(
				/\s(?:data-tp-)?(?:column-widths|table-width|table-layout)="[^"]*"/g,
				"",
			);
			const combined = result.style
				? /\sstyle="/.test(clean)
					? clean.replace(/\sstyle="/, ` style="${result.style}`)
					: `${clean} style="${result.style}"`
				: clean;
			return `<table${combined}>${caption}${result.columns}`;
		},
	);
}
