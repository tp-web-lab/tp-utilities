/**
 * @module games/yakazu/yakazu-rules
 * @summary Validation helpers for Yakazu.
 */

import type { YakazuCell, YakazuValidationResult } from './yakazu-types.js';

interface Coord {
  row: number;
  col: number;
}

function markConflict(map: Map<string, YakazuValidationResult['conflicts'][number]>, coord: Coord, type: 'row' | 'col'): void {
  const key = `${coord.row}:${coord.col}:${type}`;
  if (!map.has(key)) {
    map.set(key, { coord, type });
  }
}

function validateSegment(
  segment: Array<{ coord: Coord; cell: YakazuCell }>,
  type: 'row' | 'col',
  conflicts: Map<string, YakazuValidationResult['conflicts'][number]>,
): void {
  if (segment.length < 2) return;

  const filled = segment.filter(({ cell }) => cell.value !== '');
  if (filled.length === 0) {
    return;
  }

  const maxDigit = segment.length;
  const seen = new Set<string>();
  let invalid = false;

  for (const { coord, cell } of filled) {
    const digit = Number(cell.value);
    if (!Number.isInteger(digit) || digit < 1 || digit > maxDigit || seen.has(cell.value)) {
      invalid = true;
    }
    seen.add(cell.value);

    if (digit < 1 || digit > maxDigit) {
      markConflict(conflicts, coord, type);
    }
  }

  if (invalid) {
    for (const { coord } of filled) {
      markConflict(conflicts, coord, type);
    }
  }
}

/** Check digit constraints in horizontal and vertical runs. */
export function validateYakazu(cells: YakazuCell[][]): YakazuValidationResult {
  const conflicts = new Map<string, YakazuValidationResult['conflicts'][number]>();
  const colCount = cells[0]?.length ?? 0;

  for (let row = 0; row < cells.length; row++) {
    const line = cells[row];
    if (!line) continue;

    let segment: Array<{ coord: Coord; cell: YakazuCell }> = [];
    for (let col = 0; col < line.length; col++) {
      const cell = line[col];
      if (!cell) continue;

      if (cell.isBlack) {
        validateSegment(segment, 'row', conflicts);
        segment = [];
        continue;
      }

      segment.push({ coord: { row, col }, cell });
    }
    validateSegment(segment, 'row', conflicts);
  }

  for (let col = 0; col < colCount; col++) {
    let segment: Array<{ coord: Coord; cell: YakazuCell }> = [];
    for (let row = 0; row < cells.length; row++) {
      const cell = cells[row]?.[col];
      if (!cell) continue;

      if (cell.isBlack) {
        validateSegment(segment, 'col', conflicts);
        segment = [];
        continue;
      }

      segment.push({ coord: { row, col }, cell });
    }
    validateSegment(segment, 'col', conflicts);
  }

  for (let row = 0; row < cells.length; row++) {
    for (let col = 0; col < colCount; col++) {
      const cell = cells[row]?.[col];
      if (!cell || cell.isBlack || cell.value === '' || typeof cell.solution !== 'string') {
        continue;
      }

      if (cell.value !== cell.solution) {
        markConflict(conflicts, { row, col }, 'row');
        markConflict(conflicts, { row, col }, 'col');
      }
    }
  }

  const conflictList = Array.from(conflicts.values());
  const isComplete = cells
    .flat()
    .filter((cell): cell is YakazuCell => !!cell && !cell.isBlack)
    .every((cell) => cell.value !== '') && conflictList.length === 0;

  return {
    isValid: conflictList.length === 0,
    isComplete,
    conflicts: conflictList,
  };
}
