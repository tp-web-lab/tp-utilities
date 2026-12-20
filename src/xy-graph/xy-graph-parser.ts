// xy-graph-parser.ts

import { evaluateMathExpression } from "./safe-math.js";
import type {
	AxisRange,
	LabeledExpression,
	LabeledParametricExpression,
	XYAnimationStep,
	XYFunctionGraph,
	XYGraphBase,
	XYGraphDiagram,
	XYLineStyle,
	XYParametricGraph,
	XYPoint,
	XYPolarGraph,
	XYVector,
} from "./xy-graph.types.js";

/**
 * Splits a comma-separated list while ignoring commas nested inside
 * parentheses.
 *
 * This is useful for numeric expressions such as:
 * - `min(0, PI), max(1, E)`
 * - `-PI, -PI/2, 0, PI/2, PI`
 */
function splitTopLevelCommaList(content: string): string[] {
	const items: string[] = [];
	let current = "";
	let parenthesisDepth = 0;

	for (const character of content) {
		if (character === "(" || character === "[") {
			parenthesisDepth += 1;
		} else if (character === ")" || character === "]") {
			parenthesisDepth -= 1;

			if (parenthesisDepth < 0) {
				throw new Error(`Parenthèse fermante inattendue : ${content}`);
			}
		}

		if (character === "," && parenthesisDepth === 0) {
			items.push(current.trim());
			current = "";
		} else {
			current += character;
		}
	}

	if (parenthesisDepth !== 0) {
		throw new Error(`Parenthèse non fermée : ${content}`);
	}

	items.push(current.trim());

	return items;
}

/**
 * Parses a scalar numeric value.
 *
 * The value may be either a plain number or a simple mathematical expression
 * supported by `safe-math`, for example:
 * - `1.5`
 * - `PI`
 * - `-PI/2`
 * - `2*PI`
 * - `sqrt(2)`
 */
function parseScalar(value: string): number {
	try {
		return evaluateMathExpression(value, {});
	} catch {
		throw new Error(`Expression numérique invalide : ${value}`);
	}
}

/**
 * Parses a numeric list.
 *
 * Supported examples:
 * - `[0, 1, 2]`
 * - `[-PI, -PI/2, 0, PI/2, PI]`
 * - `[sqrt(2), 2*PI]`
 */
function parseNumberList(value: string): number[] {
	const match = value.match(/\[(.*)\]/);

	if (!match) {
		throw new Error(`Liste numérique invalide : ${value}`);
	}

	const content = getCapture(match, 1).trim();

	if (content.length === 0) {
		throw new Error(`Liste numérique vide : ${value}`);
	}

	return splitTopLevelCommaList(content).map((item) => {
		if (item.length === 0) {
			throw new Error(`Expression numérique invalide : ${item}`);
		}

		return parseScalar(item);
	});
}

/**
 * Parses an axis range.
 *
 * Supported examples:
 * - `[0, 10]`
 * - `[0, 2*PI]`
 * - `[-PI/2, PI/2]`
 */
function parseRange(value: string): AxisRange {
	const match = value.match(/\[(.*)\]/);

	if (!match) {
		throw new Error(`Plage invalide : ${value}`);
	}

	const content = getCapture(match, 1).trim();
	const items = splitTopLevelCommaList(content);

	if (items.length !== 2 || items.some((item) => item.length === 0)) {
		throw new Error(`Plage invalide : ${value}`);
	}

	const start = items[0];
	const end = items[1];

	if (start === undefined || end === undefined) {
		throw new Error(`Plage invalide : ${value}`);
	}

	return [parseScalar(start), parseScalar(end)];
}

/**
 * Splits a point list into individual point entries.
 *
 * This helper reads top-level bracketed entries, for example:
 * - `["O", 0, 0]`
 * - `["A", PI/2, 1, 8, -8]`
 *
 * @param content - Point list content without the outer `points [...]` brackets.
 * @returns Point entry strings without their surrounding brackets.
 */
