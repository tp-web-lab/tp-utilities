/**
 * @module game-life/game-life-dsl
 * @summary Parser + expander for a minimal Game of Life DSL used by markdown/component layers.
 *
 * @remarks
 * ## Grammar (overview)
 *
 * The language is line-oriented. Empty lines and trailing `# ...` comments are ignored.
 *
 * ### 1) Grid declaration
 * Must appear before state-editing commands.
 *
 * - `grid width=<int> height=<int> [fill=<cell>]`
 *
 * Examples:
 * - `grid width=40 height=24`
 * - `grid width=80 height=40 fill=0`
 *
 * ### 2) Cell editing commands
 *
 * - `set <x> <y> <value>`
 * - `alive <x> <y>`
 * - `dead <x> <y>`
 *
 * ### 3) Row pattern
 *
 * - `row <x> <y> <pattern>`
 *
 * Pattern chars:
 * - Alive: `*`, `1`, `O`, `o`, `X`, `x`
 * - Dead: `.`, `0`, `_`, `-`
 * - Spaces/tabs are ignored inside the pattern
 *
 * ### 4) Multi-line pattern block
 *
 * - `pattern(<x>,<y>) {`
 * - `  <pattern-row-1>`
 * - `  <pattern-row-2>`
 * - `  ...`
 * - `}`
 *
 * ### 5) Macros
 *
 * Definition:
 * - `define <name>(<param1>, <param2>, ...) {`
 * - `  ...body lines...`
 * - `}`
 *
 * Invocation:
 * - `call <name>(<arg1>, <arg2>, ...)`
 *
 * Parameter replacement is textual and uses whole-word matching.
 *
 * ### 6) Repeats
 *
 * One-line:
 * - `repeat(<count>, <command>)`
 *
 * Block:
 * - `repeat(<count>) {`
 * - `  ...commands...`
 * - `}`
 *
 * `count` must be a non-negative integer.
 *
 * ### 7) Numeric expressions
 *
 * Integer arguments may use arithmetic expressions with:
 * - numbers
 * - `+ - * /`
 * - parentheses
 * - unary `+` / `-`
 */

import { createGrid, setCell, type Cell, type GameLifeGrid } from './game-life.js';

/**
 * One parsed DSL instruction.
 */
