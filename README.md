# tp-utilities

Shared utilities library for interactive documentation and educational content.

## Modules

### Board Utilities
```typescript
import { Grid2D, CellValue } from 'tp-utilities/board';
```

### Games
- Binary puzzle solver
- Sudoku solver
- Yakazu solver
- Crossword solver
- Cryptarithmetic solver

```typescript
import { BinaryEngine, SudokuEngine, YakazuEngine } from 'tp-utilities/games';
```

### Game of Life
```typescript
import { GameLifeGrid, stepGrid } from 'tp-utilities/game-life';
```

### L-System
```typescript
import { parseLSystem, expandLSystem } from 'tp-utilities/l-system';
```

### Turtle Graphics
```typescript
import { Turtle } from 'tp-utilities/turtle';
```

### XY Graph
```typescript
import { parseXYGraph, renderXYGraphSvg } from 'tp-utilities/xy-graph';
```

## Usage

Install as a dependency:

```bash
npm install tp-utilities
# or
pnpm add tp-utilities
```

## License

MIT

## Automatic document numbering

`NumberingConfig` describes document-local decimal section, figure, table, code, exercise and example counters. `applyDocumentNumbering(root, config)` adds generated labels without changing authored text; `readNumbering(root)` reads the rules and `clearNumbering(root)` removes generated labels and metadata. `numberDocumentHtml(html, config)` applies the same rules to an HTML string.

`numberingPreamble(config, language)` and `extractNativeNumbering(source, language)` translate the supported declarations for Markdown, AsciiDoc, LaTeX and reStructuredText. `numberingRuntimeSource()` provides the self-contained recalculation script for standalone HTML exports. These helpers generate no presentation styles.
