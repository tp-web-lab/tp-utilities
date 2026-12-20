import { test } from "node:test";
import assert from "node:assert/strict";
import { dedent, normalizeLineEndings } from "@tp/tp-utilities/text";
import {
	escapeHtml,
	escapeHtmlAttribute,
	escapeHtmlText,
} from "@tp/tp-utilities/html";
import {
	normalizeSourcePath,
	resolveSourcePath,
	tryFetchSourceText,
	fetchSourceText,
	fetchSourceFile,
} from "@tp/tp-utilities/resources";
import {
	splitClueLabel,
	splitClueParts,
	normalizeClueKey,
} from "@tp/tp-utilities/games/crossword";
import { createTurtleReplay } from "@tp/tp-utilities/turtle";
import { isIframeMessage } from "@tp/tp-utilities/iframe";

test("dedent preserves relative indentation and internal empty lines", () => {
	assert.equal(dedent("\r\n\t x\r\n  \r\n\t   y\r\n"), "x\n\n  y");
	assert.equal(dedent("  \n\t"), "");
	assert.equal(normalizeLineEndings("a\rb\r\nc\n"), "a\nb\nc\n");
});
test("HTML text and attribute quotes retain distinct encodings", () => {
	const raw = "<&>\"'";
	assert.equal(escapeHtmlText(raw), "&lt;&amp;&gt;\"'");
	assert.equal(escapeHtmlAttribute(raw), "&lt;&amp;&gt;&quot;'");
	assert.equal(escapeHtml(raw), "&lt;&amp;&gt;&quot;&#39;");
});
test("crossword clues retain labels and accented sentence boundaries", () => {
	const { label, text } = splitClueLabel(" a2. Un. Été. 42 ");
	assert.equal(normalizeClueKey(label), "A2");
	assert.deepEqual(splitClueParts(text), ["Un.", "Été.", "42"]);
	assert.deepEqual(splitClueLabel(" No label "), {
		label: "",
		text: "No label",
	});
	assert.deepEqual(splitClueParts(" "), [""]);
});
test("Turtle frames interpolate both movement types across speed changes", () => {
	const lines = [
		{ cmd: "turtle", x: 2, y: 3, speed: 10 },
		{ cmd: "right", value: 90 },
		{ cmd: "forward", value: 4 },
		{ cmd: "style", speed: 9 },
		{ cmd: "goto", x: 8, y: 7 },
	];
	const replay = createTurtleReplay(lines);
	assert.equal(replay.totalCost, 16);
	assert.equal(replay.targetMs, 6000);
	assert.equal(replay.buildPartialLines(2).at(-1).value, 2);
	assert.deepEqual(replay.buildPartialLines(10).at(-1), {
		cmd: "goto",
		x: 5,
		y: 7,
	});
	assert.deepEqual(replay.buildPartialLines(16), lines);
	assert.equal(createTurtleReplay([]).totalCost, 0);
	assert.equal(
		createTurtleReplay([{ cmd: "forward", value: 100000 }]).targetMs,
		30000,
	);
});
test("virtual paths clamp at the root and retain literal names", () => {
	assert.equal(
		resolveSourcePath("/book/a/doc.md", "../b/./a b.md#one"),
		"/book/b/a b.md#one",
	);
	assert.equal(resolveSourcePath("/book/doc.md", "/x/../y"), "/y");
	assert.equal(normalizeSourcePath("../../../a//b"), "/a/b");
});
test("source readers distinguish empty documents, HTTP errors, fallback pages and offline probes", async (t) => {
	const mock = t.mock.method(globalThis, "fetch", async (url, init) => {
		if (url === "offline") throw Error("offline");
		if (url === "missing") return new Response("", { status: 404 });
		return new Response(url === "index" ? "<html>" : "");
	});
	assert.equal((await fetchSourceText("empty")).source, "");
	await assert.rejects(
		fetchSourceText("missing"),
		/Could not load missing \(HTTP 404\)/,
	);
	assert.equal(await tryFetchSourceText("empty"), "");
	assert.equal(
		await tryFetchSourceText("index", (_, s) => s.startsWith("<html>")),
		null,
	);
	for (const name of ["offline", "missing"])
		assert.equal(await tryFetchSourceText(name), null);
	await fetchSourceFile("doc", { cache: "reload" });
	assert.equal(mock.mock.calls.at(-1).arguments[1].cache, "reload");
	assert.equal(mock.mock.calls.at(-2).arguments[1].cache, "no-store");
});
test("iframe messages require a live matching window", () => {
	const source = {};
	assert.equal(isIframeMessage({ source }, { contentWindow: source }), true);
	assert.equal(isIframeMessage({ source }, { contentWindow: {} }), false);
	assert.equal(
		isIframeMessage({ source: null }, { contentWindow: null }),
		false,
	);
});
