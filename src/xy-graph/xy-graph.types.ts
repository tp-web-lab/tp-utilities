// xy-graph.types.ts

export type AxisRange = readonly [number, number];

export type XYGrid = "both" | "horizontal" | "vertical" | "none";

export type XYLineStyle = "solid" | "dashed" | "dotted" | "dash-dot";

/** Cartesian origin and displacement in mathematical units. */
export type XYVector = {
	label: string;
	x: number;
	y: number;
	dx: number;
	dy: number;
	lineStyle?: XYLineStyle;
};

/** One reveal step: a single object or a simultaneous group. */
export type XYAnimationStep = string | string[];

export type XYGraphBase = {
	/** Ordered object names revealed by interactive plot controls. */
	anim?: XYAnimationStep[];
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
	vectors?: XYVector[];
	samples: number;
};

export type LabeledExpression = {
	/** Optional sampling interval (x for Cartesian graphs, t for polar graphs). */
	range?: AxisRange;
	lineStyle?: XYLineStyle;
	label: string;
	expression: string;
};

export type LabeledParametricExpression = {
	/** Optional sampling interval for t. */
	range?: AxisRange;
	lineStyle?: XYLineStyle;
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
