/**
 * @module turtle/turtle
 * @summary Shared-scene Turtle engine with:
 * - sequential segment draw animation via SMIL,
 * - one optional mobile shape per animated turtle,
 * - one optional final static shape for non-animated turtles,
 * - per-segment style snapshot (style changes do not retroactively recolor old segments).
 */

/**
 * Current turtle state.
 */
export interface TurtleState {
  /**
   * Current X coordinate.
   */
  x: number;

  /**
   * Current Y coordinate.
   */
  y: number;

  /**
   * Current heading in radians.
   */
  headingRad: number;
}

/**
 * One line segment in world coordinates.
 */
export interface Segment {
  /**
   * Segment start X.
   */
  x1: number;

  /**
   * Segment start Y.
   */
  y1: number;

  /**
   * Segment end X.
   */
  x2: number;

  /**
   * Segment end Y.
   */
  y2: number;

  /**
   * Segment Euclidean length in world units.
   */
  length: number;
}

/**
 * Allowed turtle head shapes.
 */
export type TurtleShape = 'none' | 'triangle' | 'square' | 'circle' | 'arrow' | 'turtle' | 'rabbit';

/**
 * Turtle drawing + animation style.
 */
export interface TurtleStyle {
  /** Paint order of the entire turtle, including its head and existing strokes. */
  zIndex?: number;
  /**
   * Stroke color (line + shape fill/stroke).
   */
  stroke?: string;

  /**
   * Stroke width in rendered SVG px.
   */
  strokeWidth?: number;

  /**
   * Total animation duration in ms for all drawn segments by this turtle.
   * `<= 0` means no animation.
   */
  durationMs?: number;

  /**
   * Animation begin offset in ms.
   */
  beginMs?: number;

  /**
   * Shape rendered for this turtle.
   */
  shape?: TurtleShape;

  /**
   * Shape visual size in px-like units.
   */
  shapeSize?: number;
}

/** Optional square grid covering the SVG viewport at layer -1. */
export interface TurtleGrid {
  /** Grid background color. */
  background?: string;
  /** Grid line color. */
  color?: string;
}

/**
 * Scene rendering options.
 */
export interface SceneSvgOptions {
  /**
   * Output SVG width.
   */
  width?: number;

  /**
   * Output SVG height.
   */
  height?: number;

  /**
   * Padding around mapped scene.
   */
  padding?: number;

  /**
   * Background fill color.
   */
  background?: string;

  /**
   * Stroke linecap style.
   */
  linecap?: 'round' | 'butt' | 'square';

  /**
   * Stroke linejoin style.
   */
  linejoin?: 'round' | 'miter' | 'bevel';
}

/**
 * Internal scene entry storing one segment + style snapshot.
 */
type SceneEntry = {
  /**
   * Turtle identifier owning the segment.
   */
  turtleId: number;

  /**
   * Geometric segment.
   */
  segment: Segment;

  /**
   * Style snapshot captured at segment creation time.
   */
  style: Required<TurtleStyle>;
};

/**
 * Turtle constructor options.
 */
export type TurtleCtorOptions = {
  /**
   * Initial X coordinate.
   */
  x?: number;

  /**
   * Initial Y coordinate.
   */
  y?: number;

  /**
   * Initial heading in radians.
   */
  headingRad?: number;

  /**
   * Initial turtle style.
   */
  style?: TurtleStyle;
};

/**
 * Internal head snapshot for a turtle.
 */
type TurtleHead = {
  /**
   * Turtle identifier.
   */
  turtleId: number;

  /**
   * Head X.
   */
  x: number;

  /**
   * Head Y.
   */
  y: number;

  /**
   * Head heading in radians.
   */
  headingRad: number;
};

/**
 * One contiguous run of segments that share the same rendered head style.
 *
 * Runs are used to split animated moving-head rendering when style changes
 * occur during a turtle program (for example: triangle/red then circle/blue).
 */
