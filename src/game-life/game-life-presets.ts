/**
 * @module game-life/game-life-presets
 * @summary Built-in Game of Life presets.
 */

/**
 * One named Game of Life preset.
 */
export type GameLifePreset = {
  /**
   * Preset identifier.
   */
  name: string;
  /**
   * Recommended grid width for this preset.
   */
  width: number;
  /**
   * Recommended grid height for this preset.
   */
  height: number;
  /**
   * Alive cell coordinates as `[x, y]`.
   */
  cells: ReadonlyArray<[x: number, y: number]>;
};

/**
 * Internal preset registry.
 */
const PRESETS: Record<string, GameLifePreset> = {
  blinker: {
    name: 'blinker',
    width: 5,
    height: 5,
    cells: [
      [2, 1],
      [2, 2],
      [2, 3],
    ],
  },
  glider: {
    name: 'glider',
    width: 10,
    height: 10,
    cells: [
      [1, 0],
      [2, 1],
      [0, 2],
      [1, 2],
      [2, 2],
    ],
  },
  lwss: {
    name: 'lwss',
    width: 20,
    height: 20,
    cells: [
      [1, 1], [4, 1],
      [5, 2],
      [1, 3], [5, 3],
      [2, 4], [3, 4], [4, 4], [5, 4],
    ],
  },
};

/**
 * Lists all available preset names.
 *
 * @returns Sorted preset name list.
 */
export function listGameLifePresets(): string[] {
  return Object.keys(PRESETS).sort();
}

/**
 * Resolves one preset by name.
 *
 * Matching is case-insensitive and trims surrounding spaces.
 *
 * @param name - Requested preset name.
 * @returns Preset when found, otherwise `null`.
 */
export function getGameLifePreset(name: string): GameLifePreset | null {
  const key = name.trim().toLowerCase();
  return PRESETS[key] ?? null;
}