// xy-graph-renderer.ts

import type { XYGraphDiagram, XYLineStyle } from "./xy-graph.types.js";
import type { SampledCurve } from "./xy-graph-sampler.js";

/** Selects stroke attributes from a fixed vocabulary rather than raw SVG. */
function lineStyleAttributes(style: XYLineStyle = "solid"): string {
	switch (style) {
		case "solid":
			return "";
		case "dashed":
			return 'stroke-dasharray="6 4"';
		case "dotted":
			return 'stroke-dasharray="0 5" stroke-linecap="round"';
		case "dash-dot":
			return 'stroke-dasharray="6 4 0 4" stroke-linecap="round"';
		default:
			throw new Error(`Style de trait invalide : ${style}`);
	}
}

const SVG_SIZE = 900;

/**
 * Square plot size in SVG user units.
 */
const PLOT_SIZE = 520;

const TOP_MARGIN = 70;

const PLOT_LEFT = (SVG_SIZE - PLOT_SIZE) / 2;

/**
 * Plot area boundaries.
 */
const PLOT = {
	left: PLOT_LEFT,
	top: TOP_MARGIN,
	right: PLOT_LEFT + PLOT_SIZE,
	bottom: TOP_MARGIN + PLOT_SIZE,
} as const;

/**
 * Legend layout.
 *
 * The legend is placed below the plot to keep formulas readable.
 */
const LEGEND = {
	x: PLOT.left,
	y: PLOT.bottom + 70,
	lineHeight: 16,
	itemGap: 8,
	maxCharsPerLine: 100,
} as const;

/**
 * Characteristic point rendering layout.
 */
const POINT = {
	radius: 4,
	labelDx: 8,
	labelDy: -8,
} as const;

/**
 * Default number of ticks per axis.
 */
const TICK_COUNT = 9;

/**
 * Escapes text before injecting it into SVG markup.
 *
 * @param value - Raw text value.
 * @returns HTML-safe text.
 */
function escapeHtml(value: string): string {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");
}

/**
 * Formats a numeric tick label.
 *
 * @param value - Tick value.
 * @returns Short readable tick label.
 */
function formatTick(value: number): string {
	if (Math.abs(value) < 1e-10) {
		return "0";
	}

	return Number(value.toFixed(2)).toString();
}

/**
 * Creates regularly spaced ticks between two bounds.
 *
 * @param min - Minimum axis value.
 * @param max - Maximum axis value.
 * @param count - Number of ticks to generate.
 * @returns Tick values.
 */
function createTicks(min: number, max: number, count = TICK_COUNT): number[] {
	if (count < 2) {
		return [min];
	}

	return Array.from({ length: count }, (_, index) => {
		return min + ((max - min) * index) / (count - 1);
	});
}

/**
 * Gets explicit x-axis ticks when available, otherwise computes defaults.
 *
 * @param diagram - Parsed graph diagram.
 * @returns X-axis tick values.
 */
function getXTicks(diagram: XYGraphDiagram): number[] {
	return diagram.xTicks ?? createTicks(diagram.xAxis[0], diagram.xAxis[1]);
}

/**
 * Gets explicit y-axis ticks when available, otherwise computes defaults.
 *
 * @param diagram - Parsed graph diagram.
 * @returns Y-axis tick values.
 */
function getYTicks(diagram: XYGraphDiagram): number[] {
	return diagram.yTicks ?? createTicks(diagram.yAxis[0], diagram.yAxis[1]);
}

/**
 * Converts a mathematical x coordinate to an SVG x coordinate.
 *
 * @param x - Mathematical x coordinate.
 * @param diagram - Parsed graph diagram.
 * @returns SVG x coordinate.
 */
function toSvgX(x: number, diagram: XYGraphDiagram): number {
	const [min, max] = diagram.xAxis;

	return PLOT.left + ((x - min) / (max - min)) * (PLOT.right - PLOT.left);
}

