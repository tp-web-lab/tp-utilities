/** Finds the rendered input for a zero-based puzzle coordinate. */
export function gridInput(grid: HTMLElement | null, row: number, col: number): HTMLInputElement | null {
  if (!Number.isInteger(row) || !Number.isInteger(col)) return null;
  return grid?.querySelector<HTMLInputElement>(`input[data-row="${row}"][data-col="${col}"]`) ?? null;
}

const arrowSteps = new Map<string, readonly [number, number]>([
  ['ArrowLeft', [0, -1]], ['ArrowRight', [0, 1]],
  ['ArrowUp', [-1, 0]], ['ArrowDown', [1, 0]],
]);

/** Binds grid keys to the same movement and deletion operations exposed by each engine. */
export function bindGridNavigation(
  grid: HTMLElement,
  move: (row: number, col: number, rowStep: number, colStep: number) => void,
  erase: (row: number, col: number, backward: boolean) => void,
): void {
  grid.addEventListener('keydown', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const row = Number(input.dataset.row);
    const col = Number(input.dataset.col);
    if (!Number.isInteger(row) || !Number.isInteger(col)) return;
    const step = arrowSteps.get(event.key);
    if (step) {
      event.preventDefault();
      move(row, col, step[0], step[1]);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      erase(row, col, event.key === 'Backspace');
    }
  });
}
