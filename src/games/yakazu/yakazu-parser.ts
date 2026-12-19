/**
 * @module games/yakazu/yakazu-parser
 * @summary Parser for Yakazu puzzle syntax.
 */

import type { YakazuCell, YakazuDigit } from './yakazu-types.js';

/** Parse rows of digits and black separators into a Yakazu grid. */
export function parseYakazu(input: string): YakazuCell[][] {
  const lines = input.trim().split('\n').filter((line) => line.trim().length > 0);

  if (lines.length < 1 || lines.length > 9) {
    throw new Error(`Yakazu must have 1 to 9 rows, got ${lines.length}`);
  }

  const rawRows: YakazuCell[][] = [];
  let maxCols = 0;

  for (let row = 0; row < lines.length; row++) {
    const line = lines[row];
    if (!line) throw new Error(`Missing row ${row}`);

    const cells: YakazuCell[] = [];

    for (let i = 0; i < line.length; i++) {
      const char = line.charAt(i);

      if (/\s/.test(char)) {
        continue;
      }

      if (char === '#') {
        cells.push({
          value: '',
          isEditable: false,
          isBlack: true,
          isInitial: false,
          isError: false,
          notes: [],
        });
        continue;
      }

      if (char === '.') {
        cells.push({
          value: '',
          isEditable: true,
          isBlack: false,
          isInitial: false,
          isError: false,
          notes: [],
        });
        continue;
      }

      if (/[1-9]/.test(char)) {
        const solution = char as YakazuDigit;
        let isInitial = false;
        if (i + 1 < line.length && line[i + 1] === '!') {
          isInitial = true;
          i += 1;
        }

        cells.push({
          value: isInitial ? solution : '',
          isEditable: !isInitial,
          isBlack: false,
          isInitial,
          solution,
          isError: false,
          notes: [],
        });
        continue;
      }

      if (char === '!') {
        throw new Error(`Unexpected '!' at row ${row}, col ${cells.length}`);
      }

      throw new Error(
        `Invalid character '${char}' at row ${row}, col ${cells.length}: expected digit, '.', '#', or '!'`,
      );
    }

    if (cells.length > 9) {
      throw new Error(`Row ${row} has ${cells.length} columns, expected at most 9`);
    }

    maxCols = Math.max(maxCols, cells.length);
    rawRows.push(cells);
  }

  if (maxCols === 0) {
    throw new Error('Yakazu puzzle cannot be empty');
  }

  return rawRows.map((row) =>
    row.length === maxCols
      ? row
      : row.concat(
          Array.from({ length: maxCols - row.length }, () => ({
            value: '',
            isEditable: false,
            isBlack: true,
            isInitial: false,
            isError: false,
            notes: [],
          })),
        ),
  );
}
