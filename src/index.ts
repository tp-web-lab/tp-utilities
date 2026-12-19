/**
 * Document numbering, typography and native HTML helpers.
 *
 * @example
 * ```typescript
 * import { quotationMarks } from '@tp/tp-utilities';
 *
 * const [open, close] = quotationMarks('fr', false);
 * console.log(open + 'Bonjour' + close); // « Bonjour »
 * ```
 *
 * @module index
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
export { reportToolLoaded, toolLoadedScript } from "./tool-loading.js";