export type GameLifeProgramLine =
  | {
      /** Command name used to select the instruction. */
      cmd: 'grid';
      /** Number of columns. */
      width: number;
      /** Number of rows. */
      height: number;
      /** Initial state of every cell. */
      fill?: Cell;
    }
  | {
      /** Command name used to select the instruction. */
      cmd: 'set';
      /** Starting column. */
      x: number;
      /** Starting row. */
      y: number;
      /** New cell state. */
      value: Cell;
    }
  | {
      /** Command name used to select the instruction. */
      cmd: 'alive';
      /** Starting column. */
      x: number;
      /** Starting row. */
      y: number;
    }
  | {
      /** Command name used to select the instruction. */
      cmd: 'dead';
      /** Starting column. */
      x: number;
      /** Starting row. */
      y: number;
    }
  | {
      /** Command name used to select the instruction. */
      cmd: 'row';
      /** Starting column. */
      x: number;
      /** Starting row. */
      y: number;
      /** Pattern of live and dead cells. */
      pattern: string;
    }
  | {
      /** Command name used to select the instruction. */
      cmd: 'pattern';
      /** Starting column. */
      x: number;
      /** Starting row. */
      y: number;
      /** Pattern rows from top to bottom. */
      rows: string[];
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
 * Expands a raw program by applying macro expansion then repeat expansion.
 *
 * @param source - Raw DSL source.
 * @returns Expanded source.
 */
export function expandProgram(source: string): string {
  return expandRepeats(expandMacros(source));
}

/**
 * Parses expanded source into typed instructions.
 *
 * @param source - Expanded DSL source.
 * @returns Parsed instruction list.
 */
export function parseProgram(source: string): GameLifeProgramLine[] {
  const out: GameLifeProgramLine[] = [];
  const lines = source.split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const raw0 = lines[i] ?? '';
    const raw = stripComment(raw0).trim();
    if (!raw) continue;

    // pattern(x,y) {
    const p = raw.match(/^pattern\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)\s*\{$/i);
    if (p) {
      const x = readRequiredExprInt(p[1], 'pattern x');
      const y = readRequiredExprInt(p[2], 'pattern y');

      const blockRows: string[] = [];
      i += 1;

      while (i < lines.length) {
        const bodyRaw = stripComment(lines[i] ?? '');
        const t = bodyRaw.trim();
        if (t === '}') break;
        if (t !== '') blockRows.push(t);
        i += 1;
      }

      if (blockRows.length === 0) throw new Error('Empty pattern block');
      out.push({ cmd: 'pattern', x, y, rows: blockRows });
      continue;
    }

    const [cmdRaw = '', ...rest] = raw.split(/\s+/);
    const cmd = cmdRaw.toLowerCase();

    if (cmd === 'grid') {
      const kv = readKvTokens(rest);
      const width = readRequiredInt(kv.width, 'grid width');
      const height = readRequiredInt(kv.height, 'grid height');
      const fillRaw = kv.fill;
      const fill = fillRaw === undefined ? undefined : readCellValue(fillRaw, 'grid fill');
      out.push({ cmd: 'grid', width, height, fill });
      continue;
    }

    if (cmd === 'set') {
      const x = readRequiredExprInt(rest[0], 'set x');
      const y = readRequiredExprInt(rest[1], 'set y');
      const value = readCellValue(rest[2], 'set value');
      out.push({ cmd: 'set', x, y, value });
      continue;
    }

    if (cmd === 'alive') {
      const x = readRequiredExprInt(rest[0], 'alive x');
      const y = readRequiredExprInt(rest[1], 'alive y');
      out.push({ cmd: 'alive', x, y });
      continue;
    }

    if (cmd === 'dead') {
      const x = readRequiredExprInt(rest[0], 'dead x');
      const y = readRequiredExprInt(rest[1], 'dead y');
      out.push({ cmd: 'dead', x, y });
      continue;
    }

    if (cmd === 'row') {
      const spaced = raw.match(/^row\s+(\S+)\s+(\S+)\s+(.+)$/i);
      const paren = raw.match(/^row\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)\s+(.+)$/i);
      const m = spaced ?? paren;
      if (!m) {
        throw new Error(`Invalid row syntax. Expected: row <x> <y> <pattern>. Got: "${raw}"`);
      }

      const x = readRequiredExprInt(m[1], 'row x');
      const y = readRequiredExprInt(m[2], 'row y');
      const pattern = (m[3] ?? '').trim();
      if (!pattern) throw new Error(`Missing row pattern in: "${raw}"`);

      out.push({ cmd: 'row', x, y, pattern });
      continue;
    }

    throw new Error(`Unknown game-life command: ${cmd}`);
  }

  return out;
}

/**
 * Executes parsed instructions and returns the final grid.
 *
 * @param lines - Parsed instructions.
 * @returns Final grid state.
 */
export function executeProgram(lines: GameLifeProgramLine[]): GameLifeGrid {
  let grid: GameLifeGrid | null = null;

  for (const line of lines) {
    if (line.cmd === 'grid') {
      grid = createGrid(line.width, line.height, line.fill ?? 0);
      continue;
    }

    if (grid === null) {
      throw new Error('Program must start with "grid width=... height=..."');
    }

    if (line.cmd === 'set') {
      setCell(grid, line.x, line.y, line.value);
      continue;
    }

    if (line.cmd === 'alive') {
      setCell(grid, line.x, line.y, 1);
      continue;
    }

    if (line.cmd === 'dead') {
      setCell(grid, line.x, line.y, 0);
      continue;
    }

    if (line.cmd === 'row') {
      applyRowPattern(grid, line.x, line.y, line.pattern);
      continue;
    }

    if (line.cmd === 'pattern') {
      applyPatternRows(grid, line.x, line.y, line.rows);
    }
  }

  if (grid === null) {
    throw new Error('Missing grid declaration');
  }

  return grid;
}

/**
 * Applies one textual row pattern at `(x, y)`.
 *
 * @param grid - Target grid.
 * @param x - Start X.
 * @param y - Target Y.
 * @param pattern - Pattern row text.
 */
function applyRowPattern(grid: GameLifeGrid, x: number, y: number, pattern: string): void {
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern.charAt(i);

    // ignore spacing inside pattern rows
    if (ch === ' ' || ch === '\t') continue;

    const value = parsePatternCellChar(ch);
    setCellSafe(grid, x + i, y, value);
  }
}

/**
 * Applies multiple textual pattern rows at `(x, y)`.
 *
 * @param grid - Target grid.
 * @param x - Start X.
 * @param y - Start Y.
 * @param rows - Pattern rows.
 */