/**
 * Converts a mathematical y coordinate to an SVG y coordinate.
 *
 * SVG y coordinates grow downward, hence the inverted mapping.
 *
 * @param y - Mathematical y coordinate.
 * @param diagram - Parsed graph diagram.
 * @returns SVG y coordinate.
 */
function toSvgY(y: number, diagram: XYGraphDiagram): number {
	const [min, max] = diagram.yAxis;

	return PLOT.bottom - ((y - min) / (max - min)) * (PLOT.bottom - PLOT.top);
}

/**
 * Checks whether a mathematical point is inside the declared axis ranges.
 *
 * @param point - Mathematical point.
 * @param diagram - Parsed graph diagram.
 * @returns Whether the point is visible in the plot area.
 */
function isPointInsidePlot(
	point: {
		x: number;
		y: number;
	},
	diagram: XYGraphDiagram,
): boolean {
	return (
		point.x >= diagram.xAxis[0] &&
		point.x <= diagram.xAxis[1] &&
		point.y >= diagram.yAxis[0] &&
		point.y <= diagram.yAxis[1]
	);
}

/**
 * Builds the displayed equation for a curve according to the graph kind.
 *
 * @param diagram - Parsed graph diagram.
 * @param curve - Sampled curve.
 * @returns Human-readable equation.
 */
function getCurveEquation(
	diagram: XYGraphDiagram,
	curve: SampledCurve,
): string {
	if (diagram.kind === "xyPolarGraph") {
		return `r = ${curve.expression}`;
	}

	if (diagram.kind === "xyParametricGraph") {
		return curve.expression;
	}

	return `y = ${curve.expression}`;
}

/**
 * Builds the full legend label.
 *
 * The displayed form is:
 *
 * - `label : y = f(x)` for Cartesian graphs;
 * - `label : r = f(t)` for polar graphs;
 * - `label : { x = f(t); y = g(t) }` for parametric graphs.
 *
 * @param diagram - Parsed graph diagram.
 * @param curve - Sampled curve.
 * @returns Legend label.
 */
function getLegendLabel(diagram: XYGraphDiagram, curve: SampledCurve): string {
	const equation = getCurveEquation(diagram, curve);

	if (curve.label === curve.expression || curve.label === equation) {
		return equation;
	}

	return `${curve.label} : ${equation}`;
}

/**
 * Splits a long legend label into multiple readable lines.
 *
 * The split prefers mathematical separators when possible.
 *
 * @param label - Raw curve label.
 * @returns Wrapped legend lines.
 */
function wrapLegendLabel(label: string): string[] {
	if (label.length <= LEGEND.maxCharsPerLine) {
		return [label];
	}

	const normalized = label
		.replaceAll("; ", ";|")
		.replaceAll(", ", ",|")
		.replaceAll(" }", "|}")
		.replaceAll(" [", "|[")
		.replaceAll(" y=", "|y=")
		.replaceAll(" r=", "|r=")
		.replaceAll(" : ", " : |");

	const parts = normalized.split("|").filter((part) => part.length > 0);
	const lines: string[] = [];

	let currentLine = "";

	for (const part of parts) {
		const candidate =
			currentLine.length === 0 ? part : `${currentLine} ${part}`;

		if (candidate.length > LEGEND.maxCharsPerLine && currentLine.length > 0) {
			lines.push(currentLine);
			currentLine = part;
		} else {
			currentLine = candidate;
		}
	}

	if (currentLine.length > 0) {
		lines.push(currentLine);
	}

	return lines.flatMap((line) => {
		if (line.length <= LEGEND.maxCharsPerLine) {
			return [line];
		}

		const chunks: string[] = [];

		for (let index = 0; index < line.length; index += LEGEND.maxCharsPerLine) {
			chunks.push(line.slice(index, index + LEGEND.maxCharsPerLine));
		}

		return chunks;
	});
}

/**
 * Converts a sampled curve to an SVG path.
 *
 * Points outside the declared axis ranges are ignored.
 *
 * @param curve - Sampled curve.
 * @param diagram - Parsed graph diagram.
 * @returns SVG path data.
 */
