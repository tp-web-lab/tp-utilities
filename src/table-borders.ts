/** Explicit author borders on native tables. Coordinates include header rows. */
export function tableCellBorders(value: string): Map<string, string> {
	const result = new Map<string, string>();
	const seen = new Set<string>();
	for (const entry of value.split(";")) {
		const match =
			/^\s*([1-9]\d*),([1-9]\d*)\/(border(?:-(?:top|right|bottom|left))?(?:-(?:width|style|color))?)\s*=\s*(.*?)\s*$/.exec(
				entry,
			);
		if (!match) throw new SyntaxError("Invalid cell-borders entry");
		const [, row, column, property, css] = match;
		if (!css || !validBorderValue(css))
			throw new SyntaxError("Invalid cell-borders value");
		const key = `${row},${column}`;
		const id = `${key}/${property}`;
		if (seen.has(id)) throw new SyntaxError("Duplicate cell border");
		seen.add(id);
		result.set(key, `${result.get(key) || ""}${property}:${css};`);
	}
	return result;
}
function validBorderValue(value: string): boolean {
	// Restricted CSS grammar: no URLs, markup, arbitrary functions or declarations.
	const color =
		"(?:#[0-9a-fA-F]{3,8}|[a-zA-Z]+|var\\(--[a-zA-Z0-9_-]+\\)|(?:rgb|rgba|hsl|hsla)\\([0-9.,% /+-]+\\))";
	const length =
		"(?:0|(?:[0-9]+(?:\\.[0-9]+)?|\\.[0-9]+)(?:px|pt|em|rem|ex|cm|mm|in)|thin|medium|thick)";
	return new RegExp(
		`^(?:${color}|${length})(?: +(?:${color}|${length})){0,11}$`,
	).test(value);
}
/** Adapter for applying borders to a cell that may span rows or columns. */
export interface BorderCell {
	/** Number of occupied rows. */
	rowspan: number;
	/** Number of occupied columns. */
	colspan: number;
	/** Apply the computed borders to this cell. */
	apply: (style: string) => void;
}
/** Apply logical coordinates, rejecting nonexistent and covered cells. */
export function applyCellBorders(value: string, rows: BorderCell[][]): void {
	const borders = tableCellBorders(value);
	const occupied = new Set<string>();
	rows.forEach((cells, index) => {
		const row = index + 1;
		let column = 1;
		for (const cell of cells) {
			while (occupied.has(`${row},${column}`)) column++;
			const key = `${row},${column}`;
			const style = borders.get(key);
			if (style) {
				cell.apply(style);
				borders.delete(key);
			}
			for (let y = row; y < row + cell.rowspan; y++)
				for (let x = column; x < column + cell.colspan; x++)
					occupied.add(`${y},${x}`);
			column += cell.colspan;
		}
	});
	if (borders.size)
		throw new SyntaxError("cell-borders must address an existing cell origin");
}
/** Process generated HTML, preserving nested tables and literal code content. */
export function applyTableBorders(html: string): string {
	const parts = html.split(
		/(<!--[\s\S]*?-->|<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>|<[^>]+>)/gi,
	);
	const stack: { value: string; rows: BorderCell[][] }[] = [];
	parts.forEach((part, index) => {
		if (/^<table\b/i.test(part)) {
			const value = /\sdata-tp-cell-borders="([^"]*)"/.exec(part)?.[1] || "";
			stack.push({ value, rows: [] });
			parts[index] = part.replace(/\sdata-tp-cell-borders="[^"]*"/, "");
		} else if (/^<\/table\s*>/i.test(part)) {
			const table = stack.pop();
			if (table?.value) applyCellBorders(table.value, table.rows);
		} else {
			const table = stack.at(-1);
			if (!table) return;
			if (/^<tr\b/i.test(part)) table.rows.push([]);
			else if (/^<t[dh]\b/i.test(part)) {
				const span = (name: string) =>
					Number(new RegExp(`\\s${name}="([0-9]+)"`).exec(part)?.[1] || 1);
				table.rows.at(-1)?.push({
					rowspan: span("rowspan"),
					colspan: span("colspan"),
					apply: (style) => {
						parts[index] = /\sstyle="/.test(part)
							? part.replace(
									/\sstyle="([^"]*)"/,
									(_match, old: string) => ` style="${old};${style}"`,
								)
							: part.replace(/>$/, ` style="${style}">`);
					},
				});
			}
		}
	});
	return parts.join("");
}
