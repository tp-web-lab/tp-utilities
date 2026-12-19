# @tp/tp-utilities

Shared utilities library for interactive documentation and educational content.

## Modules

### CDN URLs

Use `tpPackageCdn` for packages whose repository publishes compiled files under
`dist/` on the `runtime` branch. Pass a tag or commit as the second argument to
pin a specific distribution. The helper builds a URL without checking availability
or publishing files.

```typescript
import { tpPackageCdn } from "@tp/tp-utilities";

const root = tpPackageCdn("@tp/tp-components");
const button = new URL("components/button/button.js", root);
```

### Board Utilities
```typescript
import { Board } from '@tp/tp-utilities/board';
```

### Games
- Binary puzzle solver
- Sudoku solver
- Yakazu solver
- Crossword solver
- Cryptarithmetic solver

```typescript
import { BinaryEngine, SudokuEngine, YakazuEngine } from '@tp/tp-utilities/games';
```

### Game of Life
```typescript
import { createGrid, stepGrid } from '@tp/tp-utilities/game-life';
```

### L-System
```typescript
import { parseLSystem, expandLSystem } from '@tp/tp-utilities/l-system';
```

### Turtle Graphics
```typescript
import { Turtle } from '@tp/tp-utilities/turtle';
```

### XY Graph
```typescript
import { parseXYGraph, renderXYGraphSvg } from '@tp/tp-utilities/xy-graph';
```

## Usage

Install as a dependency:

```bash
npm install @tp/tp-utilities
# or
pnpm add @tp/tp-utilities
```

## License

[European Union Public Licence v. 1.2 (EUPL-1.2)](./LICENSE)

## Automatic document numbering

`NumberingConfig` describes document-local decimal section, figure, table, code, exercise and example counters. `applyDocumentNumbering(root, config)` adds generated labels without changing authored text; `readNumbering(root)` reads the rules and `clearNumbering(root)` removes generated labels and metadata. `numberDocumentHtml(html, config)` applies the same rules to an HTML string.

`numberingPreamble(config, language)` and `extractNativeNumbering(source, language)` translate the supported declarations for Markdown, AsciiDoc, LaTeX and reStructuredText. `numberingRuntimeSource()` provides the self-contained recalculation script for standalone HTML exports. These helpers generate no presentation styles.

### Declaring numbering rules

Declare a series once per document. The TP renderers assign numbers in document order. For example, this Markdown front matter numbers each musical score automatically and gives questions their own sequence.

```yaml
---
numbering:
  score: {label: Partition, selector: tp-abc-music}
  question: {label: Question}
---
```

Every `tp-abc-music` now receives a label. For a series without a selector, mark each participating object with `data-numbering="question"`. An explicit series takes precedence over a selector. If selectors overlap, the first declared matching series wins. Add the class `unnumbered` to skip an object without consuming a number. The optional `start` and `prefix` fields set the first number and a common prefix. A direct child with `data-numbering-caption` can hold the generated label.

The same declaration is available in all four TP renderers. In these three formats the mapping is JSON on a single line:

| Format | Declaration |
| --- | --- |
| AsciiDoc | `:tp-numbering: {"score":{"label":"Partition","selector":"tp-abc-music"}}` |
| LaTeX | `% tp-numbering: {"score":{"label":"Partition","selector":"tp-abc-music"}}` |
| reStructuredText | `.. tp-numbering:: {"score":{"label":"Partition","selector":"tp-abc-music"}}` |

The mapping also accepts the existing series `section`, `figure`, `table`, `code`, `equation`, `exercise` and `example`. A rule such as `section: {maxLevel: 3}` preserves hierarchical heading numbers. Equations retain their display-math numbering. These two series use their own structural matching. Existing format-specific declarations continue to work.

### HTML pivot and HTML pages

Place the rules in an inert template in the page body. Each active rule in this serialized representation includes `"enabled":true`.

```html
<template data-tp-numbering>
  {"section":{"enabled":true,"start":5},"score":{"enabled":true,"label":"Partition","selector":"tp-abc-music"}}
</template>
<h1>Optics</h1>
```

The converter retains the rules alongside the generated labels. HTML single-page and multi-page components apply the rules when rendering each HTML page. When exporting standalone HTML, the converter also includes a script that updates the numbers after DOM changes.

### Scope of object numbers

Each object series, including equations and author-defined series, accepts `within`. Its default is `1`. Under chapter 5 the first two figures are **Figure 5.1** and **Figure 5.2**. The first figure under chapter 6 is **Figure 6.1**. Use `within: 2` for a subsection sequence such as **Exercise 5.2.1**, or `within: false` for one continuous sequence per page. Levels 1 through 6 are supported.

The engine tracks headings even when their own numbers are hidden. Before the first applicable heading it uses the local object number alone. If a level is missing, it uses the nearest active higher-level heading. The `start` value applies anew in each scope and `prefix` precedes the complete number.

### Numbering a multi-page publication

Set the reader's `numbering` attribute to a JSON mapping to share series across its internal sidebar pages, or use the empty attribute for all built-in series.

```html
<tp-html-multi-pages repository="./optics"
  numbering='{"section":{"start":5},"figure":{},"exercise":{"label":"Exercice","within":false}}'>
</tp-html-multi-pages>
```

Page boundaries preserve the heading hierarchy and object counters. A new h1 starts a new figure sequence, while exercises in this example continue throughout the book. Pages outside the sidebar retain local numbering. Each reader caches the counters in memory. A direct link to a later page loads earlier pages in the sidebar as needed to establish the same numbers.