function curveToPath(curve: SampledCurve, diagram: XYGraphDiagram): string {
	return curve.points
		.filter((point) => isPointInsidePlot(point, diagram))
		.map((point, index) => {
			const x = toSvgX(point.x, diagram);
			const y = toSvgY(point.y, diagram);

			return `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
		})
		.join(" ");
}

/**
 * Renders x-axis ticks and vertical grid lines.
 *
 * @param diagram - Parsed graph diagram.
 * @returns SVG markup.
 */
function renderXTicks(diagram: XYGraphDiagram): string {
	const axisY =
		diagram.xAxisAt === undefined
			? PLOT.bottom
			: toSvgY(diagram.xAxisAt, diagram);
	const grid = diagram.grid ?? "both";
	return getXTicks(diagram)
		.map((value) => {
			const x = toSvgX(value, diagram);

			return `
        <g>
          <line
            x1="${x}"
            y1="${axisY}"
            x2="${x}"
            y2="${axisY + 6}"
            data-xy-axis="horizontal" stroke="#666"
          />
          ${
						grid === "both" || grid === "vertical"
							? `
          <line
            x1="${x}"
            y1="${PLOT.top}"
            x2="${x}"
            y2="${PLOT.bottom}"
            data-xy-grid="vertical" stroke="#eee"
          />
          `
							: ""
					}
          <text data-xy-axis="horizontal"
            x="${x}"
            y="${axisY + 22}"
            text-anchor="middle"
            font-size="11"
          >${formatTick(value)}</text>
        </g>
      `;
		})
		.join("");
}

/**
 * Renders y-axis ticks and horizontal grid lines.
 *
 * @param diagram - Parsed graph diagram.
 * @returns SVG markup.
 */
function renderYTicks(diagram: XYGraphDiagram): string {
	const axisX =
		diagram.yAxisAt === undefined
			? PLOT.left
			: toSvgX(diagram.yAxisAt, diagram);
	const grid = diagram.grid ?? "both";
	return getYTicks(diagram)
		.map((value) => {
			const y = toSvgY(value, diagram);

			return `
        <g>
          <line
            x1="${axisX - 6}"
            y1="${y}"
            x2="${axisX}"
            y2="${y}"
            data-xy-axis="vertical" stroke="#666"
          />
          ${
						grid === "both" || grid === "horizontal"
							? `
          <line
            x1="${PLOT.left}"
            y1="${y}"
            x2="${PLOT.right}"
            y2="${y}"
            data-xy-grid="horizontal" stroke="#eee"
          />
          `
							: ""
					}
          <text data-xy-axis="vertical"
            x="${axisX - 10}"
            y="${y + 4}"
            text-anchor="end"
            font-size="11"
          >${formatTick(value)}</text>
        </g>
      `;
		})
		.join("");
}

/**
 * Renders characteristic points and their labels.
 *
 * Points outside the declared axis ranges are ignored.
 *
 * @param diagram - Parsed graph diagram.
 * @returns SVG markup.
 */
function renderPoints(diagram: XYGraphDiagram): string {
	return (diagram.points ?? [])
		.filter((point) => isPointInsidePlot(point, diagram))
		.map((point) => {
			const x = toSvgX(point.x, diagram);
			const y = toSvgY(point.y, diagram);
			const dx = point.dx ?? POINT.labelDx;
			const dy = point.dy ?? POINT.labelDy;
			const label = escapeHtml(point.label);
			const coordinateLabel = `${point.label} (${formatTick(point.x)}, ${formatTick(point.y)})`;

			return `
        <g class="tp-md-xy-graph-point-group" data-xy-object="${label}">
          <title>${escapeHtml(coordinateLabel)}</title>
          <circle
            class="tp-md-xy-graph-point"
            cx="${x.toFixed(2)}"
            cy="${y.toFixed(2)}"
            r="${POINT.radius}"
          />
          <text
            class="tp-md-xy-graph-point-label"
            x="${(x + dx).toFixed(2)}"
            y="${(y + dy).toFixed(2)}"
            font-size="12"
          >${label}</text>
        </g>
      `;
		})
		.join("");
}
/** A nested viewport clips arrows without shared marker or clip-path IDs. */
function renderVectors(diagram: XYGraphDiagram, curveCount: number): string {
	if (!diagram.vectors?.length) return "";
	const arrows = diagram.vectors
		.map((vector, index) => {
			const { x, y, dx, dy } = vector;
			if (![x, y, dx, dy, x + dx, y + dy].every(Number.isFinite))
				throw new Error("Vecteur invalide");
			const x1 = toSvgX(x, diagram),
				y1 = toSvgY(y, diagram);
			const x2 = toSvgX(x + dx, diagram),
				y2 = toSvgY(y + dy, diagram);
			const length = Math.hypot(x2 - x1, y2 - y1);
			const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
			const head = Math.min(10, length / 2);
			const color = `hsl(${((curveCount + index) * 75) % 360} 70% 40%)`;
			const attributes = lineStyleAttributes(vector.lineStyle);
			return `<g data-xy-object="${escapeHtml(vector.label)}" class="tp-md-xy-graph-vector" fill="${color}" stroke="${color}">
   <title>${escapeHtml(`${vector.label}: (${x}, ${y}) → (${x + dx}, ${y + dy})`)}</title>
   ${
			length === 0
				? `<circle cx="${x1}" cy="${y1}" r="3" />`
				: `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="2" ${attributes}/>
   <path d="M 0 0 L ${-head} ${-head / 2} L ${-head} ${head / 2} Z" transform="translate(${x2} ${y2}) rotate(${angle})" stroke="none" />`
}
   <text x="${x2 + 8}" y="${y2 - 8}" font-size="12" stroke="none">${escapeHtml(vector.label)}</text>
  </g>`;
		})
		.join("");
	return `<svg x="${PLOT.left}" y="${PLOT.top}" width="${PLOT_SIZE}" height="${PLOT_SIZE}" viewBox="${PLOT.left} ${PLOT.top} ${PLOT_SIZE} ${PLOT_SIZE}" overflow="hidden">${arrows}</svg>`;
}

/**
 * Computes the vertical offset for a legend item.
 *
 * @param diagram - Parsed graph diagram.
 * @param curves - Curves before and including the current one.
 * @param index - Current curve index.
 * @returns Vertical offset in SVG user units.
 */
function getLegendItemY(
	diagram: XYGraphDiagram,
	curves: SampledCurve[],
	index: number,
): number {
	let y: number = LEGEND.y;

	for (const curve of curves.slice(0, index)) {
		const label = getLegendLabel(diagram, curve);
		const lineCount = wrapLegendLabel(label).length;
		y += lineCount * LEGEND.lineHeight + LEGEND.itemGap;
	}

	return y;
}

/**
 * Renders the curve legend below the plot area.
 *
 * Long labels are wrapped on several lines, while the full label remains
 * available through the SVG title tooltip.
 *
 * @param diagram - Parsed graph diagram.
 * @param curves - Sampled curves.
 * @returns SVG markup.
 */
function renderLegend(diagram: XYGraphDiagram, curves: SampledCurve[]): string {
	return curves
		.map((curve, index) => {
			const y = getLegendItemY(diagram, curves, index);
			const color = `hsl(${(index * 75) % 360} 70% 40%)`;
			const legendLabel = getLegendLabel(diagram, curve);
			const lines = wrapLegendLabel(legendLabel);

			const text = lines
				.map((line, lineIndex) => {
					return `
            <text
              x="${LEGEND.x + 42}"
              y="${y + 4 + lineIndex * LEGEND.lineHeight}"
              font-size="12"
            >${escapeHtml(line)}</text>
          `;
				})
				.join("");

			return `
        <g data-xy-legend="" data-xy-object="${escapeHtml(curve.label)}">
          <title>${escapeHtml(legendLabel)}</title>
          <line
            x1="${LEGEND.x}"
            y1="${y}"
            x2="${LEGEND.x + 32}"
            y2="${y}"
            stroke="${color}"
            stroke-width="2"
            ${lineStyleAttributes(curve.lineStyle)}
          />
          ${text}
        </g>
      `;
		})
		.join("");
}

/**
 * Renders sampled mathematical curves as a standalone SVG document.
 *
 * @param diagram - Parsed graph diagram.
 * @param curves - Sampled curves to render.
 * @returns SVG markup.
 */
export function renderXYGraphSvg(
	diagram: XYGraphDiagram,
	curves: SampledCurve[],
): string {
	const horizontalAt = diagram.xAxisAt ?? 0;
	const verticalAt = diagram.yAxisAt ?? 0;
	for (const [position, range] of [
		[diagram.xAxisAt, diagram.yAxis],
		[diagram.yAxisAt, diagram.xAxis],
	] as const) {
		if (
			position !== undefined &&
			(!Number.isFinite(position) ||
				position < Math.min(...range) ||
				position > Math.max(...range))
		) {
			throw new Error("Position d'axe hors du domaine du graphe");
		}
	}
	const x0 = toSvgX(verticalAt, diagram);
	const y0 = toSvgY(horizontalAt, diagram);
	const tickX = diagram.yAxisAt === undefined ? PLOT.left : x0;
	const tickY = diagram.xAxisAt === undefined ? PLOT.bottom : y0;

	const paths = curves
		.map((curve, index) => {
			const path = curveToPath(curve, diagram);
			const color = `hsl(${(index * 75) % 360} 70% 40%)`;

			return `
        <path data-xy-object="${escapeHtml(curve.label)}"
          d="${path}"
          fill="none"
          stroke="${color}"
          stroke-width="2"
            ${lineStyleAttributes(curve.lineStyle)}
        />
      `;
		})
		.join("");

	const AXIS_LABEL_MARGIN = 50;
	const yAxisLabelX = tickX - AXIS_LABEL_MARGIN;
	const yAxisLabelY = (PLOT.top + PLOT.bottom) / 2;

	return `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 ${SVG_SIZE} ${SVG_SIZE}"
      role="img"
    >
      <rect width="100%" height="100%" fill="white" />

      ${
				diagram.title
					? `<text x="${(PLOT.left + PLOT.right) / 2}" y="28" text-anchor="middle" font-size="36">${escapeHtml(diagram.title)}</text>`
					: ""
			}

      <rect
        x="${PLOT.left}"
        y="${PLOT.top}"
        width="${PLOT.right - PLOT.left}"
        height="${PLOT.bottom - PLOT.top}"
        fill="none"
        stroke="#999"
      />

      ${renderXTicks(diagram)}
      ${renderYTicks(diagram)}

      ${
				diagram.yAxis[0] <= horizontalAt && diagram.yAxis[1] >= horizontalAt
					? `<line data-xy-axis="horizontal" x1="${PLOT.left}" y1="${y0}" x2="${PLOT.right}" y2="${y0}" stroke="#aaa" />`
					: ""
			}

      ${
				diagram.xAxis[0] <= verticalAt && diagram.xAxis[1] >= verticalAt
					? `<line data-xy-axis="vertical" x1="${x0}" y1="${PLOT.top}" x2="${x0}" y2="${PLOT.bottom}" stroke="#aaa" />`
					: ""
			}

      ${paths}
      ${renderVectors(diagram, curves.length)}
      ${renderPoints(diagram)}

      ${
				diagram.legendX
					? `<text data-xy-axis="horizontal" x="${(PLOT.left + PLOT.right) / 2}" y="${tickY + 44}" text-anchor="middle">${escapeHtml(diagram.legendX)}</text>`
					: ""
			}

      ${
				diagram.legendY
					? `<text data-xy-axis="vertical"
              x="${yAxisLabelX}"
              y="${yAxisLabelY}"
              transform="rotate(-90 ${yAxisLabelX} ${yAxisLabelY})"
              text-anchor="middle"
            >${escapeHtml(diagram.legendY)}</text>`
					: ""
			}

      ${renderLegend(diagram, curves)}
    </svg>
  `;
}