type StyleRun = {
  /**
   * Effective style snapshot shared by all entries in this run.
   */
  style: Required<TurtleStyle>;

  /**
   * Consecutive scene entries belonging to this run.
   */
  entries: SceneEntry[];
};

/**
 * Groups scene entries into contiguous runs of identical head style.
 *
 * Two neighboring entries are kept in the same run when
 * {@link sameHeadStyle} returns `true`; otherwise a new run is started.
 *
 * @param entries - Scene entries for a single turtle, in draw order.
 * @returns Ordered style runs (possibly empty).
 */
function groupEntriesByStyleRuns(entries: SceneEntry[]): StyleRun[] {
  const runs: StyleRun[] = [];

  for (const e of entries) {
    const last = runs[runs.length - 1];

    if (!last || !sameHeadStyle(last.style, e.style)) {
      runs.push({ style: e.style, entries: [e] });
    } else {
      last.entries.push(e);
    }
  }

  return runs;
}

/**
 * Computes the total geometric length of scene entries.
 *
 * @param entries - Scene entries to sum.
 * @returns Sum of `segment.length` values.
 */
function sumLength(entries: SceneEntry[]): number {
  return entries.reduce((acc, e) => acc + e.segment.length, 0);
}

/**
 * Shared-scene turtle actor.
 */
export class Turtle {
  /**
   * Next unique turtle identifier.
   */
  private static nextId = 1;
  private static grid?: TurtleGrid;
  private static nextPatternId = 1;

  /** Sets the grid for this scene. Omit it to remove the grid. */
  public static setGrid(grid?: TurtleGrid): void {
    Turtle.grid = grid;
  }

  /**
   * Global accumulated scene segments.
   */
  private static sceneEntries: SceneEntry[] = [];

  /**
   * Effective current style by turtle id.
   */
  private static stylesById = new Map<number, Required<TurtleStyle>>();

  /**
   * Latest head by turtle id.
   */
  private static headsById = new Map<number, TurtleHead>();

  /**
   * Clears the shared scene and resets turtle ids.
   */
  public static clearScene(): void {
    Turtle.grid = undefined;
    Turtle.sceneEntries = [];
    Turtle.stylesById.clear();
    Turtle.headsById.clear();
    Turtle.nextId = 1;
  }

  /**
   * Renders the shared scene as SVG markup.
   *
   * @param options Rendering options.
   * @returns SVG string.
   */
  public static renderSceneSvg(options: SceneSvgOptions = {}): string {
    const width = options.width ?? 900;
    const height = options.height ?? 500;
    const padding = options.padding ?? 24;
    const background = options.background ?? 'transparent';
    const linecap = options.linecap ?? 'round';
    const linejoin = options.linejoin ?? 'round';

    if (!Turtle.grid && Turtle.sceneEntries.length === 0 && Turtle.headsById.size === 0) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"></svg>`;
    }

    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;

    for (const e of Turtle.sceneEntries) {
      minX = Math.min(minX, e.segment.x1, e.segment.x2);
      minY = Math.min(minY, e.segment.y1, e.segment.y2);
      maxX = Math.max(maxX, e.segment.x1, e.segment.x2);
      maxY = Math.max(maxY, e.segment.y1, e.segment.y2);
    }

    for (const h of Turtle.headsById.values()) {
      minX = Math.min(minX, h.x);
      minY = Math.min(minY, h.y);
      maxX = Math.max(maxX, h.x);
      maxY = Math.max(maxY, h.y);
    }

