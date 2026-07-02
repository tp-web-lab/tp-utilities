// xy-graph.ts

import { parseXYGraph } from "./xy-graph-parser.js";
import { renderXYGraphSvg } from "./xy-graph-renderer.js";
import { sampleXYGraph } from "./xy-graph-sampler.js";

/**
 * Fonction principale :
 * source Mermaid-like -> SVG.
 */
export function renderXYGraph(source: string): string {
  const diagram = parseXYGraph(source);
  const curves = sampleXYGraph(diagram);

  return renderXYGraphSvg(diagram, curves);
}