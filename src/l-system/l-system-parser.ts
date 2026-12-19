/**
 * @module l-system/l-system-parser
 * @summary Parser for textual L-system definitions.
 */

import type {
  LSystemDefinition,
  LSystemParserOptions,
  LSystemOrientationMode,
  LSystemRuleV2,
  LSystemRuleBranch,
} from './l-system.types.js';

const DEFAULT_ITERATIONS = 4;
const DEFAULT_ANGLE_DEG = 90;
const DEFAULT_STEP = 10;

/** Parse an L-system description into an axiom, rules and drawing settings. */
export function parseLSystem(
  source: string,
  options: LSystemParserOptions = {},
): LSystemDefinition {
  const iterations = options.defaultIterations ?? DEFAULT_ITERATIONS;
  const angleDeg = options.defaultAngleDeg ?? DEFAULT_ANGLE_DEG;
  const step = options.defaultStep ?? DEFAULT_STEP;

  let axiom = '';
  let resolvedIterations = iterations;
  let resolvedAngle = angleDeg;
  let resolvedStep = step;
  let orientation: LSystemOrientationMode | undefined;
  let drawSymbols: string[] | undefined;
  let moveSymbols: string[] | undefined;
  let seed: number | undefined;

  const rules = new Map<string, string>();
  const rulesV2: LSystemRuleV2[] = [];

  for (const rawLine of source.split(/\r?\n/)) {
    const line = stripComment(rawLine).trim();
    if (line === '') continue;

    const directive = readDirective(line);

    if (directive !== null) {
      const { key, value } = directive;

      switch (key) {
        // dans switch(key)
        case 'label':
          // ignoré volontairement (directive de présentation)
          continue;
        case 'axiom':
          axiom = value.trim();
          continue;
        case 'iterations':
          resolvedIterations = readInteger(value, 'iterations');
          continue;
        case 'angle':
          resolvedAngle = readNumber(value, 'angle');
          continue;
        case 'step':
          resolvedStep = readNumber(value, 'step');
          continue;
        case 'orientation':
          orientation = readOrientation(value);
          continue;
        case 'draw':
          drawSymbols = readSymbolList(value);
          continue;
        case 'move':
          moveSymbols = readSymbolList(value);
          continue;
        case 'seed':
          seed = readNumber(value, 'seed');
          continue;
        case 'rule': {
          const legacy = readRuleValueLegacy(value);
          if (legacy !== null) {
            rules.set(legacy.symbol, legacy.replacement);
            continue;
          }

          const v2 = readRuleValueV2(value);
          if (v2 !== null) {
            rulesV2.push(v2);

            // projection legacy when possible (simple single-symbol deterministic)
            const p = v2.predecessor;
            const firstBranch = v2.branches[0];

            if (
              (p.params?.length ?? 0) === 0 &&
              !v2.condition &&
              v2.branches.length === 1 &&
              firstBranch !== undefined
            ) {
              rules.set(p.symbol, firstBranch.replacement);
            }

            continue;
          }

          throw new Error(`Invalid rule: ${value}`);
        }
        default:
          if (options.strict === true) {
            throw new Error(`Unknown directive: ${key}`);
          }
          continue;
      }
    }

    if (options.strict === true) {
      throw new Error(`Invalid line: ${line}`);
    }
  }

  if (axiom.trim() === '') {
    throw new Error('Missing required directive: axiom');
  }

  return {
    axiom,
    iterations: resolvedIterations,
    angleDeg: resolvedAngle,
    step: resolvedStep,
    rules,
    rulesV2: rulesV2.length > 0 ? rulesV2 : undefined,
    seed,
    orientation,
    drawSymbols,
    moveSymbols,
  };
}

function readRuleValueLegacy(value: string): { symbol: string; replacement: string } | null {
  const groups = readRegexGroupTuple2(value, /^(\S)\s*=>\s*(.*)$/);
  if (groups === null) return null;
  const [symbol, replacement] = groups;
  return { symbol, replacement };
}

