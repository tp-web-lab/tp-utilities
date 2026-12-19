/**
 * @module turtle/turtle-dsl
 * @summary Shared Turtle DSL parser/executor used by:
 * - `src/components/tp-turtle.ts`
 * - `src/markdown/extensions/turtle/index.ts`
 */

import { Turtle, type TurtleShape } from './turtle.js';

/**
 * One parsed DSL instruction.
 */
export type TurtleProgramLine =
  | {
      /** Command name used to select the instruction. */
      cmd: 'grid';
      /** Grid background color. */
      background?: string;
      /** Grid line color. */
      color?: string;
    }
  | {
      /**
       * Turtle declaration (creates and selects current turtle).
       */
      cmd: 'turtle';
      /** Drawing order of the turtle layer. */
      zIndex?: number;
      /**
       * Optional turtle name.
       */
      name?: string;
      /**
       * Optional stroke color.
       */
      color?: string;
      /**
       * Optional initial X.
       */
      x?: number;
      /**
       * Optional initial Y.
       */
      y?: number;
      /**
       * Optional initial heading in degrees.
       */
      heading?: number;
      /**
       * Optional base animation duration (ms).
       */
      duration?: number;
      /**
       * Optional animation begin offset (ms).
       */
      begin?: number;
      /**
       * Optional stroke width.
       */
      strokeWidth?: number;
      /**
       * Optional turtle head shape.
       */
      shape?: TurtleShape;
      /**
       * Optional turtle head size.
       */
      shapeSize?: number;
      /**
       * Optional speed in [1..10].
       */
      speed?: number;
    }
  | {
      /**
       * Style mutation for current turtle.
       */
      cmd: 'style';
      /** Drawing order of the turtle layer. */
      zIndex?: number;
      /**
       * Optional stroke color.
       */
      color?: string;
      /**
       * Optional stroke width.
       */
      strokeWidth?: number;
      /**
       * Optional turtle head shape.
       */
      shape?: TurtleShape;
      /**
       * Optional turtle head size.
       */
      shapeSize?: number;
      /**
       * Optional duration override.
       */
      duration?: number;
      /**
       * Optional begin override.
       */
      begin?: number;
      /**
       * Optional speed in [1..10].
       */
      speed?: number;
    }
  | {
      /**
       * Selects current turtle by name.
       */
      cmd: 'use';
      /**
       * Turtle name.
       */
      name: string;
    }
  | {
      /**
       * Forward / move command.
       */
      cmd: 'forward';
      /**
       * Distance to move.
       */
      value: number;
      /**
       * Whether to draw while moving.
       */
      draw: boolean;
    }
  | {
      /**
       * Left turn command.
       */
      cmd: 'left';
      /**
       * Angle in degrees.
       */
      value: number;
    }
  | {
      /**
       * Right turn command.
       */
      cmd: 'right';
      /**
       * Angle in degrees.
       */
      value: number;
    }
  | {
      /**
       * Absolute goto command.
       */
      cmd: 'goto';
      /**
       * Target X.
       */
      x: number;
      /**
       * Target Y.
       */
      y: number;
      /**
       * Whether to draw while moving.
       */
      draw: boolean;
    }
  | {
      /**
       * Push state.
       */
      cmd: 'push';
    }
  | {
      /**
       * Pop state.
       */
      cmd: 'pop';
    };

/**
 * Internal macro definition.
 */
type MacroDef = {
  /**
   * Macro name.
   */
  name: string;
  /**
   * Positional parameters.
   */
  params: string[];
  /**
   * Macro body lines.
   */
  body: string[];
};

/**
 * Expands macro/repeat pipeline from raw DSL source.
 *
 * @param source - Raw DSL source.
 * @returns Fully expanded DSL source.
 */
export function expandProgram(source: string): string {
  return expandRepeats(expandMacros(source));
}

/**
 * Parses expanded DSL into executable instructions.
 *
 * @param source - Expanded DSL source.
 * @returns Program instructions.
 */
