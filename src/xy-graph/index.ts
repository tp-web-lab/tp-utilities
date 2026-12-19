/**
 * Evaluate a curve at a point before sampling or rendering it.
 *
 * @example
 * ```typescript
 * import { evaluateMathExpression } from '@tp/tp-utilities/xy-graph';
 *
 * console.log(evaluateMathExpression('x*x + 1', { x: 3 })); // 10
 * ```
 *
 * @module xy-graph
 */

export * from "./safe-math.js";
export * from "./xy-graph.js";
export type * from "./xy-graph.types.js";
export * from "./xy-graph-parser.js";
export * from "./xy-graph-renderer.js";
export * from "./xy-graph-sampler.js";
