/** Balanced, restricted CSS transform grammar; expressions stay authored, never evaluated. */
export function validImageTransform(value: string): boolean {
	const number = "[-+]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][-+]?\\d+)?";
	const scalar = new RegExp(`^${number}$`),
		angle = new RegExp(`^(?:0|${number}(?:deg|grad|rad|turn))$`),
		length = new RegExp(
			`^(?:0|${number}(?:%|px|pt|em|rem|ex|cm|mm|in|vw|vh|vmin|vmax))$`,
		);
	const split = (text: string, spaces = false) => {
		const out: string[] = [];
		let depth = 0,
			start = 0;
		for (let i = 0; i < text.length; i++) {
			const c = text[i];
			if (c === "(") depth++;
			if (c === ")") depth--;
			if (depth < 0) return [];
			if (depth === 0 && (c === "," || (spaces && /\s/.test(c || "")))) {
				if (i > start) out.push(text.slice(start, i).trim());
				else if (c === ",") return [];
				start = i + 1;
			}
		}
		if (depth !== 0) return [];
		if (start < text.length) out.push(text.slice(start).trim());
		return out;
	};
	const expression = (text: string): boolean => {
		const match = /^(calc|min|max|clamp|var)\(([\s\S]*)\)$/.exec(text);
		if (!match) return false;
		const body = match[2] || "";
		if (match[1] === "var") {
			const args = split(body);
			return (
				args.length >= 1 &&
				args.length <= 2 &&
				/^--[a-zA-Z_][\w-]*$/.test(args[0] || "") &&
				(!args[1] ||
					scalar.test(args[1]) ||
					angle.test(args[1]) ||
					length.test(args[1]) ||
					expression(args[1]))
			);
		}
		const argumentsList = split(body);
		if (
			!argumentsList.length ||
			body.trim().endsWith(",") ||
			(match[1] === "calc" && argumentsList.length !== 1) ||
			(match[1] === "clamp" && argumentsList.length !== 3)
		)
			return false;
		const remaining = body;
		let reduced = "";
		for (let i = 0; i < remaining.length; ) {
			const nested = /^(?:var|calc|min|max|clamp)\(/.exec(remaining.slice(i));
			if (!nested) {
				reduced += remaining[i++];
				continue;
			}
			let depth = 1,
				j = i + nested[0].length;
			while (j < remaining.length && depth) {
				if (remaining[j] === "(") depth++;
				if (remaining[j] === ")") depth--;
				j++;
			}
			if (depth || !expression(remaining.slice(i, j))) return false;
			reduced += "1";
			i = j;
		}
		return (
			/^[\d.eE+*/%(),\s-]*(?:(?:px|pt|em|rem|ex|cm|mm|in|vw|vh|vmin|vmax|deg|grad|rad|turn)[\d.eE+*/%(),\s-]*)*$/.test(
				reduced,
			) && /\d/.test(reduced)
		);
	};
	let cursor = 0,
		count = 0;
	while (cursor < value.length) {
		while (/\s/.test(value[cursor] || "") && cursor < value.length) cursor++;
		if (cursor === value.length) break;
		const match =
			/^(matrix3d|matrix|translate3d|translate[XYZ]?|scale3d|scale[XYZ]?|rotate3d|rotate[XYZ]?|skew[XY]?|perspective)\(/.exec(
				value.slice(cursor),
			);
		if (!match) return false;
		let depth = 1,
			end = cursor + match[0].length;
		const start = end;
		while (end < value.length && depth) {
			if (value[end] === "(") depth++;
			if (value[end] === ")") depth--;
			end++;
		}
		if (depth) return false;
		const args = split(value.slice(start, end - 1), true),
			name = match[1] || "";
		const counts =
			name === "matrix3d"
				? [16]
				: name === "matrix"
					? [6]
					: name === "rotate3d"
						? [4]
						: name.endsWith("3d")
							? [3]
							: ["scale", "translate", "skew"].includes(name)
								? [1, 2]
								: [1];
		if (!counts.includes(args.length)) return false;
		if (
			args.some((arg, i) => {
				const type =
					name.startsWith("matrix") ||
					name.startsWith("scale") ||
					(name === "rotate3d" && i < 3)
						? scalar
						: name.startsWith("rotate") || name.startsWith("skew")
							? angle
							: length;
				return !type.test(arg) && !expression(arg);
			})
		)
			return false;
		cursor = end;
		count++;
	}
	return count > 0;
}
