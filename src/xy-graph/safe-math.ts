// safe-math.ts

/** Numeric values keyed by variable name for expression evaluation. */
export type VariableMap = Record<string, number>;

/**
 * Simple mathematical evaluator.
 *
 * Important :
 * - this is not a complete parser;
 * - it only replaces a few known functions;
 * - it blocks dangerous characters;
 * - it prevents access to window, document, globalThis, etc.
 *
 * For a robust version, replace this function with a real mathematical expression parser.
 */
export function evaluateMathExpression(
  expression: string,
  variables: VariableMap,
): number {
  const allowedPattern = /^[0-9+\-*/().,\s_a-zA-Z]+$/;

  if (!allowedPattern.test(expression)) {
    throw new Error(`Forbidden expression: ${expression}`);
  }

  const constants: VariableMap = {
    PI: Math.PI,
    E: Math.E,
  };

  const functions: Record<string, (...values: number[]) => number> = {
    abs: Math.abs,
    acos: Math.acos,
    acosh: Math.acosh,
    asin: Math.asin,
    asinh: Math.asinh,
    atan: Math.atan,
    atanh: Math.atanh,
    ceil: Math.ceil,
    cos: Math.cos,
    cosh: Math.cosh,
    exp: Math.exp,
    floor: Math.floor,
    log: Math.log,
    max: Math.max,
    min: Math.min,
    pow: Math.pow,
    random: Math.random,
    round: Math.round,
    sin: Math.sin,
    sinh: Math.sinh,
    sqrt: Math.sqrt,
    tan: Math.tan,
    tanh: Math.tanh,
  };

  const names = [
    ...Object.keys(constants),
    ...Object.keys(functions),
    ...Object.keys(variables),
  ];

  const values = [
    ...Object.values(constants),
    ...Object.values(functions),
    ...Object.values(variables),
  ];

  const fn = new Function(
    ...names,
    `"use strict"; return (${expression});`,
  );

  const result = fn(...values);

  if (typeof result !== "number" || !Number.isFinite(result)) {
    throw new Error(`Invalid result for: ${expression}`);
  }

  return result;
}