// xy-graph.types.ts

/** Lower and upper bounds of an interval. */
export type AxisRange = readonly [number, number];

/** Directions in which to draw grid lines. */
export type XYGrid = "both" | "horizontal" | "vertical" | "none";

/** Stroke pattern for a curve or vector. */
export type XYLineStyle = "solid" | "dashed" | "dotted" | "dash-dot";

/** Cartesian origin and displacement in mathematical units. */
export type XYVector = {
	/** Vector name. */
	label: string;
	/** Horizontal position of the tail. */
	x: number;
	/** Vertical position of the tail. */
	y: number;
	/** Horizontal displacement. */
	dx: number;
	/** Vertical displacement. */
	dy: number;
	/** Stroke pattern for the vector. */
	lineStyle?: XYLineStyle;
};

/** One reveal step: a single object or a simultaneous group. */
export type XYAnimationStep = string | string[];

/** Axes, annotations and sampling settings shared by all plot types. */
export type XYGraphBase = {
	/** Ordered object names revealed by interactive plot controls. */
	anim?: XYAnimationStep[];
	/** Grid line directions; both when omitted. */
	grid?: XYGrid;
	/** Vertical coordinate of the horizontal axis and its ticks. */
	xAxisAt?: number;
	/** Horizontal coordinate of the vertical axis and its ticks. */
	yAxisAt?: number;
	/** Plot title. */
	title?: string;
	/** Horizontal axis label. */
	legendX?: string;
	/** Vertical axis label. */
	legendY?: string;
	/** Visible horizontal range. */
	xAxis: AxisRange;
	/** Visible vertical range. */
	yAxis: AxisRange;
	/** Explicit horizontal tick positions. */
	xTicks?: number[];
	/** Explicit vertical tick positions. */
	yTicks?: number[];
	/** Labeled points to display. */
	points?: XYPoint[];
	/** Vectors to draw on the plot. */
	vectors?: XYVector[];
	/** Number of samples per curve. */
	samples: number;
};

/** Named expression for a Cartesian ordinate or polar radius. */
export type LabeledExpression = {
	/** Optional sampling interval (x for Cartesian graphs, t for polar graphs). */
	range?: AxisRange;
	/** Stroke pattern for the curve. */
	lineStyle?: XYLineStyle;
	/** Curve name. */
	label: string;
	/** Formula evaluated at each sample. */
	expression: string;
};

/** Pair of coordinate expressions sharing a parameter. */
export type LabeledParametricExpression = {
	/** Optional sampling interval for t. */
	range?: AxisRange;
	/** Stroke pattern for the curve. */
	lineStyle?: XYLineStyle;
	/** Curve name. */
	label: string;
	/** Horizontal coordinate as a function of t. */
	xExpression: string;
	/** Vertical coordinate as a function of t. */
	yExpression: string;
};

/** Cartesian plot of y as a function of x. */
export type XYFunctionGraph = XYGraphBase & {
	/** Coordinate system of the plot. */
	kind: "xyFunctionGraph";
	/** Curves to sample and draw. */
	functions: LabeledExpression[];
};

/** Polar plot of radius against angle. */
export type XYPolarGraph = XYGraphBase & {
	/** Coordinate system of the plot. */
	kind: "xyPolarGraph";
	/** Angular sampling interval. */
	thetaAxis: AxisRange;
	/** Curves to sample and draw. */
	functions: LabeledExpression[];
};

/** Plot of coordinate pairs parameterized by t. */
export type XYParametricGraph = XYGraphBase & {
	/** Coordinate system of the plot. */
	kind: "xyParametricGraph";
	/** Parameter sampling interval. */
	tAxis: AxisRange;
	/** Curves to sample and draw. */
	functions: LabeledParametricExpression[];
};

/** Curve with its own coordinate system in a mixed plot. */
export type XYMixedCurve =
	| (LabeledExpression & { kind: "xyFunctionGraph" | "xyPolarGraph" })
	| (LabeledParametricExpression & { kind: "xyParametricGraph" });

/** Named curves sharing Cartesian display axes and independent sampling domains. */
export type XYMixedGraph = XYGraphBase & {
	/** Inferred when several curve kinds share a plot. */
	kind: "xyMixedGraph";
	/** Default parameter interval for parametric curves. */
	tAxis: AxisRange;
	/** Default angular interval for polar curves. */
	thetaAxis: AxisRange;
	/** Curves in declaration order. */
	functions: XYMixedCurve[];
};

/** Any supported XY plot definition. */
export type XYGraphDiagram =
	| XYFunctionGraph
	| XYParametricGraph
	| XYPolarGraph
	| XYMixedGraph;

/** Point annotation with an optional label offset. */
export type XYPoint = {
	/** Point name. */
	label: string;
	/** Horizontal coordinate. */
	x: number;
	/** Vertical coordinate. */
	y: number;
	/** Horizontal label offset. */
	dx?: number;
	/** Vertical label offset. */
	dy?: number;
};

/** Cartesian coordinate pair. */
export type Point = {
	/** Horizontal coordinate. */
	x: number;
	/** Vertical coordinate. */
	y: number;
};
