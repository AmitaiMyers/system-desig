// Renders a diagram described as data (see content/lesson.ts) as a step-through lesson player:
// headline numbers, the isometric canvas with an optional requirements card, a readout, and an
// "In this lesson" stepper. Tapping a component highlights it and everything it talks to.
import { useState, type KeyboardEvent } from 'react';
import type { DiagramEdgeSpec, DiagramNodeSpec, DiagramStat, DiagramState, StateDiagram } from '../../content/types';
import { Icon } from '../primitives/Icon';
import { Canvas, FigureShell } from './canvas';
import { Arrow, Box, Cyl, People, WIDTH } from './kit';

const ROW_HEIGHT = 64;
const NODE_HEIGHT = 40;
const STORE_HEIGHT = 46;
const TOP = 6;
const GUTTER = 12;
/** Delay between components appearing when a step opens. */
const ENTER_STAGGER_MS = 60;

const SHAPES = { box: Box, store: Cyl, people: People } as const;

type Placed = { spec: DiagramNodeSpec; x: number; y: number; w: number; h: number };

function place(spec: DiagramNodeSpec, cols: number): Placed {
  const columnWidth = WIDTH / cols;
  const h = spec.shape === 'store' ? STORE_HEIGHT : NODE_HEIGHT;
  return { spec, x: spec.col * columnWidth + GUTTER / 2, y: TOP + spec.row * ROW_HEIGHT, w: columnWidth * spec.span - GUTTER, h };
}

/** Canvas height that fits a state; the player uses the tallest step so the page does not jump. */
function stateHeight(state: DiagramState): number {
  return Math.max(...state.nodes.map((spec) => { const p = place(spec, state.cols); return p.y + p.h; })) + TOP;
}

/** Arrows leave and enter at the sides that face each other. */
function endpoints(from: Placed, to: Placed): { x1: number; y1: number; x2: number; y2: number } {
  const centerX = (p: Placed) => p.x + p.w / 2;
  const centerY = (p: Placed) => p.y + p.h / 2;
  if (from.spec.row === to.spec.row) {
    const leftToRight = from.x < to.x;
    return { x1: leftToRight ? from.x + from.w : from.x, y1: centerY(from), x2: leftToRight ? to.x : to.x + to.w, y2: centerY(to) };
  }
  const downwards = from.y < to.y;
  return { x1: centerX(from), y1: downwards ? from.y + from.h : from.y, x2: centerX(to), y2: downwards ? to.y : to.y + to.h };
}

/** How far apart a request/reply pair of arrows is drawn, so both stay visible. */
const PAIR_OFFSET = 6;

type Line = { x1: number; y1: number; x2: number; y2: number; labelBelow: boolean };

/** Endpoints for an edge; when the reverse edge also exists, each is shifted to its own side. */
function edgeLine(state: DiagramState, edge: DiagramEdgeSpec, placed: Placed[]): Line {
  const line = endpoints(findPlaced(placed, edge.from), findPlaced(placed, edge.to));
  const paired = state.edges.some((other) => other.from === edge.to && other.to === edge.from);
  if (!paired) return { ...line, labelBelow: false };
  const length = Math.hypot(line.x2 - line.x1, line.y2 - line.y1);
  // The normal of the direction points to opposite sides for the two directions of a pair.
  const nx = (-(line.y2 - line.y1) / length) * PAIR_OFFSET;
  const ny = ((line.x2 - line.x1) / length) * PAIR_OFFSET;
  return { x1: line.x1 + nx, y1: line.y1 + ny, x2: line.x2 + nx, y2: line.y2 + ny, labelBelow: ny > 0 };
}

function findPlaced(placed: Placed[], id: string): Placed {
  const found = placed.find((p) => p.spec.id === id);
  if (found === undefined) throw new Error(`Diagram edge refers to unknown node "${id}"`);
  return found;
}

const touches = (edge: DiagramEdgeSpec, id: string) => edge.from === id || edge.to === id;

/** Ids of the focused node and every node it shares an edge with. */
function neighbourhood(state: DiagramState, focused: string): Set<string> {
  const ids = new Set([focused]);
  for (const edge of state.edges) if (touches(edge, focused)) ids.add(edge.from === focused ? edge.to : edge.from);
  return ids;
}

function describeFocus(state: DiagramState, focused: string): string {
  const spec = state.nodes.find((n) => n.id === focused);
  if (spec === undefined) throw new Error(`Focused node "${focused}" is not in step "${state.name}"`);
  const labelOf = (id: string) => {
    const other = state.nodes.find((n) => n.id === id);
    if (other === undefined) throw new Error(`Diagram edge refers to unknown node "${id}"`);
    return other.label;
  };
  const outgoing = state.edges.filter((e) => e.from === focused).map((e) => labelOf(e.to));
  const incoming = state.edges.filter((e) => e.to === focused).map((e) => labelOf(e.from));
  const parts = [`${spec.label}${spec.sub === null ? '' : ` (${spec.sub})`}`];
  if (incoming.length > 0) parts.push(`receives from ${incoming.join(', ')}`);
  if (outgoing.length > 0) parts.push(`sends to ${outgoing.join(', ')}`);
  if (incoming.length + outgoing.length === 0) parts.push('not connected in this step');
  return `${parts.join(' — ')}.`;
}

