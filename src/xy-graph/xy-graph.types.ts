// xy-graph.types.ts

export type AxisRange = readonly [number, number];

export type XYGrid = "both" | "horizontal" | "vertical" | "none";

export type XYGraphBase = {
	/** Grid line directions; both when omitted. */
	grid?: XYGrid;
	/** Vertical coordinate of the horizontal axis and its ticks. */
	xAxisAt?: number;
	/** Horizontal coordinate of the vertical axis and its ticks. */
	yAxisAt?: number;
	title?: string;
	legendX?: string;
	legendY?: string;
	xAxis: AxisRange;
	yAxis: AxisRange;
	xTicks?: number[];
	yTicks?: number[];
	points?: XYPoint[];
	samples: number;
};

export type LabeledExpression = {
	/** Optional sampling interval (x for Cartesian graphs, t for polar graphs). */
	range?: AxisRange;
	label: string;
	expression: string;
};

export type LabeledParametricExpression = {
	/** Optional sampling interval for t. */
	range?: AxisRange;
	label: string;
	xExpression: string;
	yExpression: string;
};

export type XYFunctionGraph = XYGraphBase & {
	kind: "xyFunctionGraph";
	functions: LabeledExpression[];
};

export type XYPolarGraph = XYGraphBase & {
	kind: "xyPolarGraph";
	thetaAxis: AxisRange;
	functions: LabeledExpression[];
};

export type XYParametricGraph = XYGraphBase & {
	kind: "xyParametricGraph";
	tAxis: AxisRange;
	functions: LabeledParametricExpression[];
};

export type XYGraphDiagram = XYFunctionGraph | XYParametricGraph | XYPolarGraph;

export type XYPoint = {
	label: string;
	x: number;
	y: number;
	dx?: number;
	dy?: number;
};

export type Point = {
	x: number;
	y: number;
};