function splitPointEntries(content: string): string[] {
	const entries: string[] = [];
	let current = "";
	let bracketDepth = 0;
	let quoted = false;

	for (const character of content) {
		if (character === '"') quoted = !quoted;
		if (quoted || character === '"') {
			current += character;
			continue;
		}
		if (character === "[") {
			if (bracketDepth > 0) {
				current += character;
			}

			bracketDepth += 1;
			continue;
		}

		if (character === "]") {
			bracketDepth -= 1;

			if (bracketDepth < 0) {
				throw new Error(`Crochet fermant inattendu : ${content}`);
			}

			if (bracketDepth === 0) {
				entries.push(current.trim());
				current = "";
			} else {
				current += character;
			}

			continue;
		}

		if (bracketDepth === 0) {
			if (character.trim().length === 0 || character === ",") {
				continue;
			}

			throw new Error(`Liste de points invalide : ${content}`);
		}

		current += character;
	}

	if (bracketDepth !== 0) {
		throw new Error(`Crochet non fermé : ${content}`);
	}

	return entries;
}

/**
 * Parses a single point entry.
 *
 * Supported forms:
 * - `["label", x, y]`
 * - `["label", x, y, dx, dy]`
 *
 * Coordinates are mathematical values. Label offsets are SVG user-unit offsets
 * applied to the label position, not mathematical coordinates.
 *
 * @param entry - Point entry content without surrounding brackets.
 * @returns Parsed point.
 */
function parsePointEntry(entry: string): XYPoint {
	const match = entry.match(/^\s*"([^"]+)"\s*,\s*(.*)\s*$/);

	if (!match) {
		throw new Error(`Point invalide : [${entry}]`);
	}

	const label = getCapture(match, 1);
	const rest = getCapture(match, 2);
	const values = splitTopLevelCommaList(rest);

	if (values.length !== 2 && values.length !== 4) {
		throw new Error(`Point invalide : [${entry}]`);
	}

	if (values.some((value) => value.length === 0)) {
		throw new Error(`Point invalide : [${entry}]`);
	}

	const xExpression = values[0];
	const yExpression = values[1];
	const dxExpression = values[2];
	const dyExpression = values[3];

	if (xExpression === undefined || yExpression === undefined) {
		throw new Error(`Point invalide : [${entry}]`);
	}

	const point: XYPoint = {
		label,
		x: parseScalar(xExpression),
		y: parseScalar(yExpression),
	};

	if (dxExpression !== undefined && dyExpression !== undefined) {
		point.dx = parseScalar(dxExpression);
		point.dy = parseScalar(dyExpression);
	}

	return point;
}

/**
 * Parses a point list.
 *
 * Point coordinates and optional label offsets are scalar expressions evaluated
 * by `safe-math`.
 *
 * Supported examples:
 * - `points [["O", 0, 0]]`
 * - `points [["A", PI/2, 1], ["B", PI, 0]]`
 * - `points [["C", sqrt(2), -sqrt(2), 8, -8]]`
 */
function parsePointList(line: string): XYPoint[] {
	const match = line.match(/\[(.*)\]/);

	if (!match) {
		throw new Error(`Liste de points invalide : ${line}`);
	}

	const content = getCapture(match, 1).trim();

	if (content.length === 0) {
		return [];
	}

	const entries = splitPointEntries(content);

	if (entries.length === 0) {
		throw new Error(`Liste de points invalide : ${line}`);
	}

	return entries.map(parsePointEntry);
}

function parseLineStyle(value: string): XYLineStyle {
	if (
		value === "solid" ||
		value === "dashed" ||
		value === "dotted" ||
		value === "dash-dot"
	)
		return value;
	throw new Error(`Style de trait invalide : ${value}`);
}