function applyPatternRows(grid: GameLifeGrid, x: number, y: number, rows: string[]): void {
  for (let dy = 0; dy < rows.length; dy += 1) {
    const row = rows[dy];
    if (row === undefined) continue;
    applyRowPattern(grid, x, y + dy, row);
  }
}

/**
 * Safe in-bounds cell write.
 *
 * @param grid - Target grid.
 * @param x - X coordinate.
 * @param y - Y coordinate.
 * @param value - Cell value.
 */
function setCellSafe(grid: GameLifeGrid, x: number, y: number, value: 0 | 1): void {
  if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) return;
  grid.cells[y * grid.width + x] = value;
}

/**
 * Maps one pattern character to a cell value.
 *
 * Alive: `*`, `1`, `O`, `o`, `X`, `x`
 * Dead:  `.`, `0`, `_`, `-`
 *
 * @param ch - Pattern character.
 * @returns Cell value.
 */
function parsePatternCellChar(ch: string): 0 | 1 {
  // Alive
  if (ch === '*' || ch === 'O' || ch === 'o' || ch === 'X' || ch === 'x' || ch === '1') return 1;
  // Dead
  if (ch === '.' || ch === '0' || ch === '_' || ch === '-') return 0;
  throw new Error(`Invalid pattern cell character: "${ch}"`);
}

/**
 * Expands macro definitions/calls in source.
 *
 * @param source - Raw source.
 * @returns Source with macros expanded.
 */
function expandMacros(source: string): string {
  const lines = source.split(/\r?\n/);
  const macros = new Map<string, MacroDef>();
  const out: string[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const raw = stripComment(lines[i] ?? '').trim();
    if (!raw) continue;

    const defMatch = raw.match(/^define\s+([a-z_]\w*)\s*\(([^)]*)\)\s*\{$/i);
    if (defMatch) {
      const name = (defMatch[1] ?? '').toLowerCase();
      const params = (defMatch[2] ?? '').split(',').map((p) => p.trim()).filter(Boolean);

      const body: string[] = [];
      let depth = 1;
      i += 1;

      while (i < lines.length) {
        const trimmed = stripComment(lines[i] ?? '').trim();
        const opens = (trimmed.match(/\{/g) ?? []).length;
        const closes = (trimmed.match(/\}/g) ?? []).length;

        if (depth === 1 && trimmed === '}') break;

        if (trimmed !== '') body.push(trimmed);
        depth += opens - closes;
        if (depth <= 0) break;
        i += 1;
      }

      macros.set(name, { name, params, body });
      continue;
    }

    const callMatch = raw.match(/^call\s+([a-z_]\w*)\s*\((.*)\)\s*$/i);
    if (callMatch) {
      const name = (callMatch[1] ?? '').toLowerCase();
      const args = splitArgs(callMatch[2] ?? '');
      const macro = macros.get(name);

      if (!macro) throw new Error(`Unknown macro: ${name}`);
      if (args.length !== macro.params.length) {
        throw new Error(`Macro ${name} expects ${macro.params.length} args, got ${args.length}`);
      }

      const bindings = new Map<string, string>();
      macro.params.forEach((p, idx) => {
        bindings.set(p, args[idx] ?? '');
      });

      for (const bodyLine of macro.body) {
        out.push(replaceParams(bodyLine, bindings));
      }
      continue;
    }

    out.push(raw);
  }

  return out.join('\n');
}

/**
 * Expands all repeat forms in source.
 *
 * @param source - Source after macro expansion.
 * @returns Source with repeats expanded.
 */
function expandRepeats(source: string): string {
  const lines = source.split(/\r?\n/);
  return expandRepeatLines(lines, 0).lines.join('\n');
}

/**
 * Recursive repeat expander.
 *
 * @param lines - Source lines.
 * @param startIndex - Start cursor.
 * @returns Expanded lines and next cursor.
 */
