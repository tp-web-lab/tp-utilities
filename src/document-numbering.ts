/** Automatic document counters shared by the TP markup parsers. No presentation styles. */
export interface NumberingRule {
	/** Optional CSS selector for objects participating in this series. */
	selector?: string;
	/** Heading level that scopes the counter; false keeps one sequence for the page. */
	within?: 1 | 2 | 3 | 4 | 5 | 6 | false;
	/** Enable numbering for this series. */
	enabled?: boolean;
	/** Initial counter or starting values by heading level. */
	start?: number | number[];
	/** Deepest heading level to number. */
	maxLevel?: number;
	/** Text displayed before the number. */
	label?: string;
	/** Prefix attached to the counter. */
	prefix?: string;
}
/** Numbering rules keyed by object kind. */
export type NumberingConfig = Partial<Record<string, NumberingRule>>;
const kinds = [
	"section",
	"figure",
	"table",
	"code",
	"equation",
	"exercise",
	"example",
] as const;
const counters = [
	"chapter",
	"section",
	"subsection",
	"subsubsection",
	"paragraph",
	"subparagraph",
];
const positive = (n: unknown, fallback = 1): number =>
	Number.isSafeInteger(Number(n)) && Number(n) > 0 ? Number(n) : fallback;
/** Reads named series from a document declaration. Declaring a rule enables it. */
export function namedNumbering(value: unknown): NumberingConfig {
	const result: NumberingConfig = Object.create(null);
	if (value === undefined) return result;
	if (!value || typeof value !== "object" || Array.isArray(value))
		throw new TypeError("Numbering must be a mapping of series names to rules");
	for (const [kind, rule] of Object.entries(value)) {
		if (
			!/^[a-z][a-z0-9-]*$/.test(kind) ||
			Object.hasOwn(Object.prototype, kind)
		)
			throw new TypeError(`Invalid numbering series: ${kind}`);
		if (!rule || typeof rule !== "object" || Array.isArray(rule))
			throw new TypeError(`Expected a numbering rule for ${kind}`);
		if (
			rule.selector !== undefined &&
			(typeof rule.selector !== "string" ||
				!rule.selector.trim() ||
				kind === "section" ||
				kind === "equation")
		)
			throw new TypeError(`Invalid object selector for ${kind}`);
		result[kind] = { ...rule, enabled: rule.enabled ?? true };
	}
	return result;
}
/** Read numbering options from Markdown front matter. */
export function markdownNumbering(
	attributes: Record<string, unknown>,
): NumberingConfig {
	const result = namedNumbering(attributes.numbering);
	for (const kind of kinds) {
		const rule = attributes[`${kind}Numbering`] as NumberingRule | undefined;
		if (
			(rule?.enabled ??
				(rule as (NumberingRule & { enable?: boolean }) | undefined)
					?.enable) === true
		)
			result[kind] = { ...rule, enabled: true };
	}
	return result;
}
/** Read the numbering template embedded in a document, if present. */
export function readNumbering(root: ParentNode): NumberingConfig | undefined {
	const meta = root.querySelector("template[data-tp-numbering]");
	if (!meta) return;
	try {
		return JSON.parse(
			(meta as HTMLTemplateElement).content.textContent || "{}",
		) as NumberingConfig;
	} catch {
		return;
	}
}
/** Remove generated labels, retaining authored caption and heading contents. */
export function clearNumbering(root: ParentNode): void {
	for (const object of root.querySelectorAll("[data-tp-numbering-attribute]")) {
		const name = object.getAttribute("data-tp-numbering-attribute");
		if (name === "number" || name === "label") object.removeAttribute(name);
		object.removeAttribute("data-tp-numbering-attribute");
	}
	for (const object of root.querySelectorAll("[data-tp-numbering-title]"))
		object.removeAttribute("data-tp-numbering-title");
	for (const marker of root.querySelectorAll("[data-tp-numbering-generated]"))
		marker.remove();
	for (const meta of root.querySelectorAll(
		"template[data-tp-numbering],script[data-tp-numbering-runtime]",
	))
		meta.remove();
}
/** Counters at a page boundary in an ordered publication. */
export interface DocumentNumberingState {
	/** Number of appendices processed so far. */
	appendices?: number;
	/** Label of the current appendix. */
	appendixLabel?: string;
	/** Heading counters ordered by depth. */
	levels?: number[];
	/** Current section identifiers by level. */
	scopes?: string[];
	/** Next counter values by series. */
	next?: Record<string, number>;
}
/** Number headings and objects in place, optionally carrying counters across pages. */
export function applyDocumentNumbering(
	root: ParentNode,
	initialConfig?: NumberingConfig,
	state?: DocumentNumberingState,
): void {
	let config = initialConfig;
	// This function is self-contained so the same implementation can run in exported HTML.
	const positive = (n: unknown, fallback = 1): number =>
		Number.isSafeInteger(Number(n)) && Number(n) > 0 ? Number(n) : fallback;
	if (!config) {
		const template = root.querySelector<HTMLTemplateElement>(
			"template[data-tp-numbering]",
		);
		if (template) {
			try {
				config = JSON.parse(template.content.textContent || "{}");
			} catch {
				return;
			}
		}
	}
	if (!config || !Object.values(config ?? {}).some((rule) => rule?.enabled))
		return;
	for (const object of root.querySelectorAll("[data-tp-numbering-attribute]")) {
		const name = object.getAttribute("data-tp-numbering-attribute");
		if (name === "number" || name === "label") object.removeAttribute(name);
		object.removeAttribute("data-tp-numbering-attribute");
	}
	for (const object of root.querySelectorAll("[data-tp-numbering-title]"))
		object.removeAttribute("data-tp-numbering-title");
	for (const node of root.querySelectorAll(
		"[data-tp-numbering-generated],template[data-tp-numbering]",
	))
		node.remove();
	const doc = (root as Node).ownerDocument || document;
	const meta = doc.createElement("template");
	meta.setAttribute("data-tp-numbering", "");
	meta.content.textContent = JSON.stringify(config);
	root.prepend(meta);
	const heading = config.section;
	const rawMax = Number(heading?.maxLevel);
	const max = Math.min(6, Math.max(1, Number.isInteger(rawMax) ? rawMax : 6));
	const candidate = Array.isArray(heading?.start)
		? heading?.start
		: [positive(heading?.start)];
	const start =
		candidate.length > 0 &&
		candidate.length <= max &&
		candidate.every((n) => Number.isSafeInteger(n) && n > 0)
			? candidate
			: [1];
	const values =
		state?.levels?.slice() ??
		Array.from(
			{ length: 6 },
			(_, i) => positive(start[i], 0) - (i === start.length - 1 ? 1 : 0),
		);
	const headingSelector = "h1,h2,h3,h4,h5,h6";
	const formulaSelector =
		'[data-mathjax-display="true"], div.math, math[display="block"], tp-math[displaystyle]';
	let appendices = state?.appendices ?? 0;
	let appendixLabel = state?.appendixLabel ?? "";
	// An h2 appendix starts a chapter-local outline without advancing book appendices.
	let localAppendices = 0;
	let localLabel = "";
	const alphabetic = (n: number): string => {
		let label = "";
		while (n > 0) {
			n--;
			label = String.fromCharCode(65 + (n % 26)) + label;
			n = Math.floor(n / 26);
		}
		return label;
	};
	const scopes: string[] = state?.scopes?.slice() ?? [];
	const next = new Map(Object.entries(state?.next ?? {}));
	const objectNumber = (
		kind: string,
		rule: NumberingRule,
		target: Element,
	): string => {
		const level = rule.within ?? 1;
		const scope = level && scopes.slice(0, level).filter(Boolean).at(-1);
		const value = positive(
			target.getAttribute("data-number"),
			next.get(kind) ?? positive(rule.start),
		);
		next.set(kind, value + 1);
		return (rule.prefix ?? "") + (scope ? `${scope}.` : "") + value;
	};
	const referenceNumbers = new Map<string, { number: string; label: string }>();
	const selectors = new Map<Element, string>();
	for (const [kind, rule] of Object.entries(config)) {
		if (!rule?.enabled) continue;

		if (rule.selector) {
			for (const element of root.querySelectorAll(rule.selector)) {
				if (!selectors.has(element)) selectors.set(element, kind);
			}
		}
	}
	const targets = selectors.size
		? "*"
		: [headingSelector, formulaSelector, "figure,table,[data-numbering]"].join(
				",",
			);
	for (const object of root.querySelectorAll(targets)) {
		if (object.closest("[data-tp-numbering-generated]")) continue;
		if (
			object.matches(headingSelector) &&
			!object.classList.contains("unnumbered")
		) {
			const level = Number(object.localName[1]);
			const appendix = object.hasAttribute("data-appendix");
			if (level === 1) {
				appendixLabel = appendix ? alphabetic(++appendices) : "";
				localAppendices = 0;
				localLabel = "";
			} else if (level === 2) {
				localLabel = appendix ? alphabetic(++localAppendices) : "";
				if (localLabel && localLabel === appendixLabel)
					localLabel = alphabetic(++localAppendices);
			}
			if (level !== 2 || !localLabel)
				values[level - 1] = (values[level - 1] || 0) + 1;
			values.fill(0, level);
			const outline = localLabel
				? [localLabel, ...values.slice(2, level)]
				: [appendixLabel || values[0], ...values.slice(1, level)];
			const number =
				(heading?.prefix || "") + outline.filter(Boolean).join(".");
			scopes.length = level;
			scopes[level - 1] = number;
			for (const [kind, rule] of Object.entries(config)) {
				const within = rule?.within ?? 1;
				if (within && level <= within) next.delete(kind);
			}
			if (heading?.enabled && level <= max + (localLabel ? 1 : 0)) {
				const span = doc.createElement("span");
				span.setAttribute("data-section-number", "");
				span.setAttribute("data-tp-numbering-generated", "section");
				span.textContent = `${number} `;
				object.prepend(span);
			}
		}
		const equation = config.equation;
		if (equation?.enabled && object.matches(formulaSelector)) {
			const formula = object;
			if (
				formula.closest("pre, code, tp-equanum, .unnumbered") ||
				formula.parentElement?.closest(formulaSelector)
			)
				continue;
			const tex =
				formula.getAttribute("data-mathjax-tex") ??
				formula.getAttribute("value") ??
				formula.textContent ??
				"";
			if (/\\tag\*?\s*\{/.test(tex)) continue;
			const number = objectNumber("equation", equation, formula);
			// MathJax replaces the formula's children. Keep its number outside.
			const marker = doc.createElement("span");
			marker.setAttribute("data-object-number", "equation");
			marker.setAttribute("data-tp-numbering-generated", "equation");
			marker.textContent = `${equation.label ? `${equation.label} ` : ""}(${number})`;
			formula.after(marker);
			continue;
		}
		const declared = object.getAttribute("data-numbering");
		let kind =
			declared &&
			(Object.hasOwn(config, declared) ||
				[
					"section",
					"equation",
					"exercise",
					"example",
					"figure",
					"table",
					"code",
				].includes(declared))
				? declared
				: selectors.get(object);
		if (!kind) {
			if (!object.matches("figure,table")) continue;
			kind =
				object.localName === "table"
					? "table"
					: object.querySelector(":scope > pre")
						? "code"
						: "figure";
		}
		if (kind === "section" || kind === "equation") continue;
		const rule = config[kind];
		if (!rule?.enabled) continue;
		const custom = !["figure", "table", "code"].includes(kind);
		const caption =
			object.querySelector(
				":scope > [data-numbering-caption],:scope > caption,:scope > figcaption",
			) ?? (custom || selectors.has(object) ? object : null);
		if (
			!caption ||
			object.classList.contains("unnumbered") ||
			caption.classList.contains("unnumbered")
		)
			continue;
		const question = custom && object.localName.endsWith("-question");
		const value = objectNumber(kind, rule, object);
		if (object.matches("tp-equanum, tp-biblio")) {
			const isEquation = object.localName === "tp-equanum";
			const attribute = isEquation ? "number" : "label";
			if (!object.hasAttribute(attribute)) {
				object.setAttribute(attribute, isEquation ? value : `[${value}]`);
				object.setAttribute("data-tp-numbering-attribute", attribute);
			}
			continue;
		}
		const label = rule.label ?? kind[0].toUpperCase() + kind.slice(1);
		if (object.id) referenceNumbers.set(object.id, { number: value, label });
		const marker = doc.createElement("span");
		marker.setAttribute("data-object-number", kind);
		marker.setAttribute("data-tp-numbering-generated", kind);
		marker.textContent = `${(label ? `${label} ` : "") + value}. `;
		if (custom)
			object.setAttribute(
				"data-tp-numbering-title",
				marker.textContent.trim().replace(/\.$/, ""),
			);
		if (question) {
			const label = marker.textContent.trim().replace(/\.$/, "");
			object.setAttribute("data-tp-numbering-title", label);
			object
				.querySelector("[data-tp-question-title]")
				?.replaceChildren(doc.createTextNode(label));
			continue;
		}
		// Components own their children and may replace them while rendering.
		if (
			caption === object &&
			(object.localName.includes("-") ||
				object.matches("img, input, video, audio, canvas"))
		) {
			object.before(marker);
			continue;
		}
		const first = caption.firstElementChild;
		if (
			first?.localName === "p" &&
			![...caption.childNodes].some(
				(n) => n.nodeType === 3 && n.textContent?.trim(),
			)
		)
			first.prepend(marker);
		else caption.prepend(marker);
		if (custom && caption !== object)
			object.setAttribute(
				"data-tp-numbering-title",
				caption.textContent?.trim() ?? "",
			);
	}
	for (const reference of root.querySelectorAll("[data-numbering-ref]")) {
		const value = referenceNumbers.get(
			reference.getAttribute("data-numbering-ref") ?? "",
		);
		if (value === undefined) continue;
		const marker = doc.createElement("span");
		marker.setAttribute("data-tp-numbering-generated", "reference");
		marker.textContent = reference.textContent?.trim()
			? ` ${value.number}`
			: `${value.label ? `${value.label} ` : ""}${value.number}`;
		reference.append(marker);
	}
	if (state) {
		state.appendices = appendices;
		state.appendixLabel = appendixLabel;
		state.levels = values;
		state.scopes = scopes;
		state.next = Object.fromEntries(next);
	}
}
/** Apply numbering to an HTML string and return the resulting markup. */
export function numberDocumentHtml(
	html: string,
	config?: NumberingConfig,
): string {
	if (
		!Object.values(config ?? {}).some((rule) => rule?.enabled) &&
		!html.includes("data-tp-numbering")
	)
		return html;
	const t = document.createElement("template");
	t.innerHTML = html;
	applyDocumentNumbering(t.content, config);
	return t.innerHTML;
}
/** Native declarations plus TP options for counters absent from the upstream syntax. */
export function numberingPreamble(
	config: NumberingConfig,
	language: string,
): string {
	const lines: string[] = [];
	// Preserve the established native syntax for built-ins and carry named rules
	// in one declaration, including selectors on existing object counters.
	const named = Object.fromEntries(
		Object.entries(config).filter(
			([kind, rule]) =>
				rule?.enabled &&
				(rule.within !== undefined ||
					rule.selector ||
					(kind === "equation" &&
						(language === "latex" || language === "asciidoc")) ||
					!kinds.some((builtin) => builtin === kind)),
		),
	);
	const hasNamed = Object.keys(named).length > 0;
	const json = JSON.stringify(named);
	if (language === "markdown") {
		for (const kind of kinds) {
			const r = config[kind];
			if (!r?.enabled || Object.hasOwn(named, kind)) continue;
			lines.push(`${kind}Numbering:`, "  enabled: true");
			for (const key of ["start", "maxLevel", "label", "prefix"] as const)
				if (r[key] !== undefined)
					lines.push(`  ${key}: ${JSON.stringify(r[key])}`);
		}
		if (hasNamed) lines.push(`numbering: ${json}`);
		return `---\n${lines.join("\n")}\n---\n\n`;
	}
	if (language === "asciidoc") {
		if (hasNamed) lines.push(`:tp-numbering: ${json}`);
		for (const kind of kinds) {
			if (kind === "equation") continue;
			const r = config[kind];
			if (!r?.enabled || Object.hasOwn(named, kind)) continue;
			if (kind === "section")
				lines.push(
					":sectnums:",
					`:sectnumlevels: ${r.maxLevel ?? 6}`,
					`:sectnum-start: ${Array.isArray(r.start) ? r.start.join(".") : (r.start ?? 1)}`,
				);
			else
				lines.push(
					`:${kind}-numbering:`,
					`:${kind}-start: ${r.start ?? 1}`,
					`:${kind === "code" ? "listing" : kind}-caption: ${r.label ?? kind[0].toUpperCase() + kind.slice(1)}`,
					`:${kind}-prefix: ${JSON.stringify(r.prefix ?? "")}`,
				);
		}
		return `${lines.join("\n")}\n\n`;
	}
	if (language === "restructuredtext") {
		if (hasNamed) lines.push(`.. tp-numbering:: ${json}`, "");
		for (const kind of kinds) {
			const r = config[kind];
			if (!r?.enabled || Object.hasOwn(named, kind)) continue;
			if (kind === "section")
				lines.push(
					".. sectnum::",
					`   :depth: ${r.maxLevel ?? 6}`,
					`   :start-at: ${Array.isArray(r.start) ? r.start.join(".") : (r.start ?? 1)}`,
					"",
				);
			else
				lines.push(
					`.. ${kind}-numbering::`,
					`   :start: ${r.start ?? 1}`,
					`   :label: ${JSON.stringify(r.label ?? (kind === "equation" ? "" : kind[0].toUpperCase() + kind.slice(1)))}`,
					`   :prefix: ${JSON.stringify(r.prefix ?? "")}`,
					"",
				);
		}
		return `${lines.join("\n")}\n`;
	}
	if (language === "latex") {
		if (hasNamed) lines.push(`% tp-numbering: ${json}`);
		const r = config.section;
		if (r?.enabled) {
			lines.push(`\\setcounter{secnumdepth}{${(r.maxLevel ?? 6) - 1}}`);
			const start = Array.isArray(r.start) ? r.start : [positive(r.start)];
			start.forEach((n, i) => {
				lines.push(
					`\\setcounter{${counters[i]}}{${n - (i === start.length - 1 ? 1 : 0)}}`,
				);
			});
		}
		for (const kind of [
			"figure",
			"table",
			"code",
			"exercise",
			"example",
		] as const) {
			const r = config[kind];
			if (!r?.enabled || Object.hasOwn(named, kind)) continue;
			const name = kind === "code" ? "lstlisting" : kind;
			if (kind === "exercise" || kind === "example")
				lines.push(
					`\\newcounter{${kind}}`,
					`\\newcommand{\\${kind}name}{${kind}}`,
				);
			const label = (r.label ?? kind[0].toUpperCase() + kind.slice(1)).replace(
				/[\\{}%]/g,
				(c) => `\\${c}`,
			);
			lines.push(
				`\\setcounter{${name}}{${positive(r.start) - 1}}`,
				`\\renewcommand{\\${name}name}{${label}}`,
				`\\renewcommand{\\the${name}}{${r.prefix ?? ""}\\arabic{${name}}}`,
			);
		}
		return `${lines.join("\n")}\n`;
	}
	return "";
}
const stringValue = (s: string) => {
	try {
		return JSON.parse(s) as string;
	} catch {
		return s;
	}
};
/** Extract numbering directives and return the remaining markup and settings. */
export function extractNativeNumbering(
	input: string,
	language: string,
): {
	/** Source text with numbering directives removed. */
	source: string;
	/** Numbering rules extracted from the source. */
	config: NumberingConfig;
	/** Numbering switches in heading order. */
	headingStates?: boolean[];
} {
	let source = input;
	const literals: string[] = [];
	const pattern =
		language === "latex"
			? /(?<!\\)%[^\n]*|\\begin\{(lstlisting|latexviewer|tikzviewer|verbatim|verbatim\*|Verbatim|comment)\}[\s\S]*?\\end\{\1\}|\\verb\*?([^a-zA-Z\s]).*?\2/g
			: language === "asciidoc"
				? /^(----+|\.\.\.\.+|\+\+\+\++)[^\n]*\n[\s\S]*?^\1[ \t]*$/gm
				: /(?!)/g;
	source = source.replace(pattern, (block) => {
		// A commented opening delimiter must not consume the next environment.
		// Leave comments visible until numbering declarations have been read.
		if (language === "latex" && block.startsWith("%")) return block;
		const id = literals.push(block) - 1;
		return `TPNUMBERINGLITERAL${id}END`;
	});
	const declaration = {
		asciidoc: /^:tp-numbering:[ \t]*(.+)$/gm,
		restructuredtext: /^\.\. tp-numbering::[ \t]*(.+)$/gm,
		latex: /^%[ \t]*tp-numbering:[ \t]*(.+)$/gm,
	}[language];
	const config: NumberingConfig = Object.create(null);
	if (declaration)
		source = source.replace(declaration, (_line, json) => {
			Object.assign(config, namedNumbering(JSON.parse(json)));
			return "";
		});
	if (language === "latex")
		source = source.replace(
			/(?<!\\)%[^\n]*/g,
			(block) => `TPNUMBERINGLITERAL${literals.push(block) - 1}END`,
		);
	let headingStates: boolean[] | undefined;
	if (language === "asciidoc") {
		source = source.replace(
			/^:(sectnums|sectnumlevels|sectnum-start|listing-caption|(?:figure|table|code|exercise|example)-(?:numbering|start|caption|prefix)):[ \t]*(.*)$/gm,
			(_all, key, value) => {
				if (key === "listing-caption") {
					config.code ??= { enabled: true };
					config.code.label = stringValue(value);
				} else if (key.startsWith("sect")) {
					config.section ??= { enabled: true };
					const r = config.section;
					if (key === "sectnumlevels") r.maxLevel = positive(value, 6);
					if (key === "sectnum-start") r.start = value.split(".").map(Number);
				} else {
					const [kind, property] = key.split("-") as [
						(
							| "figure"
							| "table"
							| "exercise"
							| "example"
							| "code"
							| "exercise"
							| "example"
						),
						string,
					];
					config[kind] ??= { enabled: true };
					const r = config[kind];
					if (property === "start") r.start = positive(value);
					if (property === "caption") r.label = stringValue(value);
					if (property === "prefix") r.prefix = stringValue(value);
				}
				return "";
			},
		);
	}
	if (language === "restructuredtext") {
		source = source.replace(
			/^\.\. (sectnum|figure-numbering|table-numbering|code-numbering|equation-numbering|exercise-numbering|example-numbering)::[^\n]*(?:\n|$)((?:[ \t]+[^\n]*\n|[ \t]*\n)*)/gm,
			(_all, name, body) => {
				const kind =
					name === "sectnum"
						? "section"
						: (name.split("-")[0] as keyof NumberingConfig);
				const r: NumberingRule = { enabled: true };
				config[kind] = r;
				for (const m of body.matchAll(
					/^\s+:(depth|start-at|start|label|prefix):[ \t]*(.*)$/gm,
				)) {
					const key = m[1];
					const v = m[2];
					if (key === "depth") r.maxLevel = positive(v, 6);
					if (key === "start-at") r.start = v.split(".").map(Number);
					if (key === "start") r.start = positive(v);
					if (key === "label") r.label = stringValue(v);
					if (key === "prefix") r.prefix = stringValue(v);
				}
				return "";
			},
		);
	}
	if (language === "latex") {
		source = source
			.replace(/\\newcounter\{(exercise|example)\}/g, "")
			.replace(/\\newcommand\{\\(?:exercise|example)name\}\{[^{}]*\}/g, "");
		// Only explicit counter declarations participate; unrelated LaTeX macros remain untouched.
		const values = new Map<string, number>();
		const managedSections = /\\setcounter\{secnumdepth\}/.test(source);
		source = source.replace(
			/\\setcounter\{(secnumdepth|chapter|section|subsection|subsubsection|paragraph|subparagraph|figure|table|lstlisting|exercise|example)\}\{(-?\d+)\}/g,
			(all, name, value) => {
				if (counters.includes(name) && !managedSections) return all;
				values.set(name, Number(value));
				return "";
			},
		);
		if (values.has("secnumdepth")) {
			const last = Math.max(
				0,
				...counters.map((name, i) => (values.has(name) ? i : 0)),
			);
			config.section = {
				enabled: (values.get("secnumdepth") ?? 5) >= 0,
				maxLevel: (values.get("secnumdepth") ?? 5) + 1,
				start: counters
					.slice(0, last + 1)
					.map((name, i) => (values.get(name) ?? 0) + (i === last ? 1 : 0)),
			};
			headingStates = [
				...source.matchAll(
					/\\(chapter|section|subsection|subsubsection|paragraph|subparagraph)(\*)?(?=\{)/g,
				),
			].map((m) => !m[2]);
			source = source.replace(
				/\\(chapter|section|subsection|subsubsection|paragraph|subparagraph)(\*)?(?=\{)/g,
				"\\$1*",
			);
		}
		for (const kind of [
			"figure",
			"table",
			"code",
			"exercise",
			"example",
		] as const) {
			const name = kind === "code" ? "lstlisting" : kind;
			if (values.has(name))
				config[kind] = { enabled: true, start: (values.get(name) ?? 0) + 1 };
		}
		source = source.replace(
			/\\renewcommand\{\\(figure|table|lstlisting|exercise|example)name\}\{([^{}]*)\}/g,
			(all, name, label) => {
				const kind =
					name === "lstlisting"
						? "code"
						: (name as "figure" | "table" | "exercise" | "example");
				if (!config[kind]) return all;
				config[kind].label = label.replace(/\\([%{}\\])/g, "$1");
				return "";
			},
		);
		source = source.replace(
			/\\renewcommand\{\\the(figure|table|lstlisting|exercise|example)\}\{([^{}]*)\\arabic\{\1\}\}/g,
			(all, name, prefix) => {
				const kind =
					name === "lstlisting"
						? "code"
						: (name as "figure" | "table" | "exercise" | "example");
				if (!config[kind]) return all;
				config[kind].prefix = prefix;
				return "";
			},
		);
	}
	if (language === "latex")
		source = source.replace(
			/\\counterwithout\{(figure|table|lstlisting|exercise|example)\}\{chapter\}/g,
			(all, name) => {
				const rule = config[name === "lstlisting" ? "code" : name];
				if (!rule?.enabled) return all;
				rule.within = false;
				return "";
			},
		);
	source = source.replace(
		/TPNUMBERINGLITERAL(\d+)END/g,
		(_all, i) => literals[Number(i)] ?? _all,
	);
	return { source, config, headingStates };
}

/** Standalone HTML rerendering, including DOM insertions; no remote dependency or styles. */
export function numberingRuntimeSource(): string {
	return `(()=>{const apply=${applyDocumentNumbering.toString()};const root=document.body;const options={childList:true,subtree:true,characterData:true,attributes:true};const observer=new MutationObserver(()=>{observer.disconnect();apply(root);observer.observe(root,options);});apply(root);observer.observe(root,options);})();`;
}