/** Reads an origin, a displacement, and an optional stroke style. */
function parseVectorList(line: string): XYVector[] {
	const match = /^vectors\s*\[([\s\S]*)\]$/.exec(line);
	if (!match) throw new Error(`Liste de vecteurs invalide : ${line}`);
	return splitPointEntries(getCapture(match, 1)).map((entry) => {
		const match = /^"([^"]+)"\s*,\s*(.*)$/.exec(entry);
		if (!match) throw new Error(`Vecteur invalide : ${entry}`);
		const values = splitTopLevelCommaList(getCapture(match, 2));
		if (values.length !== 4 && values.length !== 5)
			throw new Error(`Vecteur invalide : ${entry}`);
		const [x, y, dx, dy] = values.slice(0, 4).map(parseScalar);
		if (
			x === undefined ||
			y === undefined ||
			dx === undefined ||
			dy === undefined ||
			![x, y, dx, dy, x + dx, y + dy].every(Number.isFinite)
		)
			throw new Error(`Vecteur invalide : ${entry}`);
		const style = values[4];
		const styleMatch =
			style === undefined ? undefined : /^"([^"]+)"$/.exec(style);
		if (style !== undefined && !styleMatch)
			throw new Error(`Style de trait invalide : ${style}`);
		return {
			label: getCapture(match, 1),
			x,
			y,
			dx,
			dy,
			...(styleMatch
				? { lineStyle: parseLineStyle(getCapture(styleMatch, 1)) }
				: {}),
		};
	});
}

function getCapture(match: readonly string[], index: number): string {
	const value = match[index];

	if (value === undefined) {
		throw new Error(`Capture manquante à l'index ${index}`);
	}

	return value;
}

/**
 * Parses a quoted value.
 *
 * Example:
 * - `title "My title"`
 */
function parseQuotedValue(line: string): string {
	const match = line.match(/"([^"]*)"/);

	if (!match) {
		throw new Error(`Chaîne invalide : ${line}`);
	}

	return getCapture(match, 1);
}

/** Reads quoted expressions and an optional final sampling interval. */
function parseFunctionEntry(entry: string): {
	values: string[];
	range?: AxisRange;
} {
	const values: string[] = [];
	let rest = entry.trim();
	while (rest.startsWith('"')) {
		const match = rest.match(/^"([^"]+)"\s*(?:,\s*|$)/);
		if (!match) throw new Error(`Fonction invalide : [${entry}]`);
		values.push(getCapture(match, 1));
		rest = rest.slice(match[0].length).trim();
		if (match[0].trim().endsWith(",") && rest.length === 0) {
			throw new Error(`Fonction invalide : [${entry}]`);
		}
	}
	if (rest.length === 0) return { values };
	if (!/^\[[^[\]]*\]$/.test(rest)) {
		throw new Error(`Intervalle de fonction invalide : ${rest}`);
	}
	const range = parseRange(rest);
	if (!range.every(Number.isFinite) || range[0] >= range[1]) {
		throw new Error(`Intervalle de fonction invalide : ${rest}`);
	}
	return { values, range };
}

/** Parses legacy expressions and labelled curves with optional [min, max]. */
function parseFunctionList(line: string): LabeledExpression[] {
	const match = line.match(/^functions\s*\[([\s\S]*)\]$/);
	if (!match) throw new Error(`Liste de fonctions invalide : ${line}`);
	const content = getCapture(match, 1).trim();
	if (content.startsWith("[")) {
		return splitPointEntries(content).map((entry) => {
			const { values, range } = parseFunctionEntry(entry);
			if (values.length !== 2 && values.length !== 3) {
				throw new Error(`Fonction invalide : [${entry}]`);
			}
			return {
				label: getCapture(values, 0),
				expression: getCapture(values, 1),
				...(values.length === 3
					? { lineStyle: parseLineStyle(getCapture(values, 2)) }
					: {}),
				...(range ? { range } : {}),
			};
		});
	}
	const { values, range } = parseFunctionEntry(content);
	if (content.length === 0) return [];
	if (!values.length || range) {
		throw new Error(`Liste de fonctions invalide : ${line}`);
	}
	return values.map((expression) => ({ label: expression, expression }));
}

