/**
 * Parse a drawing program into movement and rotation commands.
 *
 * @example
 * ```typescript
 * import { parseProgram } from '@tp/tp-utilities/turtle';
 *
 * const commands = parseProgram('forward 40\nleft 90\nforward 20');
 * console.log(commands.length); // 3
 * ```
 *
 * @module turtle
 */

export * from './turtle.js';
export * from './turtle-dsl.js';
export * from './replay.js';
