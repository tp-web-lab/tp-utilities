/**
 * @module l-system/l-system-parametric
 * @summary Parametric helpers for L-system v2 (tokenize/match/eval/substitute).
 *
 * Scope (MVP):
 * - Token forms: `F` or `F(1,2,x+1)`
 * - Predecessor match: symbol + arity
 * - Condition eval: JS-expression with safe identifier guard
 * - Successor rendering: replaces param vars in `Symbol(expr,...)`
 *
 * Non-goals (for now):
 * - Context-sensitive predecessors
 * - Full custom expression grammar (delegates to Function)
 */

import type { LSystemRuleV2 } from './l-system.types.js';

export interface LSystemParametricToken {
  symbol: string;
  args?: number[];
  raw: string;
}

export interface LSystemParametricEnv {
  [name: string]: number;
}

const IDENTIFIER_RE = /[A-Za-z_][A-Za-z0-9_]*/g;

export function tokenizeParametricSentence(sentence: string): LSystemParametricToken[] {
  const tokens: LSystemParametricToken[] = [];
  let index = 0;

  while (index < sentence.length) {
    const char = sentence[index];

    if (char === undefined) break;

    if (/\s/.test(char)) {
      index += 1;
      continue;
    }

    // single-char command symbols
    if ('+-[]/\\&^|'.includes(char)) {
      tokens.push({ symbol: char, raw: char });
      index += 1;
      continue;
    }

    // parse symbol head (single non-space char for compatibility)
    const symbol = char;
    index += 1;

    // parametric call?
    if (sentence[index] === '(') {
      const { content, nextIndex } = readBalancedParenContent(sentence, index);
      const argExprs = splitArgs(content);
      const args = argExprs.map((expr) => toFiniteNumber(evaluateExpression(expr, {})));
      const raw = `${symbol}(${content})`;
      tokens.push({ symbol, args, raw });
      index = nextIndex;
      continue;
    }

    tokens.push({ symbol, raw: symbol });
  }

  return tokens;
}

export function matchRuleToToken(
  rule: LSystemRuleV2,
  token: LSystemParametricToken,
): LSystemParametricEnv | null {
  if (rule.predecessor.symbol !== token.symbol) return null;

  const paramNames = rule.predecessor.params ?? [];
  const tokenArgs = token.args ?? [];

  if (paramNames.length !== tokenArgs.length) return null;

  const env: LSystemParametricEnv = {};
  for (let i = 0; i < paramNames.length; i += 1) {
    const name = paramNames[i];
    const value = tokenArgs[i];

    if (name === undefined || value === undefined) return null;
    env[name] = value;
  }

  return env;
}

export function evaluateCondition(condition: string | undefined, env: LSystemParametricEnv): boolean {
  if (condition === undefined || condition.trim() === '') return true;
  const result = evaluateExpression(condition, env);
  return Boolean(result);
}

export function renderSuccessorParametric(
  replacement: string,
  env: LSystemParametricEnv,
): string {
  // Replace each symbol call: X(expr, expr, ...)
  return replacement.replace(/([^\s(),])\(([^()]*)\)/g, (_, symbol: string, argsRaw: string) => {
    const argExprs = splitArgs(argsRaw);
    const evaluated = argExprs.map((expr) => toFiniteNumber(evaluateExpression(expr, env)));
    const renderedArgs = evaluated.map(formatNumber).join(',');
    return `${symbol}(${renderedArgs})`;
  });
}

/**
 * Expand one token raw form if needed.
 * - If token has args, keep canonical `S(a,b)`
 * - Else return symbol
 */
export function renderToken(token: LSystemParametricToken): string {
  if (token.args === undefined) return token.symbol;
  return `${token.symbol}(${token.args.map(formatNumber).join(',')})`;
}

function readBalancedParenContent(
  input: string,
  openParenIndex: number,
): { content: string; nextIndex: number } {
  // input[openParenIndex] is '('
  let depth = 0;
  let i = openParenIndex;
  let start = -1;

  while (i < input.length) {
    const ch = input[i];
    if (ch === undefined) break;

    if (ch === '(') {
      depth += 1;
      if (depth === 1) start = i + 1;
      i += 1;
      continue;
    }

    if (ch === ')') {
      depth -= 1;
      if (depth === 0) {
        const content = input.slice(start, i);
        return { content, nextIndex: i + 1 };
      }
      if (depth < 0) break;
      i += 1;
      continue;
    }

    i += 1;
  }

  throw new Error('Unbalanced parentheses in parametric token.');
}

function splitArgs(raw: string): string[] {
  const result: string[] = [];
  let depth = 0;
  let start = 0;

  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    else if (ch === ',' && depth === 0) {
      const part = raw.slice(start, i).trim();
      if (part !== '') result.push(part);
      start = i + 1;
    }
  }

  const last = raw.slice(start).trim();
  if (last !== '') result.push(last);

  return result;
}

function evaluateExpression(expr: string, env: LSystemParametricEnv): number | boolean {
  const trimmed = expr.trim();
  if (trimmed === '') {
    throw new Error('Empty expression.');
  }

  assertAllowedCharacters(trimmed);
  assertIdentifiersAreWhitelisted(trimmed, env);

  const names = Object.keys(env);
  const values = names.map((name) => env[name] ?? 0);

  // eslint-disable-next-line no-new-func
  const fn = new Function(...names, `return (${trimmed});`) as (...args: number[]) => number | boolean;
  return fn(...values);
}

function assertAllowedCharacters(expr: string): void {
  // Numbers, identifiers, operators, spaces, punctuation used in arithmetic/logical expressions.
  const allowed = /^[0-9A-Za-z_+\-*/%().,<>=!&| \t\r\n]+$/;
  if (!allowed.test(expr)) {
    throw new Error(`Unsupported characters in expression: ${expr}`);
  }
}

function assertIdentifiersAreWhitelisted(expr: string, env: LSystemParametricEnv): void {
  const allow = new Set(Object.keys(env));
  // booleans
  allow.add('true');
  allow.add('false');

  const ids = expr.match(IDENTIFIER_RE) ?? [];
  for (const id of ids) {
    if (!allow.has(id)) {
      throw new Error(`Unknown identifier in expression: ${id}`);
    }
  }
}

function toFiniteNumber(value: number | boolean): number {
  const num = typeof value === 'boolean' ? Number(value) : value;
  if (!Number.isFinite(num)) {
    throw new Error(`Expression did not evaluate to a finite number: ${String(value)}`);
  }
  return num;
}

function formatNumber(value: number): string {
  // stable compact numeric rendering
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(6)));
}