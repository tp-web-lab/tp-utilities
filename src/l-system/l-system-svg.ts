/**
 * @module l-system/l-system-svg
 * @summary SVG renderer for L-system turtle segments.
 */

import type { LSystemSvgOptions, LSystemTurtleResult } from './l-system.types.js';

const DEFAULT_WIDTH = 800;
const DEFAULT_HEIGHT = 500;
const DEFAULT_PADDING = 16;

/**
 * Renders turtle output as an SVG string.
 *
 * @param turtle - Turtle interpretation result.
 * @param options - SVG rendering options.
 * @returns SVG markup.
 */
export function renderLSystemSvg(
  turtle: LSystemTurtleResult,
  options: LSystemSvgOptions = {},
): string {
  const width = options.width ?? DEFAULT_WIDTH;
  const height = options.height ?? DEFAULT_HEIGHT;
  const padding = options.padding ?? DEFAULT_PADDING;
  const stroke = options.stroke ?? 'currentColor';
  const strokeWidth = options.strokeWidth ?? 1.5;
  const fill = options.fill ?? 'none';
  const linecap = options.linecap ?? 'round';
  const linejoin = options.linejoin ?? 'round';
  const mode = options.mode ?? 'path';

  const title = options.title?.trim() ?? '';
  const ariaLabel = (options.ariaLabel?.trim() ?? title) || 'L-system diagram';

  const { bounds } = turtle;
  const safeWidth = Math.max(1, bounds.width);
  const safeHeight = Math.max(1, bounds.height);

  const scale = Math.min(
    (width - 2 * padding) / safeWidth,
    (height - 2 * padding) / safeHeight,
  );

  const offsetX = padding - bounds.minX * scale + (width - 2 * padding - safeWidth * scale) / 2;
  const offsetY = padding - bounds.minY * scale + (height - 2 * padding - safeHeight * scale) / 2;

  const geometry =
    mode === 'polyline'
      ? renderPolyline(turtle, scale, offsetX, offsetY)
      : renderPath(turtle, scale, offsetX, offsetY);

  const classAttr = options.className ? ` class="${escapeHtml(options.className)}"` : '';
  const titleNode = title !== '' ? `  <title>${escapeHtml(title)}</title>\n` : '';

  return [
    `<svg${classAttr} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(ariaLabel)}">`,
    `${titleNode}  <g fill="${fill}" stroke="${escapeHtml(stroke)}" stroke-width="${strokeWidth}"`,
    `     stroke-linecap="${linecap}" stroke-linejoin="${linejoin}">`,
    `    ${geometry}`,
    '  </g>',
    '</svg>',
  ].join('\n');
}

function renderPath(
  turtle: LSystemTurtleResult,
  scale: number,
  offsetX: number,
  offsetY: number,
): string {
  if (turtle.segments.length === 0) {
    return '<path d="" />';
  }

  const d = turtle.segments
    .map((segment) => {
      const x1 = segment.x1 * scale + offsetX;
      const y1 = segment.y1 * scale + offsetY;
      const x2 = segment.x2 * scale + offsetX;
      const y2 = segment.y2 * scale + offsetY;
      return `M ${round(x1)} ${round(y1)} L ${round(x2)} ${round(y2)}`;
    })
    .join(' ');

  return `<path d="${d}" />`;
}

function renderPolyline(
  turtle: LSystemTurtleResult,
  scale: number,
  offsetX: number,
  offsetY: number,
): string {
  if (turtle.segments.length === 0) {
    return '<polyline points="" />';
  }

  const points = turtle.segments
    .flatMap((segment) => [
      `${round(segment.x1 * scale + offsetX)},${round(segment.y1 * scale + offsetY)}`,
      `${round(segment.x2 * scale + offsetX)},${round(segment.y2 * scale + offsetY)}`,
    ])
    .join(' ');

  return `<polyline points="${points}" fill="none" />`;
}

function round(value: number): string {
  return value.toFixed(3).replace(/\.?0+$/, '');
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}