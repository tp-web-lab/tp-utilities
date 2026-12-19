/**
 * Separate runs of digits with black squares marked by a hash.
 *
 * @example
 * ```typescript
 * import { parseYakazu } from '@tp/tp-utilities/games/yakazu';
 *
 * const cells = parseYakazu('12#21');
 * console.log(cells[0]?.[2]?.isBlack); // true
 * ```
 *
 * @module games/yakazu
 */

export type { YakazuCell, YakazuEntryMode, YakazuConflict, YakazuValue, YakazuDigit, YakazuValidationResult } from './yakazu-types.js';
export { parseYakazu } from './yakazu-parser.js';
export { validateYakazu } from './yakazu-rules.js';
export { YakazuEngine } from './yakazu-engine.js';
export type { YakazuEngineOptions, YakazuStateChangeEvent } from './yakazu-engine.js';
