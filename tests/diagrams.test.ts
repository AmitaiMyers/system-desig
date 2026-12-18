// Every diagram described as data (lesson players, multi-section topics) must draw and step correctly:
// nodes on the grid without overlaps, edges between real nodes, unique step names, and consistent stats.
import { describe, expect, test } from 'vitest';
import { TOPICS } from '../src/content';
import type { DiagramState, StateDiagram } from '../src/content/types';

const DIAGRAMS: [string, StateDiagram][] = TOPICS.flatMap((topic) =>
  topic.sections.flatMap((section, index) =>
    section.figure === null || typeof section.figure === 'string' ? [] : [[`${topic.id} §${index + 1}`, section.figure] as [string, StateDiagram]],
  ),
);

function checkStep(state: DiagramState): void {
  expect(state.name.trim(), 'step without a name').not.toBe('');
  expect(state.readout.trim(), `step "${state.name}" has no readout`).not.toBe('');
  expect(state.nodes.length, `step "${state.name}" draws nothing`).toBeGreaterThan(0);
  const ids = state.nodes.map((n) => n.id);
  expect(new Set(ids).size, `duplicate node ids in "${state.name}"`).toBe(ids.length);
  for (const node of state.nodes) {
    expect(node.col, `node "${node.id}" starts off the grid in "${state.name}"`).toBeGreaterThanOrEqual(0);
    expect(node.span, `node "${node.id}" has no width in "${state.name}"`).toBeGreaterThanOrEqual(1);
    expect(node.col + node.span, `node "${node.id}" leaves the grid in "${state.name}"`).toBeLessThanOrEqual(state.cols);
  }
  const cells = state.nodes.flatMap((n) => Array.from({ length: n.span }, (_, i) => `${n.col + i},${n.row}`));
  expect(new Set(cells).size, `overlapping nodes in "${state.name}"`).toBe(cells.length);
  for (const edge of state.edges) {
    expect(ids, `edge ${edge.from}→${edge.to} in "${state.name}"`).toEqual(expect.arrayContaining([edge.from, edge.to]));
    expect(edge.from, `edge loops on "${edge.from}" in "${state.name}"`).not.toBe(edge.to);
  }
  // Edges are keyed by their ends, and a duplicate would be drawn on top of the first.
  // A request/reply pair (A→B and B→A) is fine: the player draws the two side by side.
  const keys = state.edges.map((e) => `${e.from}→${e.to}`);
  expect(new Set(keys).size, `the same edge is listed twice in "${state.name}"`).toBe(keys.length);
}

test('there are data-described diagrams to check', () => expect(DIAGRAMS.length).toBeGreaterThan(20));

describe.each(DIAGRAMS)('diagram %s', (_where, diagram) => {
  test('has at least one step', () => expect(diagram.states.length).toBeGreaterThan(0));

  test('every step draws correctly', () => diagram.states.forEach(checkStep));

  test('step names are unique (they label the stepper)', () => {
    const names = diagram.states.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test('headline numbers: none, or the same labels on every step', () => {
    const labels = diagram.states.map((s) => s.stats.map((stat) => stat.label).join('|'));
    expect(new Set(labels).size, 'stat labels differ between steps').toBe(1);
    for (const state of diagram.states) for (const stat of state.stats) expect(stat.value.trim(), `empty stat in "${state.name}"`).not.toBe('');
  });

  test('requirements are non-empty and distinct', () => {
    for (const item of diagram.requirements) expect(item.trim()).not.toBe('');
    expect(new Set(diagram.requirements).size).toBe(diagram.requirements.length);
  });
});

test('the URL shortener walkthrough has 12 steps, stats and requirements', () => {
  const walkthrough = DIAGRAMS.find(([where]) => where.startsWith('url-shortener-walkthrough'));
  if (walkthrough === undefined) throw new Error('URL shortener walkthrough is missing');
  const [, diagram] = walkthrough;
  expect(diagram.states).toHaveLength(12);
  expect(diagram.states[0].name).toBe('The brief');
  expect(diagram.states.every((s) => s.stats.length === 4)).toBe(true);
  expect(diagram.requirements.length).toBeGreaterThan(0);
});
