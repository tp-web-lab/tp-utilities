// xy-graph-parser.ts

import { evaluateMathExpression } from "./safe-math.js";
import type {
  AxisRange,
  LabeledExpression,
  LabeledParametricExpression,
  XYFunctionGraph,
  XYGraphDiagram,
  XYParametricGraph,
  XYPoint,
  XYPolarGraph,
} from "./xy-graph.types";

/**
 * Splits a comma-separated list while ignoring commas nested inside
 * parentheses.
 *
 * This is useful for numeric expressions such as:
 * - `min(0, PI), max(1, E)`
 * - `-PI, -PI/2, 0, PI/2, PI`
 */
function splitTopLevelCommaList(content: string): string[] {
  const items: string[] = [];
  let current = "";
  let parenthesisDepth = 0;

  for (const character of content) {
    if (character === "(") {
      parenthesisDepth += 1;
    } else if (character === ")") {
      parenthesisDepth -= 1;

      if (parenthesisDepth < 0) {
        throw new Error(`Parenthèse fermante inattendue : ${content}`);
      }
    }

    if (character === "," && parenthesisDepth === 0) {
      items.push(current.trim());
      current = "";
    } else {
      current += character;
    }
  }

  if (parenthesisDepth !== 0) {
    throw new Error(`Parenthèse non fermée : ${content}`);
  }

  items.push(current.trim());

  return items;
}

/**
 * Parses a scalar numeric value.
 *
 * The value may be either a plain number or a simple mathematical expression
 * supported by `safe-math`, for example:
 * - `1.5`
 * - `PI`
 * - `-PI/2`
 * - `2*PI`
 * - `sqrt(2)`
 */
function parseScalar(value: string): number {
  try {
    return evaluateMathExpression(value, {});
  } catch {
    throw new Error(`Expression numérique invalide : ${value}`);
  }
}

/**
 * Parses a numeric list.
 *
 * Supported examples:
 * - `[0, 1, 2]`
 * - `[-PI, -PI/2, 0, PI/2, PI]`
 * - `[sqrt(2), 2*PI]`
 */
function parseNumberList(value: string): number[] {
  const match = value.match(/\[(.*)\]/);

  if (!match) {
    throw new Error(`Liste numérique invalide : ${value}`);
  }

  const content = getCapture(match, 1).trim();

  if (content.length === 0) {
    throw new Error(`Liste numérique vide : ${value}`);
  }

  return splitTopLevelCommaList(content).map((item) => {
    if (item.length === 0) {
      throw new Error(`Expression numérique invalide : ${item}`);
    }

    return parseScalar(item);
  });
}

/**
 * Parses an axis range.
 *
 * Supported examples:
 * - `[0, 10]`
 * - `[0, 2*PI]`
 * - `[-PI/2, PI/2]`
 */
function parseRange(value: string): AxisRange {
  const match = value.match(/\[(.*)\]/);

  if (!match) {
    throw new Error(`Plage invalide : ${value}`);
  }

  const content = getCapture(match, 1).trim();
  const items = splitTopLevelCommaList(content);

  if (items.length !== 2 || items.some((item) => item.length === 0)) {
    throw new Error(`Plage invalide : ${value}`);
  }

  const start = items[0];
  const end = items[1];

  if (start === undefined || end === undefined) {
    throw new Error(`Plage invalide : ${value}`);
  }

  return [parseScalar(start), parseScalar(end)];
}

/**
 * Splits a point list into individual point entries.
 *
 * This helper reads top-level bracketed entries, for example:
 * - `["O", 0, 0]`
 * - `["A", PI/2, 1, 8, -8]`
 *
 * @param content - Point list content without the outer `points [...]` brackets.
 * @returns Point entry strings without their surrounding brackets.
 */
function splitPointEntries(content: string): string[] {
  const entries: string[] = [];
  let current = "";
  let bracketDepth = 0;

  for (const character of content) {
    if (character === "[") {
      if (bracketDepth > 0) {
        current += character;
      }

      bracketDepth += 1;
      continue;
    }

    if (character === "]") {
      bracketDepth -= 1;

      if (bracketDepth < 0) {
        throw new Error(`Crochet fermant inattendu : ${content}`);
      }

      if (bracketDepth === 0) {
        entries.push(current.trim());
        current = "";
      } else {
        current += character;
      }

      continue;
    }

    if (bracketDepth === 0) {
      if (character.trim().length === 0 || character === ",") {
        continue;
      }

      throw new Error(`Liste de points invalide : ${content}`);
    }

    current += character;
  }

  if (bracketDepth !== 0) {
    throw new Error(`Crochet non fermé : ${content}`);
  }

  return entries;
}

