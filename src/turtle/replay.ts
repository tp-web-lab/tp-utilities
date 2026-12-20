import type { TurtleProgramLine } from "./turtle-dsl.js";

/** Precomputed movement costs for replaying a parsed drawing. */
export interface TurtleReplay {
	/** Length weighted by the speed of each movement. */
	readonly totalCost: number;
	/** Suggested replay duration in milliseconds. */
	readonly targetMs: number;
	/** Return commands through the requested cost, interpolating the last movement. */
	buildPartialLines(budget: number): TurtleProgramLine[];
}

function clampSpeed(value = 6): number {
	return Number.isFinite(value) ? Math.max(1, Math.min(10, value)) : 6;
}

/** Calculate the movement timeline once for all animation frames. */
export function createTurtleReplay(
	lines: readonly TurtleProgramLine[],
): TurtleReplay {
	const segments: {
		index: number;
		start: number;
		cost: number;
		x: number;
		y: number;
	}[] = [];
	let totalCost = 0,
		speed = 6,
		x = 0,
		y = 0,
		heading = 0;
	for (const [index, cmd] of lines.entries()) {
		switch (cmd.cmd) {
			case "turtle":
				x = cmd.x ?? 0;
				y = cmd.y ?? 0;
				heading = cmd.heading ?? 0;
				speed = clampSpeed(cmd.speed);
				break;
			case "style":
				if (cmd.speed !== undefined) speed = clampSpeed(cmd.speed);
				break;
			case "left":
				heading -= cmd.value;
				break;
			case "right":
				heading += cmd.value;
				break;
			case "forward":
			case "goto": {
				const angle = (heading * Math.PI) / 180;
				const nextX =
					cmd.cmd === "goto" ? cmd.x : x + Math.cos(angle) * cmd.value;
				const nextY =
					cmd.cmd === "goto" ? cmd.y : y + Math.sin(angle) * cmd.value;
				const cost =
					Math.max(0.001, Math.hypot(nextX - x, nextY - y)) * (11 - speed);
				segments.push({ index, start: totalCost, cost, x, y });
				totalCost += cost;
				x = nextX;
				y = nextY;
				break;
			}
		}
	}
	return {
		totalCost,
		targetMs: Math.min(30000, Math.max(6000, totalCost * 0.9)),
		buildPartialLines(budget) {
			const segment = segments.find((item) => budget < item.start + item.cost);
			if (!segment) return lines.slice();
			const { index, start, cost, x, y } = segment;
			const t = Math.max(0, (budget - start) / cost);
			const cmd = lines[index];
			const result = lines.slice(0, index);
			if (cmd?.cmd === "forward") result.push({ ...cmd, value: cmd.value * t });
			if (cmd?.cmd === "goto")
				result.push({ ...cmd, x: x + (cmd.x - x) * t, y: y + (cmd.y - y) * t });
			return result;
		},
	};
}
