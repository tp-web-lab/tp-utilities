/** @module viewer */

/** Panes visible in a source viewer. */
export type ViewerLayout = "both" | "source" | "output";

/** A titled source document, independent of the markup language. */
export interface ViewerExample {
	/** Title shown in the selector. */
	label: string;
	/** Literal input for the selected parser. */
	source: string;
}

/** Default to both panes for missing or unknown layouts. */
export function readViewerLayout(value?: string | null): ViewerLayout {
	return value === "source" || value === "output" ? value : "both";
}

/** Build an accessible selector. Index values distinguish duplicate titles. */
export function createExampleSelect(
	examples: readonly ViewerExample[],
	className: string,
	values: "index" | "label" = "index",
	doc: Document = document,
): HTMLSelectElement {
	const select = doc.createElement("select");
	if (className) select.className = className;
	select.setAttribute("aria-label", "Example");
	for (const [index, example] of examples.entries()) {
		const option = doc.createElement("option");
		option.value = values === "label" ? example.label : String(index);
		option.textContent = example.label;
		select.append(option);
	}
	return select;
}

/** Display literal source in a language-tagged block without interpreting its markup. */
export function createViewerCodeBlock(
	source: string,
	language: string,
	doc: Document = document,
): HTMLPreElement {
	const pre = doc.createElement("pre");
	const code = doc.createElement("code");
	code.className = "language-" + language;
	code.textContent = source;
	pre.append(code);
	return pre;
}
