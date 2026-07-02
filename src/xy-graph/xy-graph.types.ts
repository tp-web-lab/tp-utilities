// xy-graph.types.ts

export type AxisRange = readonly [number, number];

export type XYGraphBase = {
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
  label: string;
  expression: string;
};

export type LabeledParametricExpression = {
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

export type XYGraphDiagram =
  | XYFunctionGraph
  | XYParametricGraph
  | XYPolarGraph;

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