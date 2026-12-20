// xy-graph-sampler.ts

import { compileMathExpression } from "../expression/index.js";
import type {
	AxisRange,
	Point,
	XYFunctionGraph,
	XYGraphDiagram,
	XYLineStyle,
	XYParametricGraph,
	XYPolarGraph,
} from "./xy-graph.types.js";

// A syntax error invalidates the whole curve. A domain error skips only one point.
function compileCurve(source: string) {
	try {
		return compileMathExpression(source);
	} catch {
		return undefined;
	}
}

/**
 * Sampled curve ready to be rendered as an SVG path.
 */
export interface SampledCurve {
	/** Stroke pattern inherited from the sampled curve. */
	lineStyle?: XYLineStyle;
	/**
	 * Human-readable curve label.
	 */
	label: string;

	/**
	 * Human-readable mathematical expression associated with the curve.
	 */
	expression: string;

	/**
	 * Sampled Cartesian points.
	 */
	points: Point[];
}

/**
 * Linearly interpolates a value between two bounds.
 *
 * @param min - Minimum value.
 * @param max - Maximum value.
 * @param index - Current sample index.
 * @param count - Total number of samples.
 * @returns Interpolated value.
 */
function interpolate(
	min: number,
	max: number,
	index: number,
	count: number,
): number {
	if (count <= 1) {
		return min;
	}

	return min + ((max - min) * index) / (count - 1);
}

/** Validates intervals supplied through the programmatic API as well as the parser. */
function samplingRange(
	range: AxisRange | undefined,
	fallback: AxisRange,
): AxisRange {
	if (!range) return fallback;
	if (
		range.length !== 2 ||
		!range.every(Number.isFinite) ||
		range[0] >= range[1]
	) {
		throw new Error("Intervalle de fonction invalide");
	}
	return range;
}

/**
 * Samples one or more Cartesian functions y = f(x).
 *
 * @param diagram - Parsed Cartesian function graph.
 * @returns Sampled curves.
 */
function sampleFunctionGraph(diagram: XYFunctionGraph): SampledCurve[] {
	return diagram.functions.map(({ label, expression, range, lineStyle }) => {
		const points: Point[] = [];
		const evaluate = compileCurve(expression);
		if (!evaluate)
			return { label, expression, points, ...(lineStyle ? { lineStyle } : {}) };
		const interval = samplingRange(range, diagram.xAxis);
		const start = range
			? Math.max(interval[0], Math.min(...diagram.xAxis))
			: interval[0];
		const end = range
			? Math.min(interval[1], Math.max(...diagram.xAxis))
			: interval[1];
		if (range && start > end)
			return { label, expression, points, ...(lineStyle ? { lineStyle } : {}) };

		for (let index = 0; index < diagram.samples; index += 1) {
			const x = interpolate(start, end, index, diagram.samples);

			try {
				const y = evaluate({ x });

				if (Number.isFinite(y)) {
					points.push({ x, y });
				}
			} catch {
				// Invalid point ignored.
			}
		}

		return { label, expression, points, ...(lineStyle ? { lineStyle } : {}) };
	});
}

/**
 * Samples one or more parametric curves.
 *
 * The internal parameter is named `t`.
 *
 * @param diagram - Parsed parametric graph.
 * @returns Sampled curves.
 */
function sampleParametricGraph(diagram: XYParametricGraph): SampledCurve[] {
	return diagram.functions.map(
		({ label, xExpression, yExpression, range, lineStyle }) => {
			const points: Point[] = [];
			const expression = `{ x = ${xExpression}; y = ${yExpression} }`;
			const evaluateX = compileCurve(xExpression);
			const evaluateY = compileCurve(yExpression);
			if (!evaluateX || !evaluateY)
				return { label, expression, points, ...(lineStyle ? { lineStyle } : {}) };
			const interval = samplingRange(range, diagram.tAxis);

			for (let index = 0; index < diagram.samples; index += 1) {
				const t = interpolate(interval[0], interval[1], index, diagram.samples);

				try {
					const x = evaluateX({ t });
					const y = evaluateY({ t });

					if (Number.isFinite(x) && Number.isFinite(y)) {
						points.push({ x, y });
					}
				} catch {
					// Invalid point ignored.
				}
			}

			return { label, expression, points, ...(lineStyle ? { lineStyle } : {}) };
		},
	);
}

/**
 * Samples one or more polar curves.
 *
 * The polar angle is internally represented by the variable `t`.
 *
 * @param diagram - Parsed polar graph.
 * @returns Sampled curves converted to Cartesian points.
 */
function samplePolarGraph(diagram: XYPolarGraph): SampledCurve[] {
	return diagram.functions.map(({ label, expression, range, lineStyle }) => {
		const points: Point[] = [];
		const evaluate = compileCurve(expression);
		if (!evaluate)
			return { label, expression, points, ...(lineStyle ? { lineStyle } : {}) };
		const interval = samplingRange(range, diagram.thetaAxis);

		for (let index = 0; index < diagram.samples; index += 1) {
			const t = interpolate(interval[0], interval[1], index, diagram.samples);

			try {
				const r = evaluate({ t });
				const x = r * Math.cos(t);
				const y = r * Math.sin(t);

				if (Number.isFinite(x) && Number.isFinite(y)) {
					points.push({ x, y });
				}
			} catch {
				// Invalid point ignored.
			}
		}

		return { label, expression, points, ...(lineStyle ? { lineStyle } : {}) };
	});
}

/**
 * Samples an XY graph diagram according to its graph kind.
 *
 * @param diagram - Parsed graph diagram.
 * @returns Sampled curves.
 */
export function sampleXYGraph(diagram: XYGraphDiagram): SampledCurve[] {
	if (diagram.kind === "xyFunctionGraph") {
		return sampleFunctionGraph(diagram);
	}

	if (diagram.kind === "xyParametricGraph") {
		return sampleParametricGraph(diagram);
	}

	if (diagram.kind === "xyPolarGraph") {
		return samplePolarGraph(diagram);
	}

	return [];
}