export function parseProgram(source: string): TurtleProgramLine[] {
  const out: TurtleProgramLine[] = [];

  for (const raw of source.split(/\r?\n/)) {
    const line = stripComment(raw).trim();
    if (!line) continue;

    if (/^goto\s*\(/i.test(line)) {
      const m = line.match(/^goto\s*\((.*)\)\s*$/i);
      if (!m) throw new Error('Invalid goto syntax. Expected: goto(x,y,draw)');

      const parts = splitArgs(m[1] ?? '');
      if (parts.length < 2 || parts.length > 3) {
        throw new Error('Invalid goto args. Expected 2 or 3 args: goto(x,y,draw)');
      }

      out.push({
        cmd: 'goto',
        x: readRequiredExprNumber(parts[0], 'goto x'),
        y: readRequiredExprNumber(parts[1], 'goto y'),
        draw: parts[2] === undefined ? true : readBoolean(parts[2], 'goto draw'),
      });
      continue;
    }

    const [cmdRaw = '', ...rest] = line.split(/\s+/);
    const cmd = cmdRaw.toLowerCase();

    if (cmd === 'grid') {
      const kv = readKvTokens(rest);
      out.push({ cmd: 'grid', background: kv.background, color: kv.color });
      continue;
    }

    if (cmd === 'turtle') {
      const brace = line.match(/^turtle\s*\{([^}]*)\}\s*$/i);
      const argText = brace ? (brace[1] ?? '') : rest.join(' ');
      const kv = readKvTokens(tokenizeArgs(argText));

      out.push({
        cmd: 'turtle',
        name: kv.name,
        zIndex: readExprNum(kv['z-index']),
        color: kv.color,
        x: readExprNum(kv.x),
        y: readExprNum(kv.y),
        heading: readExprNum(kv.heading),
        duration: readExprNum(kv.duration),
        begin: readExprNum(kv.begin),
        strokeWidth: readExprNum(kv.strokewidth),
        shape: readShape(kv.shape),
        shapeSize: readExprNum(kv.shapesize),
        speed: readExprNum(kv.speed),
      });
      continue;
    }

    if (cmd === 'style' || cmd === 'set') {
      const kv = readKvTokens(rest);
      out.push({
        cmd: 'style',
        zIndex: readExprNum(kv['z-index']),
        color: kv.color,
        strokeWidth: readExprNum(kv.strokewidth),
        shape: readShape(kv.shape),
        shapeSize: readExprNum(kv.shapesize),
        duration: readExprNum(kv.duration),
        begin: readExprNum(kv.begin),
        speed: readExprNum(kv.speed),
      });
      continue;
    }

    if (cmd === 'use') {
      const name = rest[0]?.trim();
      if (!name) throw new Error('Missing turtle name for use');
      out.push({ cmd: 'use', name });
      continue;
    }

    if (cmd === 'forward') {
      out.push({ cmd: 'forward', value: readRequiredExprNumber(rest.join(' '), 'forward'), draw: true });
      continue;
    }

    if (cmd === 'move') {
      out.push({ cmd: 'forward', value: readRequiredExprNumber(rest.join(' '), 'move'), draw: false });
      continue;
    }

    if (cmd === 'left') {
      out.push({ cmd: 'left', value: readRequiredExprNumber(rest.join(' '), 'left') });
      continue;
    }

    if (cmd === 'right') {
      out.push({ cmd: 'right', value: readRequiredExprNumber(rest.join(' '), 'right') });
      continue;
    }

    if (cmd === 'push') {
      out.push({ cmd: 'push' });
      continue;
    }

    if (cmd === 'pop') {
      out.push({ cmd: 'pop' });
      continue;
    }

    throw new Error(`Unknown turtle command: ${cmd}`);
  }

  return out;
}

/**
 * Executes parsed program in shared Turtle scene.
 *
 * @param lines - Program instructions.
 * @param mode - Rendering mode.
 */
