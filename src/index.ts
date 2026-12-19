/**
 * tp-utilities - Shared utilities library
 *
 * Import from specific modules:
 * - import { ... } from '@tp/tp-utilities/board'
 * - import { ... } from '@tp/tp-utilities/game-life'
 * - import { ... } from '@tp/tp-utilities/games'
 * - import { ... } from '@tp/tp-utilities/l-system'
 * - import { ... } from '@tp/tp-utilities/turtle'
 * - import { ... } from '@tp/tp-utilities/xy-graph'
 */

export * from "./document-numbering.js";
export * from "./image-transform.js";
export * from "./native-attributes.js";
export * from "./native-containers.js";
export * from "./native-figure.js";
export * from "./native-media.js";
export * from "./native-presentation.js";
export { tpPackageCdn } from "./package-cdn.js";
export * from "./quotation-languages.js";
export * from "./table-borders.js";
export {
	applyTableWidths,
	columnWidthStyles,
	tableWidthMarkup,
	tableWidthSpec,
} from "./table-widths.js";
// Main index file - use sub-module imports instead
export { reportToolLoaded, toolLoadedScript } from "./tool-loading.js";
