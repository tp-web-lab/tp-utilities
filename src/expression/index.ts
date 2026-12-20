/**
 * Compile numeric formulas once and reuse them with different inputs.
 *
 * @example
 * ~~~typescript
 * import { compileMathExpression } from "@tp/tp-utilities/expression";
 * const curve = compileMathExpression("sin(PI*x) + x^2");
 * console.log(curve({ x: 0 }));
 * ~~~
 * @module expression
 */
import { parse } from "./parser.js";

/** Numeric values keyed by variable name for expression evaluation. */
export type VariableMap = Record<string, number>;

/**
 * The default math profile supports PI, E, named functions and powers (^ or **).
 * Arithmetic restricts formulas to numbers, variables, parentheses and +, -, *, /.
 * GRIN uses x, y, n0, pi, e, unary functions and ^ with signed bases.
 */
export type MathProfile = "math" | "arithmetic" | "grin";

/**
 * Parse a formula without executing JavaScript or resolving global names.
 * @param source - Formula with explicit multiplication.
 * @param profile - Grammar to use. Defaults to math.
 * @returns A reusable evaluator. Missing variables and non-finite results throw.
 */
export function compileMathExpression(
	source: string,
	profile: MathProfile = "math",
): (variables: VariableMap) => number {
	if (profile === "math" && !/^[0-9+\-*/^().,\s_a-zA-Z]+$/.test(source))
		throw new Error(`Forbidden expression: ${source}`);
	const evaluate = parse(source, profile);
	return (variables) => {
		const value = evaluate(variables);
		if (typeof value !== "number" || !Number.isFinite(value))
			throw new Error(`Invalid result for: ${source}`);
		return value;
	};
}

/**
 * Evaluate one formula using the default math profile.
 * @param expression - Formula to evaluate.
 * @param variables - Named numeric inputs.
 * @returns The finite numeric result.
 */
export function evaluateMathExpression(
	expression: string,
	variables: VariableMap = {},
): number {
	return compileMathExpression(expression)(variables);
}
