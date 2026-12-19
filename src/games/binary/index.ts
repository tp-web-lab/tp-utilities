/**
 * Check a binary grid. A trailing exclamation mark fixes a digit.
 *
 * @example
 * ```typescript
 * import { parseBinary, validateBinary } from '@tp/tp-utilities/games/binary';
 *
 * const cells = parseBinary('0!1!\n1!0!');
 * console.log(validateBinary(cells).isValid); // true
 * ```
 *
 * @module games/binary
 */

export type { BinaryCell, BinaryConflict, BinaryValue, BinaryValidationResult } from './binary-types.js';
export { parseBinary } from './binary-parser.js';
export { validateBinary } from './binary-rules.js';
export { BinaryEngine } from './binary-engine.js';
export type { BinaryEngineOptions, BinaryStateChangeEvent } from './binary-engine.js';
