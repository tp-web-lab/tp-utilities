/**
 * @module game-life/game-life-svg
 * @summary SVG renderer for Game of Life grids.
 */

import type { GameLifeGrid, Cell } from './game-life.js';

/**
 * Rendering options for a Game of Life SVG snapshot.
 */
export interface GameLifeSvgOptions {
  /**
   * Pixel size of one cell.
   *
   * @defaultValue 16
   */
  cellSize?: number;

  /**
   * Outer padding in pixels.
   *
   * @defaultValue 0
   */
  padding?: number;

  /**
   * Background color of the SVG.
   *
   * @defaultValue 'transparent'
   */
  background?: string;

  /**
   * Fill color for alive cells (`1`).
   *
   * @defaultValue '#111'
   */
  aliveColor?: string;

  /**
   * Fill color for dead cells (`0`), used only when `drawDeadCells` is true.
   *
   * @defaultValue '#fff'
   */
  deadColor?: string;

  /**
   * Whether to draw dead cells as rectangles.
   *
   * @defaultValue false
   */
  drawDeadCells?: boolean;

  /**
   * Optional grid line color.
   *
   * If omitted, no grid lines are drawn.
   */
  gridColor?: string;

  /**
   * Grid line width in pixels.
   *
   * @defaultValue 1
   */
  gridStrokeWidth?: number;

  /**
   * Optional rounded corner radius for cell rectangles.
   *
   * @defaultValue 0
   */
  cellRadius?: number;

  /**
   * Whether to include XML declaration.
   *
   * @defaultValue false
   */
  includeXmlHeader?: boolean;
}

/**
 * Renders a Game of Life grid as a static SVG string.
 *
 * @param grid - Source grid.
 * @param options - Rendering options.
 * @returns SVG markup string.
 */
export function renderGameLifeSvg(
  grid: GameLifeGrid,
  options: GameLifeSvgOptions = {},
): string {
  const cellSize = normalizePositiveNumber(options.cellSize, 16);
  const padding = normalizeNonNegativeNumber(options.padding, 0);
  const background = options.background ?? 'transparent';
  const aliveColor = options.aliveColor ?? '#111';
  const deadColor = options.deadColor ?? '#fff';
  const drawDeadCells = options.drawDeadCells === true;
  const gridColor = options.gridColor;
  const gridStrokeWidth = normalizePositiveNumber(options.gridStrokeWidth, 1);
  const cellRadius = normalizeNonNegativeNumber(options.cellRadius, 0);
  const includeXmlHeader = options.includeXmlHeader === true;

  validateGrid(grid);

  const innerWidth = grid.width * cellSize;
  const innerHeight = grid.height * cellSize;
  const width = innerWidth + padding * 2;
  const height = innerHeight + padding * 2;

  const chunks: string[] = [];

  // Draw background only when non-transparent.
  if (background !== 'transparent') {
    chunks.push(
      `<rect x="0" y="0" width="${fmt(width)}" height="${fmt(height)}" fill="${escapeAttr(background)}" />`,
    );
  }

  // Draw cells (alive always, dead optionally).
  for (let y = 0; y < grid.height; y += 1) {
    for (let x = 0; x < grid.width; x += 1) {
      const value = readCell(grid, x, y);
      const alive = value === 1;
      if (!alive && !drawDeadCells) continue;

      const px = padding + x * cellSize;
      const py = padding + y * cellSize;
      const fill = alive ? aliveColor : deadColor;

      chunks.push(
        `<rect x="${fmt(px)}" y="${fmt(py)}" width="${fmt(cellSize)}" height="${fmt(cellSize)}" rx="${fmt(cellRadius)}" ry="${fmt(cellRadius)}" fill="${escapeAttr(fill)}" />`,
      );
    }
  }

  // Draw optional grid lines on top of cells.
  if (gridColor !== undefined && gridColor.trim() !== '') {
    const gx = padding;
    const gy = padding;
    const x2 = padding + innerWidth;
    const y2 = padding + innerHeight;
    const stroke = escapeAttr(gridColor);

    for (let i = 0; i <= grid.width; i += 1) {
      const x = gx + i * cellSize;
      chunks.push(
        `<line x1="${fmt(x)}" y1="${fmt(gy)}" x2="${fmt(x)}" y2="${fmt(y2)}" stroke="${stroke}" stroke-width="${fmt(gridStrokeWidth)}" />`,
      );
    }

    for (let j = 0; j <= grid.height; j += 1) {
      const y = gy + j * cellSize;
      chunks.push(
        `<line x1="${fmt(gx)}" y1="${fmt(y)}" x2="${fmt(x2)}" y2="${fmt(y)}" stroke="${stroke}" stroke-width="${fmt(gridStrokeWidth)}" />`,
      );
    }
  }

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(width)}" height="${fmt(height)}" viewBox="0 0 ${fmt(width)} ${fmt(height)}" role="img" aria-label="Game of Life grid">`,
    ...chunks,
    '</svg>',
  ].join('');

  if (!includeXmlHeader) return svg;
  return `<?xml version="1.0" encoding="UTF-8"?>\n${svg}`;
}

/**
 * Builds an SVG data URL from a rendered Game of Life snapshot.
 *
 * @param grid - Source grid.
 * @param options - Rendering options.
 * @returns `data:image/svg+xml` URL.
 */
export function toGameLifeSvgDataUrl(
  grid: GameLifeGrid,
  options: GameLifeSvgOptions = {},
): string {
  const svg = renderGameLifeSvg(grid, options);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Ensures grid shape is consistent.
 *
 * @param grid - Grid to validate.
 */
function validateGrid(grid: GameLifeGrid): void {
  if (!Number.isInteger(grid.width) || grid.width <= 0) {
    throw new Error(`Invalid grid width: ${grid.width}`);
  }

  if (!Number.isInteger(grid.height) || grid.height <= 0) {
    throw new Error(`Invalid grid height: ${grid.height}`);
  }

  const expected = grid.width * grid.height;
  if (grid.cells.length !== expected) {
    throw new Error(
      `Invalid grid.cells length: expected ${expected}, got ${grid.cells.length}`,
    );
  }
}

/**
 * Reads one cell value in row-major layout.
 *
 * @param grid - Grid.
 * @param x - Column index.
 * @param y - Row index.
 * @returns Cell value.
 */
function readCell(grid: GameLifeGrid, x: number, y: number): Cell {
  const value = grid.cells[y * grid.width + x];
  return value === 1 ? 1 : 0;
}

/**
 * Formats number for SVG attributes.
 *
 * @param n - Number.
 * @returns Compact string representation.
 */
function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(3).replace(/\.?0+$/, '');
}

/**
 * Escapes XML/SVG attribute text.
 *
 * @param value - Raw value.
 * @returns Escaped value.
 */
function escapeAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

/**
 * Normalizes positive numeric option.
 *
 * @param value - Input value.
 * @param fallback - Fallback.
 * @returns Positive finite number.
 */
function normalizePositiveNumber(
  value: number | undefined,
  fallback: number,
): number {
  if (value === undefined || !Number.isFinite(value) || value <= 0) {
    return fallback;
  }
  return value;
}

/**
 * Normalizes non-negative numeric option.
 *
 * @param value - Input value.
 * @param fallback - Fallback.
 * @returns Non-negative finite number.
 */
function normalizeNonNegativeNumber(
  value: number | undefined,
  fallback: number,
): number {
  if (value === undefined || !Number.isFinite(value) || value < 0) {
    return fallback;
  }
  return value;
}