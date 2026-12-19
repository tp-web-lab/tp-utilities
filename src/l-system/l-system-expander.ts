/**
 * @module l-system/l-system-expander
 * @summary Rewrite engine for L-system string expansion.
 */

import type { LSystemDefinition, LSystemExpansion } from './l-system.types.js';
import {
  tokenizeParametricSentence,
  matchRuleToToken,
  evaluateCondition,
  renderSuccessorParametric,
  renderToken,
} from './l-system-parametric.js';

const MAX_SENTENCE_LENGTH = 200_000;

/** Expand the axiom for the configured number of iterations. */
export function expandLSystem(definition: LSystemDefinition): LSystemExpansion {
  let sentence = definition.axiom;

  for (let index = 0; index < definition.iterations; index += 1) {
    sentence = rewriteOnce(sentence, definition);

    if (sentence.length > MAX_SENTENCE_LENGTH) {
      throw new Error(
        `Expanded sentence too large at iteration ${index + 1} (${sentence.length} chars)`,
      );
    }
  }

  return {
    sentence,
    iterations: definition.iterations,
    axiom: definition.axiom,
  };
}

/** Apply one parallel rewrite to the input sentence. */
export function rewriteOnce(
  sentence: string,
  definition: Pick<LSystemDefinition, 'rules' | 'rulesV2' | 'seed'>,
): string {
  const tokens = tokenizeParametricSentence(sentence);
  const rand = mulberry32((definition.seed ?? 0) + sentence.length);

  let output = '';

  for (const token of tokens) {
    const applied = applyV2Rule(token, definition.rulesV2 ?? [], rand);
    if (applied !== null) {
      output += applied;
      continue;
    }

    // legacy fallback only for non-parametric one-char symbols
    if (token.args === undefined) {
      const legacy = definition.rules.get(token.symbol);
      if (legacy !== undefined) {
        output += legacy;
        continue;
      }
    }

    output += renderToken(token);
  }

  return output;
}

function applyV2Rule(
  token: { symbol: string; args?: number[]; raw: string },
  rulesV2: readonly NonNullable<LSystemDefinition['rulesV2']>[number][],
  rand: () => number,
): string | null {
  const matching = rulesV2.filter((rule) => {
    const env = matchRuleToToken(rule, token);
    if (env === null) return false;
    return evaluateCondition(rule.condition, env);
  });

  const first = matching[0];
  if (first === undefined) return null;

  const env = matchRuleToToken(first, token);
  if (env === null) return null;

  const replacement = pickBranch(first.branches, rand);
  return renderSuccessorParametric(replacement, env);
}

function pickBranch(
  branches: readonly { weight?: number; replacement: string }[],
  rand: () => number,
): string {
  const first = branches[0];
  if (first === undefined) {
    return '';
  }

  if (branches.length === 1) {
    return first.replacement;
  }

  const weighted = branches.map((b) => ({ w: b.weight ?? 1, r: b.replacement }));
  const total = weighted.reduce((sum, b) => sum + b.w, 0);

  if (total <= 0) {
    return first.replacement;
  }

  let t = rand() * total;
  for (const b of weighted) {
    t -= b.w;
    if (t <= 0) return b.r;
  }

  const last = weighted[weighted.length - 1];
  return last?.r ?? first.replacement;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}