/** Parses parametric curves with an optional final interval for t. */
function parseParametricFunctionList(
	line: string,
): LabeledParametricExpression[] {
	const match = line.match(/^functions\s*\[([\s\S]*)\]$/);
	if (!match)
		throw new Error(`Liste de fonctions paramétriques invalide : ${line}`);
	return splitPointEntries(getCapture(match, 1)).map((entry) => {
		const { values, range } = parseFunctionEntry(entry);
		const lineStyle =
			values.length === 4 ? parseLineStyle(values.pop() ?? "") : undefined;
		if (values.length !== 2 && values.length !== 3) {
			throw new Error(`Fonction paramétrique invalide : [${entry}]`);
		}
		const xExpression = getCapture(values, values.length - 2);
		const yExpression = getCapture(values, values.length - 1);
		return {
			label:
				values.length === 3
					? getCapture(values, 0)
					: `{ x=${xExpression}; y=${yExpression} }`,
			...(lineStyle ? { lineStyle } : {}),
			xExpression,
			yExpression,
			...(range ? { range } : {}),
		};
	});
}

/**
 * Merges multiline list blocks into single logical lines.
 *
 * This parser keeps a deliberately small block model. Only list-like
 * attributes whose value may span several lines are merged.
 *
 * Supported multiline attributes:
 * - `functions`
 * - `points`
 */
function mergeMultilineBlocks(source: string): string[] {
	const lines = source
		.split("\n")
		.map((line) => line.trim())
		.filter((line) => line.length > 0);

	const result: string[] = [];
	let buffer: string[] = [];
	let bracketDepth = 0;

	for (const line of lines) {
		const opens = [...line.matchAll(/\[/g)].length;
		const closes = [...line.matchAll(/\]/g)].length;

		if (
			buffer.length > 0 ||
			line.startsWith("functions") ||
			line.startsWith("points") ||
			line.startsWith("vectors") ||
			/^anim\s/.test(line)
		) {
			buffer.push(line);
			bracketDepth += opens - closes;

			if (bracketDepth === 0) {
				result.push(buffer.join(" "));
				buffer = [];
			}

			continue;
		}

		result.push(line);
	}

	if (buffer.length > 0) {
		throw new Error(`Bloc incomplet : ${buffer.join(" ")}`);
	}

	return result;
}

type NamedCurve = {
	kind: "xyFunctionGraph" | "xyPolarGraph" | "xyParametricGraph";
	value: LabeledExpression | LabeledParametricExpression;
};

