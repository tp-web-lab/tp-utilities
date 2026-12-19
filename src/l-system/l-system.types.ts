/**
 * @module l-system/l-system.types
 * @summary Shared type contracts for the standalone L-system engine.
 */

/** Initial compass heading of the turtle. */
export type LSystemOrientationMode = 'east' | 'north' | 'west' | 'south';
/** SVG primitive used to draw the segments. */
export type LSystemRenderMode = 'path' | 'polyline';

/** V2 predecessor (parametric-ready) */
export interface LSystemRulePredecessor {
  /** Symbol matched by the rule. */
  symbol: string;
  /** Names bound to the arguments of the matched symbol. */
  params?: string[];
}

/** V2 weighted branch */
export interface LSystemRuleBranch {
  /** Relative likelihood of choosing this branch. */
  weight?: number;
  /** Sequence emitted by this branch. */
  replacement: string;
}

/** V2 rule */
export interface LSystemRuleV2 {
  /** Symbol and parameters to match. */
  predecessor: LSystemRulePredecessor;
  /** Expression that must hold for the rule to apply. */
  condition?: string;
  /** Possible replacements for a match. */
  branches: LSystemRuleBranch[]; // at least 1
}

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

  /** Conditional or weighted alternatives to simple rewrite rules. */
  rulesV2?: readonly LSystemRuleV2[];

  /** Seed for reproducible choices between weighted branches. */
  seed?: number;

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