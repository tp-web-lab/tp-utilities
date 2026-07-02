/**
 * @module game-life/game-life
 * @summary Core grid model and simulation rules for Conway's Game of Life.
 */

/**
 * One cell state in the Game of Life grid.
 *
 * - `0` = dead
 * - `1` = alive
 */
export type Cell = 0 | 1;

/**
 * Game of Life grid in row-major storage.
 *
 * Indexing rule:
 * `index = y * width + x`
 */
export interface GameLifeGrid {
  /**
   * Grid width (number of columns).
   */
  width: number;

  /**
   * Grid height (number of rows).
   */
  height: number;

  /**
   * Flat row-major cell buffer (`width * height` items).
   */
  cells: Cell[];
}

/**
 * Options for one simulation step.
 */
export interface GameLifeStepOptions {
  /**
   * Enables toroidal wrapping for neighbors.
   *
   * - `true`: world wraps on edges
   * - `false` / `undefined`: out-of-bounds neighbors are dead
   */
  wrap?: boolean;
}

/**
 * Creates a new grid initialized with one cell value.
 *
 * @param width - Grid width.
 * @param height - Grid height.
 * @param fill - Initial cell value for all cells.
 * @returns New grid.
 */
export function createGrid(
  width: number,
  height: number,
  fill: Cell = 0,
): GameLifeGrid {
  if (!Number.isInteger(width) || width <= 0) {
    throw new Error(`Invalid width: ${width}`);
  }
  if (!Number.isInteger(height) || height <= 0) {
    throw new Error(`Invalid height: ${height}`);
  }

  return {
    width,
    height,
    cells: new Array<Cell>(width * height).fill(fill),
  };
}

/**
 * Reads one cell value.
 *
 * Out-of-bounds reads return `0` (dead).
 *
 * @param grid - Source grid.
 * @param x - X coordinate.
 * @param y - Y coordinate.
 * @returns Cell value.
 */
export function getCell(grid: GameLifeGrid, x: number, y: number): Cell {
  if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) {
    return 0;
  }
  return grid.cells[y * grid.width + x] ?? 0;
}

/**
 * Writes one cell value.
 *
 * Out-of-bounds writes are ignored.
 *
 * @param grid - Target grid.
 * @param x - X coordinate.
 * @param y - Y coordinate.
 * @param value - Cell value.
 */
export function setCell(
  grid: GameLifeGrid,
  x: number,
  y: number,
  value: Cell,
): void {
  if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) {
    return;
  }
  grid.cells[y * grid.width + x] = value;
}

/**
 * Computes one simulation step using Conway's rules.
 *
 * Rules:
 * - Alive cell survives with 2 or 3 alive neighbors.
 * - Dead cell becomes alive with exactly 3 alive neighbors.
 * - All other cells are dead in next generation.
 *
 * @param grid - Current generation.
 * @param options - Step options.
 * @returns Next generation grid.
 */
export function stepGrid(
  grid: GameLifeGrid,
  options: GameLifeStepOptions = {},
): GameLifeGrid {
  const wrap = options.wrap === true;
  const next = createGrid(grid.width, grid.height, 0);

  /**
   * Reads one cell with optional toroidal wrapping.
   *
   * @param x - X coordinate.
   * @param y - Y coordinate.
   * @returns Cell value.
   */
  const read = (x: number, y: number): Cell => {
    if (!wrap) {
      return getCell(grid, x, y);
    }

    const nx = ((x % grid.width) + grid.width) % grid.width;
    const ny = ((y % grid.height) + grid.height) % grid.height;
    return grid.cells[ny * grid.width + nx] ?? 0;
  };

  for (let y = 0; y < grid.height; y += 1) {
    for (let x = 0; x < grid.width; x += 1) {
      let neighbors = 0;

      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          neighbors += read(x + dx, y + dy);
        }
      }

      const alive = read(x, y) === 1;
      const willLive = alive
        ? neighbors === 2 || neighbors === 3
        : neighbors === 3;

      setCell(next, x, y, willLive ? 1 : 0);
    }
  }

  return next;
}