function expandRepeatLines(lines: string[], startIndex: number): { lines: string[]; nextIndex: number } {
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
      const times = readRequiredExprInt(oneLine[1], 'repeat');
      const command = (oneLine[2] ?? '').trim();

      if (times < 0) throw new Error('repeat count must be >= 0');
      if (!command) throw new Error('repeat(n, cmd) requires a command');

      for (let k = 0; k < times; k += 1) out.push(command);
      i += 1;
      continue;
    }

    const blockStart = raw.match(/^repeat\s*\(\s*(.+?)\s*\)\s*\{\s*$/i);
    if (blockStart) {
      const times = readRequiredExprInt(blockStart[1], 'repeat');
      if (times < 0) throw new Error('repeat count must be >= 0');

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
 * Splits comma-separated arguments while preserving nested parentheses.
 *
 * @param input - Raw argument text.
 * @returns Argument list.
 */
function splitArgs(input: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let current = '';

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i] ?? '';

    if (ch === '(') {
      depth += 1;
      current += ch;
      continue;
    }

    if (ch === ')') {
      depth = Math.max(0, depth - 1);
      current += ch;
      continue;
    }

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
 * Replaces macro parameter names with bound values in one line.
 *
 * @param line - Source line.
 * @param bindings - Parameter bindings.
 * @returns Rewritten line.
 */
function replaceParams(line: string, bindings: Map<string, string>): string {
  let out = line;
  for (const [k, v] of bindings) {
    out = out.replace(new RegExp(`\\b${escapeRegex(k)}\\b`, 'g'), v);
  }
  return out;
}

/**
 * Escapes regex metacharacters in plain text.
 *
 * @param value - Input text.
 * @returns Escaped text.
 */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Removes trailing comments while preserving pattern symbols.
 *
 * A `#` starts a comment only when:
 * - it is the first non-space character of the line, or
 * - it is preceded by whitespace and followed by whitespace/end-of-line.
 *
 * @param line - Raw line.
 * @returns Line without trailing comment.
 */
function stripComment(line: string): string {
  let i = 0;
  while (i < line.length && (line[i] === ' ' || line[i] === '\t')) i += 1;
  if (i < line.length && line[i] === '#') return '';

  for (let k = 1; k < line.length; k += 1) {
    if (line[k] !== '#') continue;

    const prev = line[k - 1];
    const next = k + 1 < line.length ? line[k + 1] : '';
    const prevWs = prev === ' ' || prev === '\t';
    const nextWsOrEol = next === '' || next === ' ' || next === '\t';

    if (prevWs && nextWsOrEol) return line.slice(0, k).trimEnd();
  }

  return line;
}

/**
 * Parses a required integer from an arithmetic expression.
 *
 * @param value - Expression text.
 * @param label - Error label.
 * @returns Integer result.
 */
function readRequiredExprInt(value: string | undefined, label: string): number {
  if (value === undefined || value.trim() === '') {
    throw new Error(`Missing numeric arg for ${label}`);
  }

  const n = evalSimpleExpr(value);
  if (!Number.isInteger(n)) {
    throw new Error(`Expected integer for ${label}, got: ${value}`);
  }
  return n;
}

/**
 * Parses a required integer literal.
 *
 * @param value - Raw text.
 * @param label - Error label.
 * @returns Parsed integer.
 */
function readRequiredInt(value: string | undefined, label: string): number {
  if (value === undefined || value.trim() === '') {
    throw new Error(`Missing integer for ${label}`);
  }

  const n = Number(value);
  if (!Number.isInteger(n)) {
    throw new Error(`Invalid integer for ${label}: ${value}`);
  }
  return n;
}

/**
 * Parses cell value literals.
 *
 * @param value - Raw value.
 * @param label - Error label.
 * @returns `1` for alive values, `0` for dead values.
 */
function readCellValue(value: string | undefined, label: string): Cell {
  if (value === undefined) throw new Error(`Missing cell value for ${label}`);
  const v = value.trim().toLowerCase();

  if (v === '1' || v === 'true' || v === 'alive' || v === 'on') return 1;
  if (v === '0' || v === 'false' || v === 'dead' || v === 'off') return 0;

  throw new Error(`Invalid cell value for ${label}: ${value}`);
}

/**
 * Evaluates a simple arithmetic expression.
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
      if (op === '*') v *= rhs;
      else {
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
 * @param s - Compact expression string.
 * @returns Token array.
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
 * Tests if a char is an ASCII digit.
 *
 * @param ch - Character.
 * @returns `true` when digit.
 */
function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

/**
 * Tests if a token matches number syntax.
 *
 * @param tk - Token text.
 * @returns `true` when numeric.
 */
function isNumberToken(tk: string): boolean {
  return /^\d*\.?\d+$/.test(tk);
}

/**
 * Parses `key=value` tokens into a lowercase-key record.
 *
 * @param parts - Token array.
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