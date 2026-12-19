/**
 * Read a pattern and initialize a Game of Life grid.
 *
 * @example
 * ```typescript
 * import { parseProgram, executeProgram } from '@tp/tp-utilities/game-life';
 *
 * const lines = parseProgram('grid width=5 height=5\nrow 1 2 ***');
 * const grid = executeProgram(lines);
 * console.log(grid.width * grid.height); // 25
 * ```
 *
 * @module game-life
 */

export * from './game-life.js';
export * from './game-life-dsl.js';
export * from './game-life-svg.js';
export * from './game-life-presets.js';