export function executeProgram(
  lines: TurtleProgramLine[],
  mode: 'animated' | 'static' = 'animated',
  timeOffsetMs = 0,
): void {
  Turtle.clearScene();

  let current = new Turtle({
    style: { shape: 'none', durationMs: 0 },
  });

  const turtlesByName = new Map<string, Turtle>();

  for (const line of lines) {
    switch (line.cmd) {
      case 'grid':
        Turtle.setGrid({ background: line.background, color: line.color });
        break;
      case 'turtle': {
        const baseDuration = line.duration ?? 1200;
        const speedRaw = line.speed;
        const animate = mode === 'animated';
        const speed = speedRaw !== undefined && Number.isFinite(speedRaw) && speedRaw > 0
          ? clamp(speedRaw, 1, 10)
          : 6; // reasonable default
        const speedFactor = 11 - speed;

        const created = new Turtle({
          x: line.x ?? 0,
          y: line.y ?? 0,
          headingRad: degToRad(line.heading ?? 0),
          style: {
            zIndex: line.zIndex ?? 0,
            stroke: line.color && line.color.trim() !== '' ? line.color : 'currentColor',
            durationMs: animate ? Math.max(1, Math.round(baseDuration * speedFactor)) : 0,
            beginMs: animate ? (line.begin ?? 0) + timeOffsetMs : 0,
            strokeWidth: line.strokeWidth ?? 2,
            shape: line.shape ?? 'triangle',
            shapeSize: line.shapeSize ?? 12,
          },
        });

        current = created;
        if (line.name?.trim()) turtlesByName.set(line.name, created);
        break;
      }

      case 'style': {
        const patch: Parameters<typeof current.setStyle>[0] = {};

        if (line.zIndex !== undefined) patch.zIndex = line.zIndex;
        if (line.color !== undefined) patch.stroke = line.color;
        if (line.strokeWidth !== undefined) patch.strokeWidth = line.strokeWidth;
        if (line.shape !== undefined) patch.shape = line.shape;
        if (line.shapeSize !== undefined) patch.shapeSize = line.shapeSize;
        if (line.begin !== undefined) patch.beginMs = line.begin + timeOffsetMs;

        if (line.duration !== undefined) {
          if (mode === 'animated' && line.speed !== undefined && Number.isFinite(line.speed) && line.speed > 0) {
            const s = clamp(line.speed, 1, 10);
            patch.durationMs = Math.max(1, Math.round(line.duration * (11 - s)));
          } else {
            patch.durationMs = mode === 'animated' ? Math.max(0, Math.round(line.duration)) : 0;
          }
        }

        if (mode === 'static') {
          patch.durationMs = 0;
          patch.beginMs = 0;
        }

        current.setStyle(patch);
        break;
      }

      case 'use': {
        const target = turtlesByName.get(line.name);
        if (!target) throw new Error(`Unknown turtle name: ${line.name}`);
        current = target;
        break;
      }

      case 'forward':
        current.forward(line.value, line.draw);
        break;
      case 'left':
        current.left(line.value);
        break;
      case 'right':
        current.right(line.value);
        break;
      case 'goto':
        current.goto(line.x, line.y, line.draw);
        break;
      case 'push':
        current.push();
        break;
      case 'pop':
        current.pop();
        break;
    }
  }
}

/**
 * Expands macro definitions/calls from source.
 *
 * Supports:
 * - recursive macro calls
 * - pseudo-instruction `if(expr, then, else)` evaluated at expansion time
 *
 * Guards:
 * - max recursion depth
 * - max expanded line count
 *
 * Notes:
 * - `then` / `else` branches can be:
 *   - a raw DSL line: `forward 10`
 *   - a macro call line: `call foo(1,2)`
 *   - a quoted DSL line: `"call foo(1,2)"`
 */