/** Named curves keep expressions as text for the safe mathematical sampler. */
function parseNamedCurve(line: string): NamedCurve {
	const match =
		/^curve\s+([A-Za-z_]\w*)\s*=\s*(function|polar|parametric)\((.*)\)\s*(?:style\s*=\s*([\w-]+))?$/.exec(
			line,
		);
	if (!match) throw new Error(`Invalid curve declaration: ${line}`);
	const label = getCapture(match, 1);
	const curveType = getCapture(match, 2);
	const args = splitTopLevelCommaList(getCapture(match, 3));
	const parameter = args.shift();
	const expected = curveType === "function" ? "x" : "t";
	if (parameter !== expected)
		throw new Error(`Curve ${label} requires parameter ${expected}.`);
	let range: AxisRange | undefined;
	const last = args.at(-1);
	if (last && /^range\s*=/.test(last)) {
		args.pop();
		const value = last.replace(/^range\s*=\s*/, "");
		if (!/^\[[^[\]]*\]$/.test(value))
			throw new Error(`Invalid curve range: ${value}`);
		range = parseRange(value);
		if (!range.every(Number.isFinite) || range[0] >= range[1])
			throw new Error(`Invalid curve range: ${value}`);
	}
	if (
		args.length !== (curveType === "parametric" ? 2 : 1) ||
		args.some((arg) => !arg || /[="']/.test(arg))
	)
		throw new Error(`Invalid expressions for curve ${label}.`);
	const style = match[4];
	const options = {
		label,
		...(range ? { range } : {}),
		...(style ? { lineStyle: parseLineStyle(style) } : {}),
	};
	if (curveType === "parametric")
		return {
			kind: "xyParametricGraph",
			value: {
				...options,
				xExpression: args[0] ?? "",
				yExpression: args[1] ?? "",
			},
		};
	return {
		kind: curveType === "polar" ? "xyPolarGraph" : "xyFunctionGraph",
		value: { ...options, expression: args[0] ?? "" },
	};
}

/** Accept assignment syntax without changing quoted values or expressions. */
export function normalizeXYGraphAssignments(source: string): string {
	return source.replace(
		/^(\s*)(x-axis|y-axis|x-ticks|y-ticks|legend-x|legend-y|grid|x-axis-at|y-axis-at|samples|anim|t-axis|theta-axis|functions|points|vectors)\s*=\s*/gm,
		"$1$2 ",
	);
}

/** Validates and copies a flat sequence of names or nonempty name groups. */
export function parseXYAnimation(value: unknown): XYAnimationStep[] {
	if (!Array.isArray(value))
		throw new Error("anim requires a list of names or name groups.");
	const seen = new Set<string>();
	return value.map((step) => {
		const group = Array.isArray(step) ? step : [step];
		if (!group.length) throw new Error("anim groups must not be empty.");
		for (const name of group) {
			if (typeof name !== "string" || !name.trim() || seen.has(name))
				throw new Error(
					"anim requires unique, nonempty names across all steps.",
				);
			seen.add(name);
		}
		return Array.isArray(step) ? [...group] : step;
	});
}

/** Removes HTML-style comments without interpreting markers inside strings. */
function stripXYComments(source: string): string {
	let result = "";
	let quoted = false;
	for (let i = 0; i < source.length; i++) {
		const character = source[i] ?? "";
		if (quoted) {
			result += character;
			if (character === "\\" && i + 1 < source.length) {
				result += source[++i];
			} else if (character === '"') quoted = false;
		} else if (source.startsWith("<!--", i)) {
			const end = source.indexOf("-->", i + 4);
			if (end < 0) throw new Error("Unterminated HTML comment: expected -->.");
			result += source.slice(i, end + 3).replace(/[^\r\n]/g, " ");
			i = end + 2;
		} else {
			result += character;
			if (character === '"') quoted = true;
		}
	}
	return result;
}

/** Parse an XY graph description into a typed plot definition. */
export function parseXYGraph(source: string): XYGraphDiagram {
	source = stripXYComments(source);
	const lines = mergeMultilineBlocks(normalizeXYGraphAssignments(source))
		.map((line) => line.trim())
		.filter((line) => line.length > 0);

	// A shared point/vector construction defaults to Cartesian coordinates.
	if (
		/^(?:label|title)\s*=|^(?:point|vector)\s/.test(lines[0] ?? "") ||
		/^\s*(?:x-axis|y-axis|x-ticks|y-ticks|legend-x|legend-y|grid|x-axis-at|y-axis-at|samples|anim|t-axis|theta-axis|functions|points|vectors)\s*=/.test(
			source.trimStart(),
		)
	)
		lines.unshift("xyFunctionGraph");
	let kind = lines[0];
	const curves = lines
		.filter((line) => /^curve\b/.test(line))
		.map(parseNamedCurve);
	const explicitKind = /^xy(?:Function|Polar|Parametric)Graph$/.test(
		source.trimStart().split("\n")[0]?.trim() ?? "",
	);
	if (
		!explicitKind &&
		curves.length &&
		(kind === "xyFunctionGraph" || /^curve\b/.test(kind ?? ""))
	) {
		kind = curves[0]?.kind;
		if (/^curve\b/.test(lines[0] ?? ""))
			lines.unshift(kind ?? "xyFunctionGraph");
	}
	for (const curve of curves)
		if (curve.kind !== kind)
			throw new Error("All curves must use the graph coordinate kind.");
	const namedPoints: XYPoint[] = [];
	const namedVectors: { label: string; from: string; to: string }[] = [];
	let sharedTitle = false;

	const base: XYGraphBase = {
		anim: [],
		title: undefined as string | undefined,
		legendX: undefined as string | undefined,
		legendY: undefined as string | undefined,
		xAxis: [-10, 10] as AxisRange,
		yAxis: [-10, 10] as AxisRange,
		xTicks: undefined as number[] | undefined,
		yTicks: undefined as number[] | undefined,
		points: [] as XYPoint[],
		samples: 512,
	};

	let tAxis: AxisRange = [0, Math.PI * 2];
	let thetaAxis: AxisRange = [0, Math.PI * 2];
	let functions: LabeledExpression[] = [];
	let parametricFunctions: LabeledParametricExpression[] = [];

	for (const line of lines.slice(1)) {
		if (/^curve\b/.test(line)) continue;
		if (/^(?:label|title)\s*=/.test(line)) {
			if (sharedTitle || base.title !== undefined)
				throw new Error("Duplicate figure label.");
			const value: unknown = JSON.parse(
				line.slice(line.indexOf("=") + 1).trim(),
			);
			if (typeof value !== "string")
				throw new Error('Use label = "Figure title".');
			base.title = value;
			sharedTitle = true;
		} else if (/^point\b/.test(line)) {
			const match = /^point\s+([A-Za-z_]\w*)\s*=\s*\((.*)\)$/.exec(line);
			if (!match) throw new Error(`Invalid point declaration: ${line}`);
			const coordinates = splitTopLevelCommaList(getCapture(match, 2));
			if (coordinates.length !== 2)
				throw new Error(`Expected two coordinates: ${line}`);
			const [x, y] = coordinates.map(parseScalar);
			if (
				x === undefined ||
				y === undefined ||
				!Number.isFinite(x) ||
				!Number.isFinite(y)
			)
				throw new Error(`Invalid coordinates: ${line}`);
			namedPoints.push({ label: getCapture(match, 1), x, y });
		} else if (/^vector\b/.test(line)) {
			const match =
				/^vector\s+([A-Za-z_]\w*)\s*=\s*vector\(\s*([A-Za-z_]\w*)\s*,\s*([A-Za-z_]\w*)\s*\)$/.exec(
					line,
				);
			if (!match) throw new Error(`Use vector name = vector(A, B): ${line}`);
			namedVectors.push({
				label: getCapture(match, 1),
				from: getCapture(match, 2),
				to: getCapture(match, 3),
			});
		} else if (line.startsWith("label")) {
			throw new Error('Use label = "Figure title".');
		} else if (line.startsWith("title")) {
			if (sharedTitle) throw new Error("Duplicate figure label.");
			base.title = parseQuotedValue(line);
		} else if (line.startsWith("legend-x")) {
			base.legendX = parseQuotedValue(line);
		} else if (line.startsWith("legend-y")) {
			base.legendY = parseQuotedValue(line);
		} else if (line.startsWith("grid")) {
			const grid = line.slice("grid".length).trim();
			if (
				grid !== "both" &&
				grid !== "horizontal" &&
				grid !== "vertical" &&
				grid !== "none"
			) {
				throw new Error(`Grille invalide : ${grid}`);
			}
			base.grid = grid;
		} else if (line.startsWith("x-axis-at")) {
			base.xAxisAt = parseScalar(line.slice("x-axis-at".length).trim());
		} else if (line.startsWith("y-axis-at")) {
			base.yAxisAt = parseScalar(line.slice("y-axis-at".length).trim());
		} else if (line.startsWith("x-axis")) {
			base.xAxis = parseRange(line);
		} else if (line.startsWith("y-axis")) {
			base.yAxis = parseRange(line);
		} else if (line.startsWith("t-axis")) {
			if (kind === "xyPolarGraph") {
				thetaAxis = parseRange(line);
			} else {
				tAxis = parseRange(line);
			}
		} else if (line.startsWith("theta-axis")) {
			thetaAxis = parseRange(line);
		} else if (line.startsWith("samples")) {
			base.samples = Number(line.replace("samples", "").trim());
		} else if (line.startsWith("functions")) {
			if (kind === "xyParametricGraph") {
				parametricFunctions = parseParametricFunctionList(line);
			} else {
				functions = parseFunctionList(line);
			}
		} else if (/^anim\s/.test(line)) {
			base.anim = parseXYAnimation(JSON.parse(line.slice(4).trim()));
		} else if (line.startsWith("vectors")) {
			base.vectors = parseVectorList(line);
		} else if (line.startsWith("points")) {
			base.points = parsePointList(line);
		} else if (line.startsWith("x-ticks")) {
			base.xTicks = parseNumberList(line);
		} else if (line.startsWith("y-ticks")) {
			base.yTicks = parseNumberList(line);
		}
	}

	// Resolve after all declarations so vectors may precede their endpoints.
	const names = new Set(
		[
			...functions,
			...parametricFunctions,
			...(base.points ?? []),
			...(base.vectors ?? []),
		].map((item) => item.label),
	);
	for (const item of [
		...namedPoints,
		...namedVectors,
		...curves.map((curve) => curve.value),
	]) {
		if (names.has(item.label))
			throw new Error(`Duplicate object name: ${item.label}`);
		names.add(item.label);
	}
	for (const curve of curves) {
		if ("expression" in curve.value) functions.push(curve.value);
		else parametricFunctions.push(curve.value);
	}

	base.points = [...(base.points ?? []), ...namedPoints];
	const points = new Map(base.points.map((point) => [point.label, point]));
	for (const vector of namedVectors) {
		const from = points.get(vector.from);
		const to = points.get(vector.to);
		if (!from || !to)
			throw new Error(
				`Unknown endpoint for vector ${vector.label}: ${!from ? vector.from : vector.to}`,
			);
		const dx = to.x - from.x;
		const dy = to.y - from.y;
		if (![dx, dy].every(Number.isFinite))
			throw new Error(`Invalid vector: ${vector.label}`);
		base.vectors ??= [];
		base.vectors.push({
			label: vector.label,
			x: from.x,
			y: from.y,
			dx,
			dy,
		});
	}

	const objectNames = new Set(
		[
			...functions,
			...parametricFunctions,
			...(base.points ?? []),
			...(base.vectors ?? []),
		].map((item) => item.label),
	);
	for (const name of (base.anim ?? []).flat()) {
		if (!objectNames.has(name)) throw new Error(`Unknown anim object: ${name}`);
	}

	for (const [name, position, range] of [
		["x-axis-at", base.xAxisAt, base.yAxis],
		["y-axis-at", base.yAxisAt, base.xAxis],
	] as const) {
		if (
			position !== undefined &&
			(!Number.isFinite(position) ||
				position < Math.min(...range) ||
				position > Math.max(...range))
		) {
			throw new Error(`Position invalide pour ${name} : ${position}`);
		}
	}

	if (
		kind === "xyFunctionGraph" &&
		functions.length === 0 &&
		!base.vectors?.length &&
		!base.points?.length
	) {
		throw new Error("Aucune fonction définie");
	}

	if (
		kind === "xyParametricGraph" &&
		parametricFunctions.length === 0 &&
		!base.vectors?.length &&
		!base.points?.length
	) {
		throw new Error("Aucune fonction paramétrique définie");
	}

	if (
		kind === "xyPolarGraph" &&
		functions.length === 0 &&
		!base.vectors?.length &&
		!base.points?.length
	) {
		throw new Error("Aucune fonction polaire définie");
	}

	if (kind === "xyFunctionGraph") {
		return {
			...base,
			kind,
			functions,
		} satisfies XYFunctionGraph;
	}

	if (kind === "xyParametricGraph") {
		return {
			...base,
			kind,
			tAxis,
			functions: parametricFunctions,
		} satisfies XYParametricGraph;
	}

	if (kind === "xyPolarGraph") {
		return {
			...base,
			kind,
			thetaAxis,
			functions,
		} satisfies XYPolarGraph;
	}

	throw new Error(`Type de graphe inconnu : ${kind}`);
}