/** `offsetY` centres a short step vertically in a canvas sized for the tallest step. */
type StateViewProps = { state: DiagramState; offsetY: number; focused: string | null; onFocus: (id: string) => void };

function StateView({ state, offsetY, focused, onFocus }: StateViewProps) {
  const placed = state.nodes.map((spec) => place(spec, state.cols));
  const near = focused === null ? null : neighbourhood(state, focused);
  const dim = (on: boolean) => (near !== null && !on ? ' fig-dim' : '');
  const onKey = (id: string) => (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onFocus(id);
  };
  return (
    <g className="fig-step" transform={`translate(0 ${offsetY})`}>
      {state.edges.map((edge) => (
        <g key={`${edge.from}-${edge.to}`} className={`fig-edge-group${dim(focused !== null && touches(edge, focused))}`}>
          <Arrow {...edgeLine(state, edge, placed)} label={edge.label === null ? undefined : edge.label} tone={edge.tone} dashed={edge.dashed} />
        </g>
      ))}
      {placed.map(({ spec, x, y, w, h }, index) => {
        const Shape = SHAPES[spec.shape];
        const on = spec.id === focused;
        return (
          <g key={spec.id} className={`fig-node${on ? ' fig-node-on' : ''}${dim(near !== null && near.has(spec.id))}`}
            style={{ animationDelay: `${index * ENTER_STAGGER_MS}ms` }}
            role="button" tabIndex={0} aria-pressed={on} aria-label={`${spec.label}${spec.sub === null ? '' : `, ${spec.sub}`}. Show its connections.`}
            onClick={() => onFocus(spec.id)} onKeyDown={onKey(spec.id)}>
            <Shape x={x} y={y} w={w} h={h} label={spec.label} sub={spec.sub === null ? undefined : spec.sub} tone={spec.tone} />
          </g>
        );
      })}
    </g>
  );
}

/** Headline numbers for the step. Keyed by value, so a changed number pops in. */
function StatCards({ stats }: { stats: DiagramStat[] }) {
  return (
    <dl className="stat-cards">
      {stats.map((stat) => (
        <div key={stat.label} className="stat-card">
          <dt>{stat.label}</dt>
          <dd key={stat.value} className="stat-value">{stat.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function RequirementsCard({ items }: { items: string[] }) {
  return (
    <details className="requirements">
      <summary>Requirements</summary>
      <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
    </details>
  );
}

function LessonStepper({ names, index, onGo }: { names: string[]; index: number; onGo: (index: number) => void }) {
  const last = names.length - 1;
  return (
    <nav className="lesson" aria-label="In this lesson">
      <span className="lesson-overline">In this lesson</span>
      <ol className="lesson-steps">
        {names.map((name, i) => (
          <li key={name}>
            <button className={`lesson-chip${i === index ? ' lesson-chip-on' : i < index ? ' lesson-chip-done' : ''}`}
              aria-current={i === index ? 'step' : undefined} aria-label={`Step ${i + 1}: ${name}`} title={name} onClick={() => onGo(i)}>{i + 1}</button>
          </li>
        ))}
      </ol>
      <p className="lesson-title" aria-live="polite">Step {index + 1} of {names.length}: <strong>{names[index]}</strong></p>
      <div className="lesson-nav">
        <button className="btn" disabled={index === 0} onClick={() => onGo(index - 1)}><Icon name="back" size={18} /> Back</button>
        <button className="btn btn-primary" disabled={index === last} onClick={() => onGo(index + 1)}>Next <Icon name="chevron" size={18} /></button>
      </div>
    </nav>
  );
}

export function StateDiagramView({ diagram }: { diagram: StateDiagram }) {
  const [index, setIndex] = useState(0);
  const [focused, setFocused] = useState<string | null>(null);
  const current = diagram.states[index];
  const stepped = diagram.states.length > 1;
  const height = Math.max(...diagram.states.map(stateHeight));
  const goTo = (next: number) => {
    setIndex(next);
    setFocused(null);
  };
  const toggleFocus = (id: string) => setFocused((previous) => (previous === id ? null : id));
  return (
    <FigureShell badge={stepped ? 'Interactive — step through it, tap a component' : 'Interactive — tap a component'}>
      {current.stats.length > 0 && <StatCards stats={current.stats} />}
      {diagram.requirements.length > 0 && <RequirementsCard items={diagram.requirements} />}
      <div className="lab">
        <Canvas height={height} label={current.readout}>
          <StateView key={index} state={current} offsetY={(height - stateHeight(current)) / 2} focused={focused} onFocus={toggleFocus} />
        </Canvas>
        <p className="lab-readout" aria-live="polite">
          {current.readout}
          {focused !== null && <span className="lab-focus">{describeFocus(current, focused)}</span>}
        </p>
        {stepped && <LessonStepper names={diagram.states.map((s) => s.name)} index={index} onGo={goTo} />}
      </div>
    </FigureShell>
  );
}
