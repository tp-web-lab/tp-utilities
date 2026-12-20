import assert from "node:assert/strict";
import { test } from "node:test";
import {
	compileMathExpression,
	evaluateMathExpression as evaluate,
} from "@tp/tp-utilities/expression";
import {
	evaluateMathExpression,
	sampleXYGraph,
} from "@tp/tp-utilities/xy-graph";
import {
	evaluateCondition,
	renderSuccessorParametric,
} from "../dist/l-system/l-system-parametric.js";

test("the XY entry point shares the evaluator and compiled formulas reuse inputs", () => {
	assert.equal(evaluateMathExpression, evaluate);
	const formula = compileMathExpression(
		"max(pow(x,2), 1) + sin(PI/2) + log(E)",
	);
	assert.equal(formula({ x: -3 }), 11);
	assert.equal(formula({ x: 0 }), 3);
	assert.equal(evaluate("2^3^2 - 2**-1"), 511.5);
	assert.equal(evaluate("-.5 + 2e-2 * 5"), -0.4);
	assert.equal(evaluate("-2^2"), -4);
});

test("incomplete expressions, JS access and non-finite results fail", () => {
	for (const source of [
		"",
		"1 +",
		"(2+3",
		"2 3",
		"1.2.3",
		"x.y",
		"Math.sin(0)",
		"constructor(1)",
		"globalThis",
		"x=2",
		"1,2",
		"1/0",
		"sqrt(-1)",
	])
		assert.throws(() => evaluate(source, { x: 1 }));
	assert.throws(
		() => evaluate("x", Object.create({ x: 2 })),
		/Unknown identifier/,
	);
	assert.throws(() => evaluate("x", { x: "2" }));
});

test("arithmetic and optical profiles keep separate vocabularies and precedence", () => {
	const arithmetic = compileMathExpression("2 * -(x - 3)", "arithmetic");
	assert.equal(arithmetic({ x: 1 }), 4);
	for (const source of ["sin(1)", "2^3", "2**3"])
		assert.throws(() => compileMathExpression(source, "arithmetic"));
	const optics = compileMathExpression("n0 + -y^2 + cos(pi) + log(e)", "grin");
	assert.equal(optics({ n0: 1.5, y: 2 }), 5.5);
	for (const source of ["PI", "z", "max(x,y)", "sin(x,y)", "x**2"])
		assert.throws(() => compileMathExpression(source, "grin"));
});

test("sampling ignores a singularity or malformed curve independently", () => {
	const [curve, invalid] = sampleXYGraph({
		kind: "xyFunctionGraph",
		samples: 3,
		xAxis: [-1, 1],
		functions: [
			{ label: "inverse", expression: "1/x" },
			{ label: "error", expression: "1+" },
		],
	});
	assert.deepEqual(curve.points, [
		{ x: -1, y: -1 },
		{ x: 1, y: 1 },
	]);
	assert.deepEqual(invalid.points, []);
});

test("parametric rules keep comparisons, short circuiting and numeric conversion", () => {
	assert.equal(
		evaluateCondition("x % 2 == 0 && !(x <= 1) || false", { x: 4 }),
		true,
	);
	assert.equal(evaluateCondition("x > 0 && x < 3", { x: 4 }), false);
	assert.equal(
		renderSuccessorParametric("F(x**2,x>0,true==1,true===1,2||3)", { x: 3 }),
		"F(9,1,1,0,2)",
	);
	assert.throws(
		() => evaluateCondition("true || missing", {}),
		/Unknown identifier/,
	);
	assert.throws(() => evaluateCondition("x=3", { x: 1 }));
	assert.throws(() => renderSuccessorParametric("F(1/0)", {}), /finite number/);
});
