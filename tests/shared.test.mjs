import assert from "node:assert/strict";
import { test } from "node:test";
import { rewriteOnce } from "@tp/tp-utilities/l-system";
import { renderLorem } from "@tp/tp-utilities/lorem";
import { loadScript, loadStylesheet } from "@tp/tp-utilities/resources";

test("preserves the two historical Lorem sequences and list layouts", () => {
	const options = {
		seed: 0,
		length: 1,
		wordsPerSentence: 5,
		sentencesPerParagraph: 1,
	};
	for (const [profile, word, indent] of [
		["default", "dolorem", "  "],
		["asciidoc", "doloremque", ""],
	]) {
		const render = (type) => renderLorem({ ...options, type }, profile);
		const text = `Eleifend ab ${word} convallis iure.`;
		assert.equal(render("p"), `<p>${text}</p>`);
		assert.equal(render("sentence"), text);
		assert.equal(
			render("title"),
			profile === "default"
				? "Eleifend Ab Dolorem Convallis Iure"
				: "Eleifend Ab Doloremque Convallis Iure",
		);
		for (const tag of ["ol", "ul"])
			assert.equal(
				render(tag),
				`<${tag}>\n${indent}<li>${text}</li>\n</${tag}>`,
			);
		assert.equal(
			render("dl"),
			profile === "default"
				? "<dl>\n  <dt>Ab</dt>\n  <dd>Dolorem convallis iure maximus nibh.</dd>\n</dl>"
				: "<dl>\n<dt>Ab</dt>\n<dd>Doloremque convallis iure maxime nibh.</dd>\n</dl>",
		);
	}
});

test("weighted L-system branches retain the seeded sequence", () => {
	assert.equal(
		rewriteOnce("FFFFFFFF", {
			seed: 42,
			rules: new Map(),
			rulesV2: [
				{
					predecessor: { symbol: "F" },
					branches: [
						{ weight: 1, replacement: "A" },
						{ weight: 1, replacement: "B" },
					],
				},
			],
		}),
		"BAAAABAA",
	);
});

function page() {
	const nodes = new Set();
	return {
		baseURI: "https://example.test/guide/",
		head: { append: (element) => nodes.add(element) },
		get scripts() {
			return [...nodes].filter((node) => node.localName === "script");
		},
		getElementById: (id) => [...nodes].find((node) => node.id === id),
		querySelectorAll: () =>
			[...nodes].filter((node) => node.localName === "link"),
		createElement(localName) {
			const element = Object.assign(new EventTarget(), {
				localName,
				remove: () => nodes.delete(element),
			});
			return element;
		},
	};
}

test("shares loads within one document, isolates frames and retries failures", async () => {
	const a = page(),
		b = page();
	const first = loadScript(a, "engine.js");
	assert.equal(first, loadScript(a, "./engine.js"));
	const separate = loadScript(b, "engine.js");
	assert.notEqual(first, separate);
	b.scripts[0].dispatchEvent(new Event("load"));
	await separate;
	a.scripts[0].dispatchEvent(new Event("error"));
	await assert.rejects(first, /Unable to load/);
	assert.equal(a.scripts.length, 0);
	const retry = loadScript(a, "engine.js");
	a.scripts[0].dispatchEvent(new Event("load"));
	await retry;
	await loadScript(a, "engine.js");
	assert.equal(a.scripts.length, 1);
});

test("times out without removing host scripts and reuses loaded styles", async () => {
	const doc = page();
	const host = doc.createElement("script");
	host.id = "existing";
	doc.head.append(host);
	await assert.rejects(
		loadScript(doc, "a.js", { id: "existing", timeoutMs: 5 }),
		/Timed out/,
	);
	assert.equal(doc.scripts[0], host);
	const style = loadStylesheet(doc, "theme.css");
	assert.equal(loadStylesheet(doc, "theme.css"), style);
	const link = doc.querySelectorAll()[0];
	assert.equal(link.rel, "stylesheet");
	link.dispatchEvent(new Event("load"));
	await style;
});
