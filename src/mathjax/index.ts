/**
 * Typeset TeX and AsciiMath placeholders using a document-local MathJax runtime.
 *
 * @example
 * ```typescript
 * import { renderMath } from "@tp/tp-utilities/mathjax";
 * await renderMath(document);
 * ```
 * @module mathjax
 */

import { loadScript } from "../resources/index.js";
import { reportToolLoaded } from "../tool-loading.js";

/**
 * MathJax options for TeX-to-SVG conversion.
 */
interface MathJaxTexOptions {
	/**
	 * Whether expression should be rendered in display mode.
	 */
	display?: boolean;
	containerWidth?: number;
	em?: number;
	ex?: number;
}

/**
 * Subset of MathJax API used by this renderer.
 */
interface MathJaxApi {
	/** Version reported by the loaded MathJax runtime. */
	version?: string;
	/**
	 * Startup lifecycle object.
	 */
	startup?: {
		/**
		 * Promise resolved when MathJax startup completes.
		 */
		promise?: Promise<void>;
	};

	/**
	 * TeX -> SVG async renderer.
	 */
	tex2svgPromise?: (
		source: string,
		options?: MathJaxTexOptions,
	) => Promise<HTMLElement>;

	/**
	 * Generic typeset API (used for AsciiMath placeholders).
	 */
	typesetPromise?: (nodes?: Element[]) => Promise<void>;
}

/**
 * Runtime renderer options for math rendering.
 */
export interface MathRuntimeOptions {
	/** Optional URL of a locally hosted MathJax bundle. */
	url?: string;
	/** Default syntax hint. */
	syntax?: "latexmath" | "asciimath" | string;
	/** Connected element whose text area supplies full-width equation dimensions. */
	container?: HTMLElement;

	/**
	 * MathJax configuration overrides.
	 */
	options?: MathJaxConfig;
}

/**
 * Generic MathJax config shape.
 */
export type MathJaxConfig = Record<string, unknown>;

declare global {
	interface Window {
		/**
		 * Global MathJax API/config object.
		 */
		MathJax?: MathJaxApi;
	}
}

/** Default MathJax 4 TeX-to-SVG entry point for browser documents. */
export const MATHJAX_URL = "https://cdn.jsdelivr.net/npm/mathjax@4/tex-svg.js";

const DEFAULT_MATHJAX_CONFIG: MathJaxConfig = {
	loader: {
		load: ["input/tex", "input/asciimath", "output/svg"],
	},

	tex: {
		packages: {
			"[+]": [],
		},
	},

	svg: {
		fontCache: "local",
		postFilters: [
			({
				math,
				data,
			}: {
				math: { start?: { node?: Node }; display: boolean };
				data: HTMLElement;
			}) => {
				if (
					math.start?.node?.parentElement?.closest(
						'.stemblock, [data-mathjax-display="true"]',
					)
				) {
					math.display = true;
					data.setAttribute("display", "true");
				}
			},
		],
	},

	asciimath: {
		delimiters: [
			["`", "`"],
			["\\$", "\\$"],
		],
	},

	startup: {
		typeset: false,
	},

	options: {
		enableSpeech: false,
	},
};

/** Render formulas in a subtree, leaving other documents and completed nodes untouched. */
export async function renderMath(
	root: ParentNode,
	options: MathRuntimeOptions = {},
): Promise<void> {
	const first = root.querySelector(
		"[data-mathjax-tex], [data-mathjax-asciimath]",
	);
	if (!first) return;
	// Template contents can belong to an inert document without a browsing context.
	const document = first.ownerDocument.defaultView
		? first.ownerDocument
		: globalThis.document;
	const view = document.defaultView;
	if (!view) return;
	if (!document.getElementById("tp-markdown-math-style")) {
		const style = document.createElement("style");
		style.id = "tp-markdown-math-style";
		style.textContent = `.tp-md-math-display { display: flex; justify-content: center; margin-block: 1rem; overflow-x: auto; }
.tp-md-math-display mjx-container { margin-inline: auto; }
.tp-md-math-inline { display: inline-block; }`;
		document.head.append(style);
	}

	const mathjax = await ensureMathJax(document, view, options);
	if (!mathjax) return;
	await renderLatex(root, mathjax, options.container);
	await renderAsciiMath(root, mathjax);
}

