/**
 * Store editable cells and track their history with zero-based coordinates.
 *
 * @example
 * ```typescript
 * import { Board } from '@tp/tp-utilities/board';
 *
 * const board = new Board({ rows: 1, cols: 1 }, [[{ value: 'A', isEditable: true }]]);
 * console.log(board.getCell({ row: 0, col: 0 })?.value); // A
 * ```
 *
 * @module board
 */

export * from './board.js';
export * from './board-types.js';
export * from './board-serializer.js';