function expandMacros(source: string): string {
  const lines = source.split(/\r?\n/);
  const macros = new Map<string, MacroDef>();
  const topLevel: string[] = [];

  // Safety guards against infinite recursion / runaway expansion
  const MAX_MACRO_DEPTH = 64;
  const MAX_EXPANDED_LINES = 200_000;

  // 1) Collect macro definitions, keep non-definition lines for expansion
  for (let i = 0; i < lines.length; i += 1) {
    const raw = stripComment(lines[i] ?? '').trim();
    if (!raw) continue;

    const defMatch = raw.match(/^define\s+([a-z_]\w*)\s*\(([^)]*)\)\s*\{$/i);
    if (defMatch) {
      const name = (defMatch[1] ?? '').toLowerCase();
      const params = (defMatch[2] ?? '')
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);

      const body: string[] = [];
      let depth = 1;
      i += 1;

      while (i < lines.length) {
        const trimmed = stripComment(lines[i] ?? '').trim();
        const opens = (trimmed.match(/\{/g) ?? []).length;
        const closes = (trimmed.match(/\}/g) ?? []).length;

        if (depth === 1 && trimmed === '}') break;

        if (trimmed) body.push(trimmed);
        depth += opens - closes;
        if (depth <= 0) break;
        i += 1;
      }

      macros.set(name, { name, params, body });
      continue;
    }

    topLevel.push(raw);
  }

  const out: string[] = [];
  let expandedCount = 0;

  const pushLine = (line: string): void => {
    expandedCount += 1;
    if (expandedCount > MAX_EXPANDED_LINES) {
      throw new Error(
        `Macro expansion exceeded ${MAX_EXPANDED_LINES} lines (possible infinite recursion).`,
      );
    }
    out.push(line);
  };

  const expandLine = (inputLine: string, depth: number, callStack: string[]): void => {
    const line = stripComment(inputLine).trim();
    if (!line) return;

    if (depth > MAX_MACRO_DEPTH) {
      const chain = callStack.join(' -> ');
      throw new Error(
        `Macro recursion depth exceeded (${MAX_MACRO_DEPTH}).${chain ? ` Call chain: ${chain}` : ''}`,
      );
    }

    // --- pseudo instruction: if(expr, then, else) ---
    // Examples:
    //   if(n, "call foo()", "forward 1")
    //   if(n-1, call foo(n-1), call term())
    const ifMatch = line.match(/^if\s*\((.*)\)\s*$/i);
    if (ifMatch) {
      const args = splitArgs(ifMatch[1] ?? '');
      if (args.length !== 3) {
        throw new Error('if(expr, then, else) expects exactly 3 arguments');
      }

      const conditionExpr = (args[0] ?? '').trim();
      const thenBranchRaw = (args[1] ?? '').trim();
      const elseBranchRaw = (args[2] ?? '').trim();

      const conditionValue = evalSimpleExpr(conditionExpr);
      const chosen = conditionValue !== 0 ? thenBranchRaw : elseBranchRaw;
      const branchLine = unquoteDslLine(chosen);

      expandLine(branchLine, depth + 1, [...callStack, 'if']);
      return;
    }

    // --- macro call ---
    const callMatch = line.match(/^call\s+([a-z_]\w*)\s*\((.*)\)\s*$/i);
    if (callMatch) {
      const name = (callMatch[1] ?? '').toLowerCase();
      const args = splitArgs(callMatch[2] ?? '');
      const macro = macros.get(name);

      if (!macro) throw new Error(`Unknown macro: ${name}`);
      if (args.length !== macro.params.length) {
        throw new Error(`Macro ${name} expects ${macro.params.length} args, got ${args.length}`);
      }

      const bindings = new Map<string, string>();
      macro.params.forEach((p, idx) => bindings.set(p, args[idx] ?? ''));

      for (const bodyLine of macro.body) {
        const substituted = replaceParams(bodyLine, bindings);
        expandLine(substituted, depth + 1, [...callStack, name]);
      }
      return;
    }

    // --- plain DSL line ---
    pushLine(line);
  };

  // 2) Expand top-level lines recursively
  for (const line of topLevel) {
    expandLine(line, 0, []);
  }

  return out.join('\n');
}

/**
 * Removes matching single/double quotes around a DSL branch line.
 *
 * @param value - Raw branch string.
 * @returns Unquoted branch line if quoted, else trimmed original.
 */
function unquoteDslLine(value: string): string {
  const v = value.trim();
  if (v.length >= 2) {
    const first = v[0];
    const last = v[v.length - 1];
    if ((first === '"' && last === '"') || (first === '\'' && last === '\'')) {
      return v.slice(1, -1);
    }
  }
  return v;
}

/**
 * Expands repeat forms from source.
 *
 * @param source - Source after macro expansion.
 * @returns Source with repeats expanded.
 */
function expandRepeats(source: string): string {
  const lines = source.split(/\r?\n/);
  return expandRepeatLines(lines, 0).lines.join('\n');
}

/**
 * Recursively expands repeat blocks and one-line repeats.
 *
 * @param lines - Source lines.
 * @param startIndex - Start index.
 * @returns Expanded lines and next index.
 */