async function ensureMathJax(
	doc: Document,
	view: Window,
	options: MathRuntimeOptions,
): Promise<MathJaxApi | undefined> {
	try {
		if (!view.MathJax?.tex2svgPromise && !view.MathJax?.startup?.promise) {
			if (!doc.getElementById("tp-mathjax-script")) {
				view.MathJax = deepMerge(
					DEFAULT_MATHJAX_CONFIG,
					options.options ?? {},
				) as MathJaxApi;
			}
			await loadScript(doc, options.url ?? MATHJAX_URL, {
				id: "tp-mathjax-script",
				name: "MathJax",
				ready: () =>
					!!(view.MathJax?.tex2svgPromise || view.MathJax?.startup?.promise),
			});
		}
		await view.MathJax?.startup?.promise;
		if (!view.MathJax?.tex2svgPromise)
			throw new Error("MathJax tex2svgPromise is not available.");
		reportToolLoaded("mathjax", "MathJax", view.MathJax.version ?? "4", "SVG");
		return view.MathJax;
	} catch (error) {
		console.warn(
			error instanceof Error ? error.message : "Failed to load MathJax.",
		);
		return undefined;
	}
}

/**
 * Renders all LaTeX placeholders.
 *
 * @param root - Runtime root.
 */
async function renderLatex(
	root: ParentNode,
	mathjax: MathJaxApi,
	container?: HTMLElement,
): Promise<void> {
	let layout: MathJaxTexOptions = {};
	if (container?.isConnected && container.clientWidth > 0) {
		const document = container.ownerDocument;
		const style = document.defaultView?.getComputedStyle(container);
		if (!style) return;
		const ruler = document.createElement("span");
		ruler.style.cssText =
			"position:absolute;visibility:hidden;display:block;width:1ex;height:0;pointer-events:none";
		ruler.style.font = style.font;
		document.body.append(ruler);
		const ex = ruler.getBoundingClientRect().width;
		ruler.remove();
		layout = {
			containerWidth:
				container.clientWidth -
				(Number.parseFloat(style.paddingLeft) || 0) -
				(Number.parseFloat(style.paddingRight) || 0),
			em: Number.parseFloat(style.fontSize),
			ex,
		};
	}

	if (typeof mathjax?.tex2svgPromise !== "function") {
		return;
	}

	for (const node of root.querySelectorAll<HTMLElement>("[data-mathjax-tex]")) {
		if (!node.dataset) {
			continue;
		}

		if (node.dataset.mathjaxRendered === "true") {
			continue;
		}

		const source = node.getAttribute("data-mathjax-tex") ?? "";
		const display = node.getAttribute("data-mathjax-display") === "true";

		if (source.trim() === "") {
			continue;
		}

		const svg = await mathjax.tex2svgPromise(source, {
			...layout,
			display,
		});

		node.replaceChildren(svg);
		node.dataset.mathjaxRendered = "true";
	}
}

/**
 * Renders all AsciiMath placeholders.
 *
 * @param root - Runtime root.
 */
async function renderAsciiMath(
	root: ParentNode,
	mathjax: MathJaxApi,
): Promise<void> {
	if (typeof mathjax?.typesetPromise !== "function") {
		return;
	}

	const nodes: HTMLElement[] = [];

	for (const node of root.querySelectorAll<HTMLElement>(
		"[data-mathjax-asciimath]",
	)) {
		if (!node.dataset) {
			continue;
		}

		if (node.dataset.mathjaxRendered === "true") {
			continue;
		}

		const source = node.getAttribute("data-mathjax-asciimath") ?? "";

		if (source.trim() === "") {
			continue;
		}

		node.textContent = `\`${source}\``;
		nodes.push(node);
	}

	if (nodes.length > 0) {
		await mathjax.typesetPromise(nodes);
		for (const node of nodes) node.dataset.mathjaxRendered = "true";
	}
}

/**
 * Deep-merges plain object records.
 *
 * @param left - Base object.
 * @param right - Override object.
 * @returns Deep-merged record.
 */
function deepMerge(
	left: Record<string, unknown>,
	right: Record<string, unknown>,
): Record<string, unknown> {
	const output: Record<string, unknown> = {
		...left,
	};

	for (const [key, value] of Object.entries(right)) {
		const previous = output[key];

		output[key] =
			isPlainRecord(previous) && isPlainRecord(value)
				? deepMerge(previous, value)
				: value;
	}

	return output;
}

/**
 * Checks whether a value is a plain non-array object record.
 *
 * @param value - Unknown value.
 * @returns Type guard result.
 */
function isPlainRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
