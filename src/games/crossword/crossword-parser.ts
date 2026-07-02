/**
 * @module games/crossword/crossword-parser
 * @summary Parser for crossword fenced-block syntax.
 */

import type {
  CrosswordCell,
  CrosswordPuzzle,
  CrosswordValue,
} from './crossword-types.js';

const LETTER_RE = /[A-Za-zÀ-ÖØ-öø-ÿ]/;

function normalizeLetter(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

function parseRowCells(raw: string, rowLabel: string): CrosswordCell[] {
  const cells: CrosswordCell[] = [];

  for (let index = 0; index < raw.length; index++) {
    const char = raw.charAt(index);

    if (/\s/.test(char)) {
      continue;
    }

    if (char === '#') {
      cells.push({
        value: '',
        isEditable: false,
        isBlack: true,
        isInitial: false,
      });
      continue;
    }

    if (!LETTER_RE.test(char)) {
      throw new Error(
        `Invalid crossword character '${char}' in row ${rowLabel}`,
      );
    }

    const solution = normalizeLetter(char);
    const isInitial = raw.charAt(index + 1) === '!';

    if (isInitial) {
      index += 1;
    }

    cells.push({
      value: isInitial ? (solution as CrosswordValue) : '',
      isEditable: !isInitial,
      isBlack: false,
      isInitial,
      solution,
    });
  }

  return cells;
}

/**
 * Parses crossword content with row definitions then clues.
 */
export function parseCrossword(input: string): CrosswordPuzzle {
  const lines = input
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const rowDefs: Array<{ label: string; cells: CrosswordCell[] }> = [];
  const rowClues: string[] = [];
  const colClues: string[] = [];

  let section: 'rows' | 'row-clues' | 'col-clues' = 'rows';

  for (const line of lines) {
    const rowMatch = /^([a-z])\.\s*(.+)$/.exec(line);
    const acrossClueMatch = /^([A-Z])\.\s*(.+)$/.exec(line);
    const downClueMatch = /^(\d+)\.\s*(.+)$/.exec(line);

    if (rowMatch) {
      if (section !== 'rows') {
        throw new Error('Row definitions must come before clues');
      }

      const label = rowMatch[1] ?? '';
      const rowValue = rowMatch[2] ?? '';
      rowDefs.push({
        label: label.toUpperCase(),
        cells: parseRowCells(rowValue, label.toUpperCase()),
      });
      continue;
    }

    if (acrossClueMatch) {
      section = 'row-clues';
      rowClues.push(line);
      continue;
    }

    if (downClueMatch) {
      section = 'col-clues';
      colClues.push(line);
      continue;
    }

    throw new Error(`Invalid crossword line: ${line}`);
  }

  if (rowDefs.length === 0) {
    throw new Error('Crossword requires at least one row definition');
  }

  const colCount = rowDefs[0]?.cells.length ?? 0;

  if (colCount === 0) {
    throw new Error('Crossword rows cannot be empty');
  }

  for (const row of rowDefs) {
    if (row.cells.length !== colCount) {
      throw new Error(
        `Crossword rows must have the same length: row ${row.label} has ${row.cells.length}, expected ${colCount}`,
      );
    }
  }

  return {
    rows: rowDefs.map((row) => row.cells),
    rowLabels: rowDefs.map((row) => row.label),
    colCount,
    rowClues,
    colClues,
  };
}