/**
 * Parses a single point entry.
 *
 * Supported forms:
 * - `["label", x, y]`
 * - `["label", x, y, dx, dy]`
 *
 * Coordinates are mathematical values. Label offsets are SVG user-unit offsets
 * applied to the label position, not mathematical coordinates.
 *
 * @param entry - Point entry content without surrounding brackets.
 * @returns Parsed point.
 */
function parsePointEntry(entry: string): XYPoint {
  const match = entry.match(/^\s*"([^"]+)"\s*,\s*(.*)\s*$/);

  if (!match) {
    throw new Error(`Point invalide : [${entry}]`);
  }

  const label = getCapture(match, 1);
  const rest = getCapture(match, 2);
  const values = splitTopLevelCommaList(rest);

  if (values.length !== 2 && values.length !== 4) {
    throw new Error(`Point invalide : [${entry}]`);
  }

  if (values.some((value) => value.length === 0)) {
    throw new Error(`Point invalide : [${entry}]`);
  }

  const xExpression = values[0];
  const yExpression = values[1];
  const dxExpression = values[2];
  const dyExpression = values[3];

  if (xExpression === undefined || yExpression === undefined) {
    throw new Error(`Point invalide : [${entry}]`);
  }

  const point: XYPoint = {
    label,
    x: parseScalar(xExpression),
    y: parseScalar(yExpression),
  };

  if (dxExpression !== undefined && dyExpression !== undefined) {
    point.dx = parseScalar(dxExpression);
    point.dy = parseScalar(dyExpression);
  }

  return point;
}

/**
 * Parses a point list.
 *
 * Point coordinates and optional label offsets are scalar expressions evaluated
 * by `safe-math`.
 *
 * Supported examples:
 * - `points [["O", 0, 0]]`
 * - `points [["A", PI/2, 1], ["B", PI, 0]]`
 * - `points [["C", sqrt(2), -sqrt(2), 8, -8]]`
 */
function parsePointList(line: string): XYPoint[] {
  const match = line.match(/\[(.*)\]/);

  if (!match) {
    throw new Error(`Liste de points invalide : ${line}`);
  }

  const content = getCapture(match, 1).trim();

  if (content.length === 0) {
    return [];
  }

  const entries = splitPointEntries(content);

  if (entries.length === 0) {
    throw new Error(`Liste de points invalide : ${line}`);
  }

  return entries.map(parsePointEntry);
}

function getCapture(match: RegExpMatchArray, index: number): string {
  const value = match[index];

  if (value === undefined) {
    throw new Error(`Capture manquante à l'index ${index}`);
  }

  return value;
}

/**
 * Parses a quoted value.
 *
 * Example:
 * - `title "My title"`
 */
function parseQuotedValue(line: string): string {
  const match = line.match(/"([^"]*)"/);

  if (!match) {
    throw new Error(`Chaîne invalide : ${line}`);
  }

  return getCapture(match, 1);
}

/**
 * Parses a function list for Cartesian and polar graphs.
 *
 * Supported examples:
 * - `functions ["sin(x)", "cos(x)"]`
 * - `functions [["sine", "sin(x)"], ["cosine", "cos(x)"]]`
 */
