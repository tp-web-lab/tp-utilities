/**
 * @module l-system/l-system.types
 * @summary Shared type contracts for the standalone L-system engine.
 */

export type LSystemOrientationMode = 'east' | 'north' | 'west' | 'south';
export type LSystemRenderMode = 'path' | 'polyline';

/** Legacy simple rule */
export interface LSystemRule {
  symbol: string;
  replacement: string;
}

/** V2 predecessor (parametric-ready) */
export interface LSystemRulePredecessor {
  symbol: string;
  params?: string[];
}

/** V2 weighted branch */
export interface LSystemRuleBranch {
  weight?: number;
  replacement: string;
}

/** V2 rule */
export interface LSystemRuleV2 {
  predecessor: LSystemRulePredecessor;
  condition?: string;
  branches: LSystemRuleBranch[]; // at least 1
}

export interface LSystemDefinition {
  axiom: string;
  iterations: number;
  angleDeg: number;
  step: number;

  /** Backward-compatible legacy map (still used by current expander) */
  rules: ReadonlyMap<string, string>;

  alphabet?: readonly string[];
  orientation?: LSystemOrientationMode;
  drawSymbols?: readonly string[];
  moveSymbols?: readonly string[];
  metadata?: Record<string, unknown>;

  /** New optional V2 rule set */
  rulesV2?: readonly LSystemRuleV2[];

  /** Optional deterministic seed for probabilistic expansion */
  seed?: number;
}

/* ... keep the rest of the file unchanged ... */

/**
 * Definition of one rewrite rule.
 */
export interface LSystemRule {
  /**
   * Left-hand symbol to replace.
   */
  symbol: string;

  /**
   * Replacement sequence.
   */
  replacement: string;
}

/**
 * Parsed and normalized L-system definition.
 */
export interface LSystemDefinition {
  /**
   * Axiom (initial sentence).
   */
  axiom: string;

  /**
   * Number of expansion iterations.
   */
  iterations: number;

  /**
   * Turning angle in degrees.
   */
  angleDeg: number;

  /**
   * Step length used by the turtle interpreter.
   */
  step: number;

  /**
   * Rewrite rules indexed by symbol.
   */
  rules: ReadonlyMap<string, string>;

  /**
   * Optional alphabet restriction (informational).
   */
  alphabet?: readonly string[];

  /**
   * Optional default heading orientation.
   */
  orientation?: LSystemOrientationMode;

  /**
   * Optional draw symbols (defaults usually include `F`/`G`).
   */
  drawSymbols?: readonly string[];

  /**
   * Optional move-without-draw symbols.
   */
  moveSymbols?: readonly string[];

  /**
   * Optional metadata.
   */
  metadata?: Record<string, unknown>;
}

/**
 * Internal state of the turtle.
 */
export interface LSystemTurtleState {
  /**
   * Current X position.
   */
  x: number;

  /**
   * Current Y position.
   */
  y: number;

  /**
   * Heading in radians.
   */
  headingRad: number;
}

/**
 * One drawable segment produced by turtle interpretation.
 */
export interface LSystemSegment {
  /**
   * Segment start X.
   */
  x1: number;

  /**
   * Segment start Y.
   */
  y1: number;

  /**
   * Segment end X.
   */
  x2: number;

  /**
   * Segment end Y.
   */
  y2: number;
}

/**
 * Bounding box of generated geometry.
 */
export interface LSystemBounds {
  /**
   * Minimum X.
   */
  minX: number;

  /**
   * Minimum Y.
   */
  minY: number;

  /**
   * Maximum X.
   */
  maxX: number;

  /**
   * Maximum Y.
   */
  maxY: number;

  /**
   * Width (`maxX - minX`).
   */
  width: number;

  /**
   * Height (`maxY - minY`).
   */
  height: number;
}

/**
 * Output of turtle interpretation.
 */
export interface LSystemTurtleResult {
  /**
   * Produced segments.
   */
  segments: LSystemSegment[];

  /**
   * Bounding box of segments and visited points.
   */
  bounds: LSystemBounds;

  /**
   * Final turtle state.
   */
  state: LSystemTurtleState;
}

/**
 * SVG rendering options.
 */
export interface LSystemSvgOptions {
  /**
   * SVG viewport width.
   */
  width?: number;

  /**
   * SVG viewport height.
   */
  height?: number;

  /**
   * Padding in user units around bounds.
   */
  padding?: number;

  /**
   * Stroke color.
   */
  stroke?: string;

  /**
   * Stroke width in SVG user units.
   */
  strokeWidth?: number;

  /**
   * Fill color (usually `none`).
   */
  fill?: string;

  /**
   * Line cap style.
   */
  linecap?: 'butt' | 'round' | 'square';

  /**
   * Line join style.
   */
  linejoin?: 'miter' | 'round' | 'bevel';

  /**
   * Render mode.
   */
  mode?: LSystemRenderMode;

  /**
   * Optional CSS class on root SVG.
   */
  className?: string;

  /**
   * Optional SVG <title> content.
   */
  title?: string;

  /**
   * Optional aria-label on root svg.
   */
  ariaLabel?: string;
}

/**
 * Expanded L-system result.
 */
export interface LSystemExpansion {
  /**
   * Expanded sentence after `iterations`.
   */
  sentence: string;

  /**
   * Iteration count used to produce sentence.
   */
  iterations: number;

  /**
   * Original axiom.
   */
  axiom: string;
}

/**
 * Parser options.
 */
export interface LSystemParserOptions {
  /**
   * Default iteration value when omitted.
   */
  defaultIterations?: number;

  /**
   * Default angle when omitted.
   */
  defaultAngleDeg?: number;

  /**
   * Default step when omitted.
   */
  defaultStep?: number;

  /**
   * Strict mode: reject unknown directives/invalid lines.
   */
  strict?: boolean;
}