/**
 * @module games/binary/binary-parser
 * @summary Parser for binary puzzle syntax.
 */

import type { BinaryCell, BinaryValue } from './binary-types.js';

/** Parse an even square grid of binary clues. */
export function parseBinary(input: string): BinaryCell[][] {
  const lines = input
    .trim()
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    throw new Error('Binary puzzle cannot be empty');
  }

  if (lines.length % 2 !== 0) {
    throw new Error(`Binary puzzle must have an even size, got ${lines.length} rows`);
  }

  const rawRows: BinaryCell[][] = [];
  for (let row = 0; row < lines.length; row++) {
    const line = lines[row]!;
    const cells: BinaryCell[] = [];

    for (let i = 0; i < line.length; i++) {
      const char = line.charAt(i);

      if (/\s/.test(char)) {
        continue;
      }

      if (char === '0' || char === '1') {
        const solution = char as BinaryValue;
        let isInitial = false;

        if (i + 1 < line.length && line.charAt(i + 1) === '!') {
          isInitial = true;
          i += 1;
        }

        cells.push({
          value: isInitial ? solution : '',
          isEditable: !isInitial,
          isInitial,
          isError: false,
          solution,
        });
        continue;
      }

      if (char === '!') {
        throw new Error(`Unexpected '!' at row ${row}, col ${cells.length}`);
      }

      throw new Error(
        `Invalid character '${char}' at row ${row}, col ${cells.length}: expected 0, 1, or '!'`,
      );
    }

    if (cells.length !== lines.length) {
      throw new Error(
        `Binary puzzle must be square: row ${row} has ${cells.length} columns, expected ${lines.length}`,
      );
    }

    rawRows.push(cells);
  }

  return rawRows;
}
