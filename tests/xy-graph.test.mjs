import assert from "node:assert/strict";
import { test } from "node:test";
import {
	parseXYGraph,
	renderXYGraph,
	sampleXYGraph,
} from "@tp/tp-utilities/xy-graph";

const source = `x-axis = [-5, 5]
y-axis = [-5, 5]
curve Sine = function(x, sin(x))
curve Rose = polar(t, 2*cos(3*t))
curve Ellipse = parametric(t, 3*cos(t), 2*sin(t))`;

test("mixed curves retain ordering, legends and the default sampling intervals", () => {
	const plot = parseXYGraph(source);
	assert.equal(plot.kind, "xyMixedGraph");
	assert.deepEqual(plot.thetaAxis, [0, 2 * Math.PI]);
	assert.deepEqual(plot.tAxis, [0, 2 * Math.PI]);
	const curves = sampleXYGraph(plot);
	assert.deepEqual(
		curves.map((c) => c.label),
		["Sine", "Rose", "Ellipse"],
	);
	assert.ok(curves.every((c) => c.points.length === plot.samples));
	assert.deepEqual(
		curves.map((c) => c.points[0].x),
		[-5, 2, 3],
	);
	const svg = renderXYGraph(source);
	for (const legend of [
		"Sine : y = sin(x)",
		"Rose : r = 2*cos(3*t)",
		"Ellipse : { x = 3*cos(t); y = 2*sin(t) }",
	]) {
		assert.ok(svg.includes(legend), legend);
	}
});

test("sampling ranges, styles, annotations and animations remain independent", () => {
	const plot = parseXYGraph(`curve P = polar(t, 2) style=dashed
curve Q = parametric(t, t, t*t)
curve F = function(x, x, range=[-3, 1])
curve R = polar(t, 1, range=[0, PI])
theta-axis = [0, PI/2]
t-axis = [1, 3]
x-axis = [-2, 2]
samples = 3
point O = (0,0)
point A = (1,1)
vector v = vector(O,A)
anim = ["Q", ["P", "R"], "F", "v"]`);
	const [p, q, f, r] = sampleXYGraph(plot);
	assert.equal(p.lineStyle, "dashed");
	assert.equal(p.points.at(-1).y, 2);
	assert.deepEqual(q.points.at(-1), { x: 3, y: 9 });
	assert.deepEqual(
		f.points.map((point) => point.x),
		[-2, -0.5, 1],
	);
	assert.equal(r.points.at(-1).x, -1);
	assert.deepEqual(plot.anim, ["Q", ["P", "R"], "F", "v"]);
	assert.deepEqual(plot.vectors[0], { label: "v", x: 0, y: 0, dx: 1, dy: 1 });
});

test("legacy headers retain their meaning and mixed curves require distinct names", () => {
	assert.deepEqual(
		parseXYGraph('xyPolarGraph\nfunctions [["R","2"]]'),
		parseXYGraph("curve R = polar(t, 2)"),
	);
	assert.throws(() => parseXYGraph(`xyFunctionGraph\n${source}`), /header/);
	assert.throws(
		() => parseXYGraph(`${source}\nfunctions = [["a","x"]]`),
		/named curve/,
	);
	assert.throws(
		() => parseXYGraph(`${source}\npoint Rose = (0,0)`),
		/Duplicate/,
	);
	assert.throws(
		() => parseXYGraph(`${source}\nanim = ["missing"]`),
		/Unknown anim/,
	);
});
