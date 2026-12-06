/** Automatic document counters shared by the TP markup parsers. No presentation styles. */
export interface NumberingRule {
	enabled?: boolean;
	start?: number | number[];
	maxLevel?: number;
	label?: string;
	prefix?: string;
}
export type NumberingConfig = Partial<
	Record<
		"section" | "figure" | "table" | "code" | "exercise" | "example",
		NumberingRule
	>
>;
const kinds = [
	"section",
	"figure",
	"table",
	"code",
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
export function markdownNumbering(
	attributes: Record<string, unknown>,
): NumberingConfig {
	const result: NumberingConfig = {};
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
	for (const object of root.querySelectorAll("[data-tp-numbering-title]"))
		object.removeAttribute("data-tp-numbering-title");
	for (const marker of root.querySelectorAll("[data-tp-numbering-generated]"))
		marker.remove();
	for (const meta of root.querySelectorAll(
		"template[data-tp-numbering],script[data-tp-numbering-runtime]",
	))
		meta.remove();
}
export function applyDocumentNumbering(
	root: ParentNode,
	initialConfig?: NumberingConfig,
): void {
	let config = initialConfig;
	// This function is self-contained so the same implementation can run in exported HTML.
	const kinds = [
		"section",
		"figure",
		"table",
		"code",
		"exercise",
		"example",
	] as const;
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
	if (!config || !kinds.some((k) => config?.[k]?.enabled)) return;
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
	if (heading?.enabled) {
		const rawMax = Number(heading.maxLevel);
		const max = Math.min(6, Math.max(1, Number.isInteger(rawMax) ? rawMax : 6));
		const candidate = Array.isArray(heading.start)
			? heading.start
			: [positive(heading.start)];
		const start =
			candidate.length > 0 &&
			candidate.length <= max &&
			candidate.every((n) => Number.isSafeInteger(n) && n > 0)
				? candidate
				: [1];
		const values = Array.from(
			{ length: 6 },
			(_, i) => positive(start[i], 0) - (i === start.length - 1 ? 1 : 0),
		);
		for (const h of root.querySelectorAll("h1,h2,h3,h4,h5,h6")) {
			const level = Number(h.localName[1]);
			if (level > max || h.classList.contains("unnumbered")) continue;
			values[level - 1] = (values[level - 1] || 0) + 1;
			values.fill(0, level);
			const number =
				(heading.prefix || "") +
				values
					.slice(0, level)
					.filter((v) => v > 0)
					.join(".");
			const span = doc.createElement("span");
			span.setAttribute("data-section-number", "");
			span.setAttribute("data-tp-numbering-generated", "section");
			span.textContent = `${number} `;
			h.prepend(span);
		}
	}
	const next = {
		figure: positive(config.figure?.start),
		table: positive(config.table?.start),
		code: positive(config.code?.start),
		exercise: positive(config.exercise?.start),
		example: positive(config.example?.start),
	};
	for (const object of root.querySelectorAll(
		'figure,table,[data-numbering="exercise"],[data-numbering="example"]',
	)) {
		const declared = object.getAttribute("data-numbering");
		const custom = declared === "exercise" || declared === "example";
		const question = custom && object.localName.endsWith("-question");
		const caption = custom
			? (object.querySelector(":scope > [data-numbering-caption]") ?? object)
			: object.querySelector(":scope > caption,:scope > figcaption");
		if (
			!caption ||
			object.classList.contains("unnumbered") ||
			caption.classList.contains("unnumbered")
		)
			continue;
		const kind =
			declared === "figure" ||
			declared === "table" ||
			declared === "code" ||
			declared === "exercise" ||
			declared === "example"
				? declared
				: object.localName === "table"
					? "table"
					: object.querySelector(":scope > pre")
						? "code"
						: "figure";
		const rule = config[kind];
		if (!rule?.enabled) continue;
		const value = positive(object.getAttribute("data-number"), next[kind]);
		next[kind] = value + 1;
		const label = rule.label ?? kind[0].toUpperCase() + kind.slice(1);
		const marker = doc.createElement("span");
		marker.setAttribute("data-object-number", kind);
		marker.setAttribute("data-tp-numbering-generated", kind);
		marker.textContent = `${(label ? `${label} ` : "") + (rule.prefix || "") + value}. `;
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
		const first = caption.firstElementChild;
		if (
			first?.localName === "p" &&
			![...caption.childNodes].some(
				(n) => n.nodeType === 3 && n.textContent?.trim(),
			)
		)
			first.prepend(marker);
		else caption.prepend(marker);
	}
}
export function numberDocumentHtml(
	html: string,
	config?: NumberingConfig,
): string {
	if (
		!kinds.some((k) => config?.[k]?.enabled) &&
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
	if (language === "markdown") {
		for (const kind of kinds) {
			const r = config[kind];
			if (!r?.enabled) continue;
			lines.push(`${kind}Numbering:`, "  enabled: true");
			for (const key of ["start", "maxLevel", "label", "prefix"] as const)
				if (r[key] !== undefined)
					lines.push(`  ${key}: ${JSON.stringify(r[key])}`);
		}
		return `---\n${lines.join("\n")}\n---\n\n`;
	}
	if (language === "asciidoc") {
		for (const kind of kinds) {
			const r = config[kind];
			if (!r?.enabled) continue;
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
		for (const kind of kinds) {
			const r = config[kind];
			if (!r?.enabled) continue;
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
					`   :label: ${JSON.stringify(r.label ?? kind[0].toUpperCase() + kind.slice(1))}`,
					`   :prefix: ${JSON.stringify(r.prefix ?? "")}`,
					"",
				);
		}
		return `${lines.join("\n")}\n`;
	}
	if (language === "latex") {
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
			if (!r?.enabled) continue;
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
export function extractNativeNumbering(
	input: string,
	language: string,
): { source: string; config: NumberingConfig; headingStates?: boolean[] } {
	let source = input;
	const literals: string[] = [];
	const pattern =
		language === "latex"
			? /\\begin\{(lstlisting|verbatim|Verbatim)\}[\s\S]*?\\end\{\1\}/g
			: language === "asciidoc"
				? /^(----+|\.\.\.\.+|\+\+\+\++)[^\n]*\n[\s\S]*?^\1[ \t]*$/gm
				: /(?!)/g;
	source = source.replace(pattern, (block) => {
		const id = literals.push(block) - 1;
		return `TPNUMBERINGLITERAL${id}END`;
	});
	if (language === "latex")
		source = source.replace(
			/(?<!\\)%[^\n]*/g,
			(block) => `TPNUMBERINGLITERAL${literals.push(block) - 1}END`,
		);
	const config: NumberingConfig = {};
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
			/^\.\. (sectnum|figure-numbering|table-numbering|code-numbering|exercise-numbering|example-numbering)::[^\n]*\n((?:[ \t]+[^\n]*\n|[ \t]*\n)*)/gm,
			(_all, name, body) => {
				const kind =
					name === "sectnum"
						? "section"
						: (name.split("-")[0] as
								| "figure"
								| "table"
								| "exercise"
								| "example"
								| "code"
								| "exercise"
								| "example");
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
			(all, name) =>
				config[
					name === "lstlisting"
						? "code"
						: (name as "figure" | "table" | "exercise" | "example")
				]?.enabled
					? ""
					: all,
		);
	source = source.replace(
		/TPNUMBERINGLITERAL(\d+)END/g,
		(_all, i) => literals[Number(i)] ?? _all,
	);
	return { source, config, headingStates };
}

/** Standalone HTML rerendering, including DOM insertions; no remote dependency or styles. */
export function numberingRuntimeSource(): string {
	return `(()=>{const apply=${applyDocumentNumbering.toString()};const root=document.body;const options={childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["class","data-number","data-numbering"]};const observer=new MutationObserver(()=>{observer.disconnect();apply(root);observer.observe(root,options);});apply(root);observer.observe(root,options);})();`;
}