    if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
      minX = -1;
      minY = -1;
      maxX = 1;
      maxY = 1;
    }

    const bw = Math.max(1e-9, maxX - minX);
    const bh = Math.max(1e-9, maxY - minY);
    const innerW = Math.max(1, width - 2 * padding);
    const innerH = Math.max(1, height - 2 * padding);
    const scale = Math.min(innerW / bw, innerH / bh);

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    const mapPoint = (x: number, y: number): { x: number; y: number } => ({
      x: (x - cx) * scale + width / 2,
      y: (y - cy) * scale + height / 2,
    });

    const totalLengthByTurtle = new Map<number, number>();
    for (const e of Turtle.sceneEntries) {
      totalLengthByTurtle.set(e.turtleId, (totalLengthByTurtle.get(e.turtleId) ?? 0) + e.segment.length);
    }

    const fullPathByTurtle = new Map<number, string[]>();
    for (const e of Turtle.sceneEntries) {
      const a = mapPoint(e.segment.x1, e.segment.y1);
      const b = mapPoint(e.segment.x2, e.segment.y2);
      const cmd = `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} L ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
      const arr = fullPathByTurtle.get(e.turtleId) ?? [];
      arr.push(cmd);
      fullPathByTurtle.set(e.turtleId, arr);
    }

    const cursorMsByTurtle = new Map<number, number>();
    const layers = new Map<number, string[]>();
    const layer = (zIndex: number): string[] => {
      let items = layers.get(zIndex);
      if (!items) {
        items = [];
        layers.set(zIndex, items);
      }
      return items;
    };
    const turtleLayer = (id: number) => layer(Turtle.stylesById.get(id)?.zIndex ?? 0);
    if (Turtle.grid) {
      const id = `tp-turtle-grid-${Turtle.nextPatternId++}`;
      const color = escapeXml(Turtle.grid.color ?? 'lightgray');
      const fill = escapeXml(Turtle.grid.background ?? 'transparent');
      layer(-1).push(
        `<defs><pattern id="${id}" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="24" height="24" fill="${fill}"/><path d="M0 24V0H24" fill="none" stroke="${color}"/></pattern></defs>`,
        `<rect width="100%" height="100%" fill="url(#${id})"/>`,
      );
    }

    for (const entry of Turtle.sceneEntries) {
      const style = entry.style;
      const a = mapPoint(entry.segment.x1, entry.segment.y1);
      const b = mapPoint(entry.segment.x2, entry.segment.y2);
      const d = `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} L ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;

      const segLenPx = Math.max(1e-9, entry.segment.length * scale);
      const dash = segLenPx.toFixed(2);

      if (style.durationMs > 0) {
        const totalLen = Math.max(1e-9, totalLengthByTurtle.get(entry.turtleId) ?? 1e-9);
        const segDurationMs = Math.max(1, Math.round((style.durationMs * entry.segment.length) / totalLen));
        const cursorMs = cursorMsByTurtle.get(entry.turtleId) ?? 0;
        const segBeginMs = style.beginMs + cursorMs;
        cursorMsByTurtle.set(entry.turtleId, cursorMs + segDurationMs);

        const begin = (Math.max(0, segBeginMs) / 1000).toFixed(3);
        const dur = (Math.max(1, segDurationMs) / 1000).toFixed(3);

        turtleLayer(entry.turtleId).push(
          [
            `<path d="${d}" fill="none" stroke="${escapeXml(style.stroke)}" stroke-width="${style.strokeWidth}" stroke-linecap="${linecap}" stroke-linejoin="${linejoin}" stroke-dasharray="${dash}" stroke-dashoffset="${dash}">`,
            `<animate attributeName="stroke-dashoffset" from="${dash}" to="0" begin="${begin}s" dur="${dur}s" fill="freeze" />`,
            '</path>',
          ].join(''),
        );
      } else {
        turtleLayer(entry.turtleId).push(
          `<path d="${d}" fill="none" stroke="${escapeXml(style.stroke)}" stroke-width="${style.strokeWidth}" stroke-linecap="${linecap}" stroke-linejoin="${linejoin}" />`,
        );
      }
    }

    for (const [turtleId] of fullPathByTurtle.entries()) {
      const entries = Turtle.sceneEntries.filter((e) => e.turtleId === turtleId);
      if (entries.length === 0) continue;

      const runs = groupEntriesByStyleRuns(entries);
      const totalLenAll = Math.max(1e-9, sumLength(entries));

      // Cursor in this turtle timeline
      let runCursorMs = 0;

      for (const run of runs) {
        const style = run.style;
        const runLen = sumLength(run.entries);

        // Duration contribution of this run in the turtle timeline
        const runDurMs = Math.max(1, Math.round((style.durationMs * runLen) / totalLenAll));
        const beginMs = style.beginMs + runCursorMs;

        // No visible moving head for this run, but timeline still advances
        if (style.shape === 'none' || style.durationMs <= 0) {
          runCursorMs += runDurMs;
          continue;
        }

        const runPathParts: string[] = [];
        for (const e of run.entries) {
          const a = mapPoint(e.segment.x1, e.segment.y1);
          const b = mapPoint(e.segment.x2, e.segment.y2);
          runPathParts.push(`M ${a.x.toFixed(2)} ${a.y.toFixed(2)} L ${b.x.toFixed(2)} ${b.y.toFixed(2)}`);
        }

        const shapeSvg = buildShapeSvg(style.shape, style.shapeSize, style.stroke, style.strokeWidth);
        if (shapeSvg !== '') {
          const beginSec = (Math.max(0, beginMs) / 1000).toFixed(3);
          const durSec = (Math.max(1, runDurMs) / 1000).toFixed(3);

          turtleLayer(turtleId).push(
            [
              `<g opacity="0">`,
              `${shapeSvg}`,
              `<set attributeName="opacity" to="1" begin="${beginSec}s" dur="${durSec}s" fill="remove" />`,
              `<animateMotion begin="${beginSec}s" dur="${durSec}s" fill="remove" rotate="auto" path="${runPathParts.join(' ')}" />`,
              "</g>",
            ].join(''),
          );
        }

        runCursorMs += runDurMs;
      }
    }

    const drawnIds = new Set<number>(Turtle.sceneEntries.map((e) => e.turtleId));

    for (const head of Turtle.headsById.values()) {
      if (!drawnIds.has(head.turtleId)) continue;

      const style = Turtle.stylesById.get(head.turtleId) ?? Turtle.defaultStyle();
      if (style.shape === 'none') continue;
      if (style.durationMs > 0) continue;

      const p = mapPoint(head.x, head.y);
      const angleDeg = (head.headingRad * 180) / Math.PI;
      const shapeSvg = buildShapeSvg(style.shape, style.shapeSize, style.stroke, style.strokeWidth);

      if (shapeSvg !== '') {
        turtleLayer(head.turtleId).push(
          `<g transform="translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${angleDeg.toFixed(2)})">${shapeSvg}</g>`,
        );
      }
    }

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">`,
      `<rect width="100%" height="100%" fill="${escapeXml(background)}" />`,
      ...Array.from(layers).sort(([a], [b]) => a - b).map(([, items]) => items.join('\n')),
      '</svg>',
    ].join('\n');
  }

  /**
   * Returns default effective style.
   *
   * @returns Default style object.
   */
  private static defaultStyle(): Required<TurtleStyle> {
    return {
      zIndex: 0,
      stroke: 'currentColor',
      strokeWidth: 2,
      durationMs: 1200,
      beginMs: 0,
      shape: 'triangle',
      shapeSize: 12,
    };
  }

  /**
   * Returns a cloned snapshot of the current style for a turtle.
   *
   * @param turtleId Turtle identifier.
   * @returns Cloned required style.
   */
  private static cloneCurrentStyle(turtleId: number): Required<TurtleStyle> {
    const style = Turtle.stylesById.get(turtleId) ?? Turtle.defaultStyle();
    return { ...style };
  }

  /**
   * Unique turtle id.
   */
  public readonly id: number;

  /**
   * Current mutable state.
   */
  private state: TurtleState;

  /**
   * Push/pop stack of states.
   */
  private stack: TurtleState[] = [];

  /**
   * Creates a new turtle.
   *
   * @param options Initial position, heading and style.
   */
  public constructor(options: TurtleCtorOptions = {}) {
    this.id = Turtle.nextId++;
    this.state = {
      x: options.x ?? 0,
      y: options.y ?? 0,
      headingRad: options.headingRad ?? 0,
    };

    Turtle.stylesById.set(this.id, {
      ...Turtle.defaultStyle(),
      ...(options.style ?? {}),
    });

    Turtle.headsById.set(this.id, {
      turtleId: this.id,
      x: this.state.x,
      y: this.state.y,
      headingRad: this.state.headingRad,
    });
  }

  /**
   * Merges style on this turtle.
   *
   * @param style Partial style override.
   * @returns `this`.
   */
  public setStyle(style: TurtleStyle): this {
    const prev = Turtle.stylesById.get(this.id) ?? Turtle.defaultStyle();
    Turtle.stylesById.set(this.id, { ...prev, ...style });
    return this;
  }

  /**
   * Moves forward in current heading.
   *
   * @param step Distance in world units.
   * @param draw Whether to add a drawn segment.
   * @returns `this`.
   */
  public forward(step: number, draw = true): this {
    const nx = this.state.x + Math.cos(this.state.headingRad) * step;
    const ny = this.state.y + Math.sin(this.state.headingRad) * step;

    if (draw) {
      Turtle.sceneEntries.push({
        turtleId: this.id,
        segment: {
          x1: this.state.x,
          y1: this.state.y,
          x2: nx,
          y2: ny,
          length: Math.hypot(nx - this.state.x, ny - this.state.y),
        },
        style: Turtle.cloneCurrentStyle(this.id),
      });
    }

    this.state = { ...this.state, x: nx, y: ny };
    Turtle.headsById.set(this.id, {
      turtleId: this.id,
      x: this.state.x,
      y: this.state.y,
      headingRad: this.state.headingRad,
    });

    return this;
  }

  /**
   * Moves to absolute coordinates.
   *
   * @param nx Target X.
   * @param ny Target Y.
   * @param drawLine Whether to draw segment from old to new point.
   * @returns `this`.
   */
  public goto(nx: number, ny: number, drawLine = true): this {
    if (drawLine) {
      Turtle.sceneEntries.push({
        turtleId: this.id,
        segment: {
          x1: this.state.x,
          y1: this.state.y,
          x2: nx,
          y2: ny,
          length: Math.hypot(nx - this.state.x, ny - this.state.y),
        },
        style: Turtle.cloneCurrentStyle(this.id),
      });
    }

    const dx = nx - this.state.x;
    const dy = ny - this.state.y;
    const heading = dx === 0 && dy === 0 ? this.state.headingRad : Math.atan2(dy, dx);

    this.state = { ...this.state, x: nx, y: ny, headingRad: heading };
    Turtle.headsById.set(this.id, {
      turtleId: this.id,
      x: this.state.x,
      y: this.state.y,
      headingRad: this.state.headingRad,
    });

    return this;
  }

  /**
   * Rotates left by degrees.
   *
   * @param angleDeg Angle in degrees.
   * @returns `this`.
   */
  public left(angleDeg: number): this {
    this.state = { ...this.state, headingRad: this.state.headingRad + toRad(angleDeg) };
    Turtle.headsById.set(this.id, {
      turtleId: this.id,
      x: this.state.x,
      y: this.state.y,
      headingRad: this.state.headingRad,
    });
    return this;
  }

  /**
   * Rotates right by degrees.
   *
   * @param angleDeg Angle in degrees.
   * @returns `this`.
   */
  public right(angleDeg: number): this {
    this.state = { ...this.state, headingRad: this.state.headingRad - toRad(angleDeg) };
    Turtle.headsById.set(this.id, {
      turtleId: this.id,
      x: this.state.x,
      y: this.state.y,
      headingRad: this.state.headingRad,
    });
    return this;
  }

  /**
   * Pushes current state to stack.
   *
   * @returns `this`.
   */
  public push(): this {
    this.stack.push({ ...this.state });
    return this;
  }

  /**
   * Pops state from stack if available.
   *
   * @returns `this`.
   */
  public pop(): this {
    const restored = this.stack.pop();
    if (restored !== undefined) {
      this.state = restored;
      Turtle.headsById.set(this.id, {
        turtleId: this.id,
        x: this.state.x,
        y: this.state.y,
        headingRad: this.state.headingRad,
      });
    }
    return this;
  }
}