function expandRepeatLines(
  lines: string[],
  startIndex: number,
): { lines: string[]; nextIndex: number } {
  const out: string[] = [];
  let i = startIndex;

  while (i < lines.length) {
    const raw = stripComment(lines[i] ?? '').trim();

    if (raw === '}') return { lines: out, nextIndex: i + 1 };
    if (!raw) {
      i += 1;
      continue;
    }

    const oneLine = raw.match(/^repeat\s*\(\s*(.+?)\s*,\s*(.+)\)\s*$/i);
    if (oneLine) {
      const times = readRequiredExprNumber(oneLine[1] ?? '', 'repeat');
      const command = (oneLine[2] ?? '').trim();

      if (!Number.isInteger(times) || times < 0) throw new Error('repeat count must be a non-negative integer');
      if (!command) throw new Error('repeat(n, cmd) requires a command');

      for (let k = 0; k < times; k += 1) out.push(command);
      i += 1;
      continue;
    }

    const blockStart = raw.match(/^repeat\s*\(\s*(.+?)\s*\)\s*\{\s*$/i);
    if (blockStart) {
      const times = readRequiredExprNumber(blockStart[1] ?? '', 'repeat');
      if (!Number.isInteger(times) || times < 0) throw new Error('repeat count must be a non-negative integer');

      const inner = expandRepeatLines(lines, i + 1);
      for (let k = 0; k < times; k += 1) out.push(...inner.lines);
      i = inner.nextIndex;
      continue;
    }

    out.push(raw);
    i += 1;
  }

  return { lines: out, nextIndex: i };
}

/**
 * Splits text by spaces into non-empty tokens.
 *
 * @param input - Raw text.
 * @returns Token list.
 */
function tokenizeArgs(input: string): string[] {
  return input.trim().split(/\s+/).filter(Boolean);
}

/**
 * Parses `key=value` tokens into lowercase-key object.
 *
 * @param parts - Token list.
 * @returns Key/value map.
 */
function readKvTokens(parts: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of parts) {
    const idx = p.indexOf('=');
    if (idx <= 0) continue;
    out[p.slice(0, idx).toLowerCase()] = p.slice(idx + 1);
  }
  return out;
}

/**
 * Splits comma arguments while respecting nested parentheses.
 *
 * @param input - Raw args text.
 * @returns Args list.
 */
function splitArgs(input: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let current = '';

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i] ?? '';
    if (ch === '(') depth += 1;
    if (ch === ')') depth = Math.max(0, depth - 1);

    if (ch === ',' && depth === 0) {
      const v = current.trim();
      if (v) out.push(v);
      current = '';
      continue;
    }

    current += ch;
  }

  const tail = current.trim();
  if (tail) out.push(tail);
  return out;
}

/**
 * Replaces macro parameter identifiers with bound values.
 *
 * @param line - Input line.
 * @param bindings - Param/value bindings.
 * @returns Replaced line.
 */
function replaceParams(line: string, bindings: Map<string, string>): string {
  let out = line;
  for (const [k, v] of bindings) {
    out = out.replace(new RegExp(`\\b${escapeRegex(k)}\\b`, 'g'), v);
  }
  return out;
}

/**
 * Escapes regex metacharacters.
 *
 * @param value - Plain text.
 * @returns Escaped text.
 */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Removes trailing `#` comment from line.
 *
 * @param line - Raw line.
 * @returns Line without trailing comment.
 */
function stripComment(line: string): string {
  const idx = line.indexOf('#');
  return idx >= 0 ? line.slice(0, idx) : line;
}

/**
 * Parses optional numeric expression.
 *
 * @param v - Expression text.
 * @returns Parsed number or `undefined`.
 */
function readExprNum(v: string | undefined): number | undefined {
  if (v === undefined) return undefined;
  return evalSimpleExpr(v);
}

/**
 * Parses required numeric expression.
 *
 * @param v - Expression text.
 * @param label - Error label.
 * @returns Parsed number.
 */
function readRequiredExprNumber(v: string | undefined, label: string): number {
  if (v === undefined || v.trim() === '') {
    throw new Error(`Missing numeric arg for ${label}`);
  }
  return evalSimpleExpr(v);
}

/**
 * Parses boolean-like DSL values.
 *
 * Accepted truthy: `true`, `1`, `yes`  
 * Accepted falsy: `false`, `0`, `no`
 *
 * @param v - Raw value.
 * @param label - Error label.
 * @returns Parsed boolean.
 */
function readBoolean(v: string, label: string): boolean {
  const n = v.trim().toLowerCase();
  if (n === 'true' || n === '1' || n === 'yes') return true;
  if (n === 'false' || n === '0' || n === 'no') return false;
  throw new Error(`Invalid boolean for ${label}: ${v}`);
}

/**
 * Evaluates a simple arithmetic expression.
 *
 * Supported:
 * - numbers
 * - `+ - * /`
 * - parentheses
 * - unary `+` and `-`
 *
 * @param expr - Expression text.
 * @returns Numeric result.
 */
