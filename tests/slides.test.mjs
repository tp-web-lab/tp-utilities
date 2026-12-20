import assert from "node:assert/strict";
import { test } from "node:test";
import { SlideNavigation } from "@tp/tp-utilities/slides";

test("empty and single-slide decks stop at both boundaries", () => {
	const deck = new SlideNavigation();
	for (const direction of [-1, 1])
		assert.equal(deck.move(direction).kind, "end");
	deck.load(0, 1);
	for (const direction of [-1, 1])
		assert.equal(deck.move(direction).kind, "end");
	for (const args of [
		[0, 0],
		[-1, 1],
		[1, 1],
		[0.2, 2],
		[0, Infinity],
	])
		assert.throws(() => deck.load(...args), RangeError);
	assert.equal(deck.index, 0);
	assert.equal(deck.count, 1);
});

test("groups are distinct, numeric and reversible, and previews never consume steps", () => {
	const deck = new SlideNavigation();
	deck.load(0, 1, [10, 2, 2, 0, -1, 1.2, NaN, Infinity]);
	assert.equal(deck.stepCount, 2);
	assert.deepEqual(deck.preview(1), { kind: "step", step: 2, visible: true });
	assert.equal(deck.progress, 0);
	assert.equal(deck.move(1).step, 2);
	assert.equal(deck.move(1).step, 10);
	assert.equal(deck.move(1).kind, "end");
	assert.deepEqual(deck.move(-1), { kind: "step", step: 10, visible: false });
	deck.restart();
	assert.equal(deck.progress, 0);
	assert.equal(deck.move(-1).kind, "end");
});

test("a slide request is committed only after loading, including backward entry", () => {
	const deck = new SlideNavigation();
	deck.load(1, 3);
	const target = deck.move(-1);
	assert.deepEqual(target, { kind: "slide", index: 0, revealAll: true });
	assert.equal(deck.index, 1);
	assert.deepEqual(deck.move(-1), target);
	deck.load(target.index, 3, [4, 7], target.revealAll);
	assert.equal(deck.progress, 2);
	assert.equal(deck.move(-1).step, 7);
	assert.equal(deck.move(1).step, 7);
	assert.deepEqual(deck.move(1), { kind: "slide", index: 1, revealAll: false });
	deck.load(2, 3, [4]);
	assert.equal(deck.progress, 0);
	assert.equal(deck.move(1).step, 4);
	assert.equal(deck.move(1).kind, "end");
});

test("a complete traversal reverses exactly across empty and grouped slides", () => {
	const steps = [[4, 1, 1], [], [3], [5, 7]];
	const deck = new SlideNavigation();
	deck.load(0, steps.length, steps[0]);
	function traverse(direction) {
		const positions = [];
		for (let i = 0; i < 10; i++) {
			positions.push([deck.index, deck.progress]);
			const change = deck.move(direction);
			if (change.kind === "end") return positions;
			if (change.kind === "slide")
				deck.load(
					change.index,
					steps.length,
					steps[change.index],
					change.revealAll,
				);
		}
		assert.fail("Traversal did not stop");
	}
	const forward = traverse(1);
	assert.equal(forward.length, 9);
	assert.deepEqual(traverse(-1), forward.reverse());
});

test("compact counters number stages from one and omit them on plain slides", () => {
	const deck = new SlideNavigation();
	const counters = [];
	for (const [index, steps] of [[], [1], [7]].entries()) {
		deck.load(index, 3, steps);
		counters.push(deck.counter);
		if (deck.move(1).kind === "step") counters.push(deck.counter);
	}
	assert.deepEqual(counters, ["1/3", "2.1/3", "2.2/3", "3.1/3", "3.2/3"]);
	deck.load(1, 3, [1], true);
	assert.equal(deck.counter, "2.2/3");
	deck.restart();
	assert.equal(deck.counter, "2.1/3");
});