function parseFunctionList(line: string): LabeledExpression[] {
  const labeledMatches = [
    ...line.matchAll(/\[\s*"([^"]+)"\s*,\s*"([^"]+)"\s*\]/g),
  ];

  if (/\bfunctions\s*\[\s*\[/.test(line) && labeledMatches.length > 0) {
    return labeledMatches.map((match) => {
      const label = getCapture(match, 1);
      const expression = getCapture(match, 2);

      return { label, expression };
    });
  }

  const matches = [...line.matchAll(/"([^"]+)"/g)];

  if (matches.length === 0) {
    throw new Error(`Liste de fonctions invalide : ${line}`);
  }

  return matches.map((match) => {
    const expression = getCapture(match, 1);

    return {
      label: expression,
      expression,
    };
  });
}

/**
 * Parses a function list for parametric graphs.
 *
 * Supported examples:
 * - `functions [["cos(t)", "sin(t)"]]`
 * - `functions [["circle", "cos(t)", "sin(t)"]]`
 */
function parseParametricFunctionList(
  line: string,
): LabeledParametricExpression[] {
  const labeledMatches = [
    ...line.matchAll(
      /\[\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*"([^"]+)"\s*\]/g,
    ),
  ];

  if (labeledMatches.length > 0) {
    return labeledMatches.map((match) => {
      const label = getCapture(match, 1);
      const xExpression = getCapture(match, 2);
      const yExpression = getCapture(match, 3);

      return { label, xExpression, yExpression };
    });
  }

  const matches = [
    ...line.matchAll(/\[\s*"([^"]+)"\s*,\s*"([^"]+)"\s*\]/g),
  ];

  if (matches.length === 0) {
    throw new Error(`Liste de fonctions paramétriques invalide : ${line}`);
  }

  return matches.map((match) => {
    const xExpression = getCapture(match, 1);
    const yExpression = getCapture(match, 2);

    return {
      label: `{ x=${xExpression}; y=${yExpression} }`,
      xExpression,
      yExpression,
    };
  });
}

/**
 * Merges multiline list blocks into single logical lines.
 *
 * This parser keeps a deliberately small block model. Only list-like
 * attributes whose value may span several lines are merged.
 *
 * Supported multiline attributes:
 * - `functions`
 * - `points`
 */
function mergeMultilineBlocks(source: string): string[] {
  const lines = source
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const result: string[] = [];
  let buffer: string[] = [];
  let bracketDepth = 0;

  for (const line of lines) {
    const opens = [...line.matchAll(/\[/g)].length;
    const closes = [...line.matchAll(/\]/g)].length;

    if (
      buffer.length > 0 ||
      line.startsWith("functions") ||
      line.startsWith("points")
    ) {
      buffer.push(line);
      bracketDepth += opens - closes;

      if (bracketDepth === 0) {
        result.push(buffer.join(" "));
        buffer = [];
      }

      continue;
    }

    result.push(line);
  }

  if (buffer.length > 0) {
    throw new Error(`Bloc incomplet : ${buffer.join(" ")}`);
  }

  return result;
}

export function parseXYGraph(source: string): XYGraphDiagram {
  const lines = mergeMultilineBlocks(source)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const kind = lines[0];

  const base = {
    title: undefined as string | undefined,
    legendX: undefined as string | undefined,
    legendY: undefined as string | undefined,
    xAxis: [-10, 10] as AxisRange,
    yAxis: [-10, 10] as AxisRange,
    xTicks: undefined as number[] | undefined,
    yTicks: undefined as number[] | undefined,
    points: [] as XYPoint[],
    samples: 512,
  };

  let tAxis: AxisRange = [0, Math.PI * 2];
  let thetaAxis: AxisRange = [0, Math.PI * 2];
  let functions: LabeledExpression[] = [];
  let parametricFunctions: LabeledParametricExpression[] = [];

  for (const line of lines.slice(1)) {
    if (line.startsWith("title")) {
      base.title = parseQuotedValue(line);
    } else if (line.startsWith("legend-x")) {
      base.legendX = parseQuotedValue(line);
    } else if (line.startsWith("legend-y")) {
      base.legendY = parseQuotedValue(line);
    } else if (line.startsWith("x-axis")) {
      base.xAxis = parseRange(line);
    } else if (line.startsWith("y-axis")) {
      base.yAxis = parseRange(line);
    } else if (line.startsWith("t-axis")) {
      if (kind === "xyPolarGraph") {
        thetaAxis = parseRange(line);
      } else {
        tAxis = parseRange(line);
      }
    } else if (line.startsWith("theta-axis")) {
      thetaAxis = parseRange(line);
    } else if (line.startsWith("samples")) {
      base.samples = Number(line.replace("samples", "").trim());
    } else if (line.startsWith("functions")) {
      if (kind === "xyParametricGraph") {
        parametricFunctions = parseParametricFunctionList(line);
      } else {
        functions = parseFunctionList(line);
      }
    } else if (line.startsWith("points")) {
      base.points = parsePointList(line);
    } else if (line.startsWith("x-ticks")) {
      base.xTicks = parseNumberList(line);
    } else if (line.startsWith("y-ticks")) {
      base.yTicks = parseNumberList(line);
    }
  }

  if (kind === "xyFunctionGraph" && functions.length === 0) {
    throw new Error("Aucune fonction définie");
  }

  if (kind === "xyParametricGraph" && parametricFunctions.length === 0) {
    throw new Error("Aucune fonction paramétrique définie");
  }

  if (kind === "xyPolarGraph" && functions.length === 0) {
    throw new Error("Aucune fonction polaire définie");
  }

  if (kind === "xyFunctionGraph") {
    return {
      ...base,
      kind,
      functions,
    } satisfies XYFunctionGraph;
  }

  if (kind === "xyParametricGraph") {
    return {
      ...base,
      kind,
      tAxis,
      functions: parametricFunctions,
    } satisfies XYParametricGraph;
  }

  if (kind === "xyPolarGraph") {
    return {
      ...base,
      kind,
      thetaAxis,
      functions,
    } satisfies XYPolarGraph;
  }

  throw new Error(`Type de graphe inconnu : ${kind}`);
}