function evalSimpleExpr(expr: string): number {
  const s = expr.replace(/\s+/g, '');
  if (!s) throw new Error('Empty numeric expression');

  if (!/^[0-9+\-*/().]+$/.test(s)) {
    throw new Error(`Invalid characters in numeric expression: "${expr}"`);
  }

  const tokens = tokenizeExpr(s);
  let i = 0;

  const parseExpression = (): number => {
    let v = parseTerm();
    while (i < tokens.length && (tokens[i] === '+' || tokens[i] === '-')) {
      const op = tokens[i];
      if (op === undefined) break;
      i += 1;
      const rhs = parseTerm();
      v = op === '+' ? v + rhs : v - rhs;
    }
    return v;
  };

  const parseTerm = (): number => {
    let v = parseFactor();
    while (i < tokens.length && (tokens[i] === '*' || tokens[i] === '/')) {
      const op = tokens[i];
      if (op === undefined) break;
      i += 1;
      const rhs = parseFactor();
      if (op === '*') {
        v *= rhs;
      } else {
        if (rhs === 0) throw new Error(`Division by zero in expression: "${expr}"`);
        v /= rhs;
      }
    }
    return v;
  };

  const parseFactor = (): number => {
    const tk = tokens[i];
    if (tk === undefined) throw new Error(`Unexpected end of expression: "${expr}"`);

    if (tk === '+') {
      i += 1;
      return parseFactor();
    }
    if (tk === '-') {
      i += 1;
      return -parseFactor();
    }

    if (tk === '(') {
      i += 1;
      const v = parseExpression();
      if (tokens[i] !== ')') throw new Error(`Missing closing parenthesis in expression: "${expr}"`);
      i += 1;
      return v;
    }

    if (isNumberToken(tk)) {
      i += 1;
      const n = Number(tk);
      if (!Number.isFinite(n)) throw new Error(`Invalid number in expression: "${expr}"`);
      return n;
    }

    throw new Error(`Unexpected token "${tk}" in expression: "${expr}"`);
  };

  const result = parseExpression();
  if (i !== tokens.length) {
    throw new Error(`Unexpected token "${tokens[i] ?? ''}" in expression: "${expr}"`);
  }
  if (!Number.isFinite(result)) {
    throw new Error(`Invalid numeric result for expression: "${expr}"`);
  }

  return result;
}

/**
 * Tokenizes compact arithmetic expression into numbers/operators/parens.
 *
 * @param s - Compact expression.
 * @returns Token list.
 */
function tokenizeExpr(s: string): string[] {
  const tokens: string[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (ch === undefined) throw new Error(`Unexpected end while tokenizing expression "${s}"`);

    if ('+-*/()'.includes(ch)) {
      tokens.push(ch);
      i += 1;
      continue;
    }

    if (isDigit(ch) || ch === '.') {
      let j = i + 1;
      while (j < s.length) {
        const cj = s[j];
        if (cj === undefined) break;
        if (!isDigit(cj) && cj !== '.') break;
        j += 1;
      }

      const num = s.slice(i, j);
      if (!/^\d*\.?\d+$/.test(num)) {
        throw new Error(`Invalid number token "${num}" in expression "${s}"`);
      }

      tokens.push(num);
      i = j;
      continue;
    }

    throw new Error(`Invalid token "${ch}" in expression "${s}"`);
  }

  return tokens;
}

/**
 * Checks whether a character is an ASCII digit.
 *
 * @param ch - Character.
 * @returns `true` for `[0-9]`.
 */
function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

/**
 * Checks whether token is a supported number literal.
 *
 * @param tk - Token text.
 * @returns `true` if numeric.
 */
function isNumberToken(tk: string): boolean {
  return /^\d*\.?\d+$/.test(tk);
}

/**
 * Converts degrees to radians.
 *
 * @param v - Degrees.
 * @returns Radians.
 */
function degToRad(v: number): number {
  return (v * Math.PI) / 180;
}

/**
 * Clamps value in `[min, max]`.
 *
 * @param v - Input value.
 * @param min - Lower bound.
 * @param max - Upper bound.
 * @returns Clamped value.
 */
function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Parses shape literal into `TurtleShape`.
 *
 * @param v - Raw shape text.
 * @returns Parsed shape or `undefined`.
 */
function readShape(v: string | undefined): TurtleShape | undefined {
  if (v === undefined) return undefined;
  const s = v.toLowerCase();
  if (s === 'triangle' || s === 'square' || s === 'circle' || s === 'arrow' || s === 'turtle' || s === 'rabbit' || s === 'none') {
    return s;
  }
  throw new Error(`Invalid shape: ${v}`);
}