/**
 * Builds centered shape SVG oriented toward +X axis.
 *
 * @param shape Shape kind.
 * @param size Shape size.
 * @param color Fill/stroke color.
 * @param strokeWidth Stroke width reference.
 * @returns SVG snippet.
 */
function buildShapeSvg(shape: TurtleShape, size: number, color: string, strokeWidth: number): string {
  const s = Math.max(4, size);
  const c = escapeXml(color);
  const sw = Math.max(1, strokeWidth * 0.8);

  switch (shape) {
    case 'none':
      return '';
    case 'triangle':
      return `<polygon points="${s},0 ${-s * 0.8},${s * 0.6} ${-s * 0.8},${-s * 0.6}" fill="${c}" stroke="${c}" stroke-width="${sw}" />`;
    case 'square':
      return `<rect x="${-s * 0.7}" y="${-s * 0.7}" width="${s * 1.4}" height="${s * 1.4}" fill="${c}" stroke="${c}" stroke-width="${sw}" />`;
    case 'circle':
      return `<circle cx="0" cy="0" r="${s * 0.75}" fill="${c}" stroke="${c}" stroke-width="${sw}" />`;
    case 'arrow':
      return `<polygon points="${s},0 ${-s * 0.2},${s * 0.7} ${-s * 0.2},${s * 0.3} ${-s},${s * 0.3} ${-s},${-s * 0.3} ${-s * 0.2},${-s * 0.3} ${-s * 0.2},${-s * 0.7}" fill="${c}" stroke="${c}" stroke-width="${sw}" />`;
    case 'turtle':
      return [
        `<ellipse cx="${-s * 0.2}" cy="0" rx="${s * 0.75}" ry="${s * 0.55}" fill="${c}" stroke="${c}" stroke-width="${sw}" />`,
        `<circle cx="${s * 0.75}" cy="0" r="${s * 0.22}" fill="${c}" stroke="${c}" stroke-width="${sw}" />`,
      ].join('');
    case 'rabbit':
      return [
        `<ellipse cx="0" cy="0" rx="${s * 0.55}" ry="${s * 0.42}" fill="${c}" stroke="${c}" stroke-width="${sw}" />`,
        `<ellipse cx="${s * 0.15}" cy="${-s * 0.75}" rx="${s * 0.18}" ry="${s * 0.42}" fill="${c}" />`,
        `<ellipse cx="${-s * 0.15}" cy="${-s * 0.75}" rx="${s * 0.18}" ry="${s * 0.42}" fill="${c}" />`,
      ].join('');
  }
}

/**
 * Returns true if two styles are equivalent for moving-head rendering.
 */
function sameHeadStyle(a: Required<TurtleStyle>, b: Required<TurtleStyle>): boolean {
  return (
    a.stroke === b.stroke &&
    a.strokeWidth === b.strokeWidth &&
    a.durationMs === b.durationMs &&
    a.beginMs === b.beginMs &&
    a.shape === b.shape &&
    a.shapeSize === b.shapeSize
  );
}

/**
 * Converts degrees to radians.
 *
 * @param deg Angle in degrees.
 * @returns Angle in radians.
 */
function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Escapes XML special characters.
 *
 * @param value Raw string.
 * @returns Escaped XML string.
 */
function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}