function readRuleValueV2(value: string): LSystemRuleV2 | null {
  const match = value.match(/^(\S)(?:\(([^)]*)\))?(?:\s*:\s*(.*?))?\s*=>\s*(.+)$/);
  if (match === null) return null;

  const symbol = match[1];
  const rawParams = match[2];
  const rawCondition = match[3];
  const rawRhs = match[4];

  if (!symbol || !rawRhs) return null;

  // ✅ params désormais autorisés
  const params = rawParams
    ? rawParams.split(',').map((x) => x.trim()).filter((x) => x.length > 0)
    : undefined;

  const branches = rawRhs
    .split('|')
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
    .map<LSystemRuleBranch>((part) => {
      const w = part.match(/^([0-9]*\.?[0-9]+)\s*:\s*(.+)$/);
      if (w === null) return { replacement: part };

      const rawWeight = w[1];
      const rawReplacement = w[2];

      if (rawWeight === undefined || rawReplacement === undefined) {
        return { replacement: part };
      }

      return { weight: Number(rawWeight), replacement: rawReplacement.trim() };
    });

  if (branches.length === 0) return null;

  return {
    predecessor: { symbol, params },
    condition: rawCondition?.trim() || undefined,
    branches,
  };
}

/**
 * Removes trailing `# ...` comments from one line.
 *
 * @param line - Raw line.
 * @returns Line without trailing comment part.
 */
function stripComment(line: string): string {
  const hash = line.indexOf('#');

  return hash >= 0 ? line.slice(0, hash) : line;
}

/**
 * Reads one directive line (`key: value`).
 *
 * @param line - Normalized source line.
 * @returns Parsed directive or `null`.
 */
function readDirective(line: string): { key: string; value: string } | null {
  const groups = readRegexGroupTuple2(
    line,
    /^([a-z][a-z0-9_-]*)\s*:\s*(.+)$/i,
  );

  if (groups === null) {
    return null;
  }

  const [key, value] = groups;

  return {
    key: key.toLowerCase(),
    value,
  };
}

/**
 * Reads exactly 2 required capture groups as a typed tuple.
 *
 * @param input - Input string.
 * @param pattern - RegExp with at least 2 capture groups.
 * @returns `[group1, group2]` or `null`.
 */
function readRegexGroupTuple2(
  input: string,
  pattern: RegExp,
): [string, string] | null {
  const match = input.match(pattern);

  if (match === null) {
    return null;
  }

  const first = match[1];
  const second = match[2];

  if (first === undefined || second === undefined) {
    return null;
  }

  return [first, second];
}

/**
 * Parses and validates a non-negative integer.
 *
 * @param value - Raw string.
 * @param label - Field name used in error message.
 * @returns Parsed integer.
 */
function readInteger(value: string, label: string): number {
  const parsed = Number(value.trim());

  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`Invalid ${label}: ${value}`);
  }

  return parsed;
}

/**
 * Parses and validates a finite number.
 *
 * @param value - Raw string.
 * @param label - Field name used in error message.
 * @returns Parsed number.
 */
function readNumber(value: string, label: string): number {
  const parsed = Number(value.trim());

  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }

  return parsed;
}

/**
 * Parses orientation value.
 *
 * @param value - Raw orientation string.
 * @returns Valid orientation.
 */
function readOrientation(value: string): LSystemOrientationMode {
  const normalized = value.trim().toLowerCase();

  if (
    normalized === 'east' ||
    normalized === 'north' ||
    normalized === 'west' ||
    normalized === 'south'
  ) {
    return normalized;
  }

  throw new Error(`Invalid orientation: ${value}`);
}

/**
 * Parses one comma-separated list of one-character symbols.
 *
 * @param value - Raw symbol list.
 * @returns Symbol list.
 */
function readSymbolList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length === 1);
}