/**
 * @module l-system/l-system-turtle
 * @summary Turtle interpreter converting L-system sentences to segments.
 */

import type {
  LSystemDefinition,
  LSystemSegment,
  LSystemTurtleResult,
  LSystemTurtleState,
  LSystemBounds,
} from './l-system.types.js';

/**
 * Interprets an expanded sentence using turtle graphics semantics.
 *
 * Commands (default):
 * - draw symbols: `F`, `G` (or `definition.drawSymbols`)
 * - move symbols: `M` (or `definition.moveSymbols`)
 * - `+`: turn left by angle
 * - `-`: turn right by angle
 * - `[`: push state
 * - `]`: pop state
 *
 * Parametric support (MVP):
 * - `F(12)` / `G(12)` / `M(12)` => step override = 12
 * - `+(30)` => turn left 30 degrees
 * - `-(30)` => turn right 30 degrees
 *
 * @param sentence - Expanded L-system sentence.
 * @param definition - L-system definition with angle/step/options.
 * @returns Turtle interpretation result.
 */
export function interpretLSystemTurtle(
  sentence: string,
  definition: LSystemDefinition,
): LSystemTurtleResult {
  const draw = new Set(definition.drawSymbols ?? ['F', 'G']);
  const move = new Set(definition.moveSymbols ?? ['M']);
  const defaultAngleRad = toRadians(definition.angleDeg);
  const stack: LSystemTurtleState[] = [];
  const segments: LSystemSegment[] = [];

  let state: LSystemTurtleState = {
    x: 0,
    y: 0,
    headingRad: readInitialHeading(definition.orientation),
  };

  const boundsTracker = createBoundsTracker(state.x, state.y);
  const tokens = tokenizeTurtleSentence(sentence);

  for (const token of tokens) {
    const symbol = token.symbol;
    const firstArg = token.args[0];

    if (draw.has(symbol)) {
      const distance =
        firstArg !== undefined && Number.isFinite(firstArg)
          ? firstArg
          : definition.step;

      const next = forward(state, distance);
      segments.push({
        x1: state.x,
        y1: state.y,
        x2: next.x,
        y2: next.y,
      });
      state = next;
      boundsTracker.include(state.x, state.y);
      continue;
    }

    if (move.has(symbol)) {
      const distance =
        firstArg !== undefined && Number.isFinite(firstArg)
          ? firstArg
          : definition.step;

      state = forward(state, distance);
      boundsTracker.include(state.x, state.y);
      continue;
    }

    if (symbol === '+') {
      const angleRad =
        firstArg !== undefined && Number.isFinite(firstArg)
          ? toRadians(firstArg)
          : defaultAngleRad;

      state = { ...state, headingRad: state.headingRad + angleRad };
      continue;
    }

    if (symbol === '-') {
      const angleRad =
        firstArg !== undefined && Number.isFinite(firstArg)
          ? toRadians(firstArg)
          : defaultAngleRad;

      state = { ...state, headingRad: state.headingRad - angleRad };
      continue;
    }

    if (symbol === '[') {
      stack.push({ ...state });
      continue;
    }

    if (symbol === ']') {
      const restored = stack.pop();
      if (restored !== undefined) {
        state = restored;
        boundsTracker.include(state.x, state.y);
      }
    }
  }

  return {
    segments,
    bounds: boundsTracker.toBounds(),
    state,
  };
}

interface TurtleToken {
  symbol: string;
  args: number[];
}

/**
 * Tokenizes sentence into command tokens.
 * Supports symbols with optional numeric args: S(1,2)
 */
function tokenizeTurtleSentence(sentence: string): TurtleToken[] {
  const tokens: TurtleToken[] = [];
  let index = 0;

  while (index < sentence.length) {
    const char = sentence[index];
    if (char === undefined) break;

    if (/\s/.test(char)) {
      index += 1;
      continue;
    }

    const symbol = char;
    index += 1;

    if (sentence[index] === '(') {
      const parsed = readBalancedParenContent(sentence, index);
      index = parsed.nextIndex;

      const args = splitArgs(parsed.content)
        .map((raw) => Number(raw.trim()))
        .filter((value) => Number.isFinite(value));

      tokens.push({ symbol, args });
      continue;
    }

    tokens.push({ symbol, args: [] });
  }

  return tokens;
}

function readBalancedParenContent(
  input: string,
  openParenIndex: number,
): { content: string; nextIndex: number } {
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
        return {
          content: input.slice(start, i),
          nextIndex: i + 1,
        };
      }
      if (depth < 0) break;
      i += 1;
      continue;
    }

    i += 1;
  }

  throw new Error('Unbalanced parentheses in turtle sentence.');
}

function splitArgs(raw: string): string[] {
  const result: string[] = [];
  let depth = 0;
  let start = 0;

  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];

    if (ch === '(') {
      depth += 1;
      continue;
    }

    if (ch === ')') {
      depth -= 1;
      continue;
    }

    if (ch === ',' && depth === 0) {
      result.push(raw.slice(start, i));
      start = i + 1;
    }
  }

  result.push(raw.slice(start));
  return result;
}

function readInitialHeading(
  orientation: LSystemDefinition['orientation'],
): number {
  switch (orientation) {
    case 'north':
      return -Math.PI / 2;
    case 'west':
      return Math.PI;
    case 'south':
      return Math.PI / 2;
    default:
      return 0;
  }
}

function forward(state: LSystemTurtleState, step: number): LSystemTurtleState {
  return {
    x: state.x + Math.cos(state.headingRad) * step,
    y: state.y + Math.sin(state.headingRad) * step,
    headingRad: state.headingRad,
  };
}

function toRadians(valueDeg: number): number {
  return (valueDeg * Math.PI) / 180;
}

function createBoundsTracker(x: number, y: number): {
  include(x: number, y: number): void;
  toBounds(): LSystemBounds;
} {
  let minX = x;
  let minY = y;
  let maxX = x;
  let maxY = y;

  return {
    include(nextX, nextY) {
      minX = Math.min(minX, nextX);
      minY = Math.min(minY, nextY);
      maxX = Math.max(maxX, nextX);
      maxY = Math.max(maxY, nextY);
    },
    toBounds() {
      return {
        minX,
        minY,
        maxX,
        maxY,
        width: maxX - minX,
        height: maxY - minY,
      };
    },
  };
}

