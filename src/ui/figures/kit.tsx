// Drawing kit for the learning diagrams: a 320-unit-wide isometric paper canvas and a few 3D shapes.
// Services are blocks with a top and a side face, stores are cylinders, users stand on a platform,
// and every arrow carries a moving dot whose colour says what kind of traffic it is (see canvas.tsx).
// Colours come from the tone classes in styles.css, so diagrams follow the design tokens.
import type { ReactNode } from 'react';
import type { FigureTone } from '../../content/types';
import { Canvas, DEPTH_X, DEPTH_Y, FLOW_OF_TONE, useCanvasMotion, WIDTH } from './canvas';

export type Tone = FigureTone;
export { WIDTH };
const ARROW_HEAD = 5;

/** `label` is the text alternative: say what the diagram shows, not what it looks like. */
export function Frame({ height, label, children }: { height: number; label: string; children: ReactNode }) {
  return <Canvas height={height} label={label}>{children}</Canvas>;
}

type ShapeProps = { x: number; y: number; w?: number; h?: number; label: string; sub?: string; tone?: Tone };

// Diagram text is monospace (see .paper in styles.css): average advance at 11 px and 9 px.
const LABEL_CHAR_WIDTH = 6.7;
const SUB_CHAR_WIDTH = 5.5;
const TEXT_PADDING = 8;

/** Text longer than the shape is squeezed to fit instead of spilling out of it. */
function fitted(text: string, charWidth: number, width: number): { textLength?: number; lengthAdjust?: 'spacingAndGlyphs' } {
  const available = width - TEXT_PADDING;
  return text.length * charWidth > available ? { textLength: available, lengthAdjust: 'spacingAndGlyphs' } : {};
}

function ShapeText({ cx, cy, width, label, sub }: { cx: number; cy: number; width: number; label: string; sub?: string }) {
  return (
    <>
      <text className="fig-label" x={cx} y={sub === undefined ? cy + 4 : cy - 2} textAnchor="middle" {...fitted(label, LABEL_CHAR_WIDTH, width)}>{label}</text>
      {sub !== undefined && <text className="fig-sub" x={cx} y={cy + 11} textAnchor="middle" {...fitted(sub, SUB_CHAR_WIDTH, width)}>{sub}</text>}
    </>
  );
}

const TILE_MARGIN = 4;

/** The floor tile a shape stands on: its footprint, a little larger, outlined in the shape's tone. */
function Tile({ x, bottom, w }: { x: number; bottom: number; w: number }) {
  const m = TILE_MARGIN;
  const d = `M${x - m} ${bottom + m}h${w + 2 * m}l${DEPTH_X} ${DEPTH_Y - m}h${-(w + 2 * m)}z`;
  return <path className="fig-tile" d={d} />;
}

/** The top and right faces that turn a front rectangle into an isometric block. */
function BlockFaces({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const top = `M${x} ${y}l${DEPTH_X} ${DEPTH_Y}h${w}l${-DEPTH_X} ${-DEPTH_Y}z`;
  const side = `M${x + w} ${y}l${DEPTH_X} ${DEPTH_Y}v${h}l${-DEPTH_X} ${-DEPTH_Y}z`;
  return (
    <>
      <path className="face" d={top} />
      <path className="shade-top" d={top} />
      <path className="face" d={side} />
      <path className="shade-side" d={side} />
    </>
  );
}

/** A service: server, load balancer, cache… drawn as an isometric block. */
export function Box({ x, y, w = 84, h = 38, label, sub, tone = 'plain' }: ShapeProps) {
  return (
    <g className={`fig-shape tone-${tone}`}>
      <Tile x={x} bottom={y + h} w={w} />
      <rect className="face" x={x} y={y} width={w} height={h} />
      <BlockFaces x={x} y={y} w={w} h={h} />
      <ShapeText cx={x + w / 2} cy={y + h / 2} width={w} label={label} sub={sub} />
    </g>
  );
}

/** A data store, drawn as a cylinder with a lit lid. */
export function Cyl({ x, y, w = 76, h = 46, label, sub, tone = 'plain' }: ShapeProps) {
  const ry = 6;
  const body = `M${x} ${y + ry}v${h - 2 * ry}a${w / 2} ${ry} 0 0 0 ${w} 0v${-(h - 2 * ry)}a${w / 2} ${ry} 0 0 0 ${-w} 0z`;
  return (
    <g className={`fig-shape tone-${tone}`}>
      <Tile x={x} bottom={y + h} w={w} />
      <path className="face" d={body} />
      <ellipse className="face" cx={x + w / 2} cy={y + ry} rx={w / 2} ry={ry} />
      <ellipse className="shade-top" cx={x + w / 2} cy={y + ry} rx={w / 2} ry={ry} />
      <ShapeText cx={x + w / 2} cy={y + h / 2 + 4} width={w} label={label} sub={sub} />
    </g>
  );
}

const PLATFORM_HEIGHT = 7;
const PERSON_SPACING = 15;
const MAX_PEOPLE = 6;
const PERSON_COLOURS = 5;

/** Users or clients: small figures standing on a raised platform, with the label above them. */
export function People({ x, y, w = 84, h = 40, label, sub, tone = 'plain' }: ShapeProps) {
  const text = sub === undefined ? label : `${label} · ${sub}`;
  const platformY = y + h - PLATFORM_HEIGHT;
  const count = Math.max(2, Math.min(MAX_PEOPLE, Math.floor((w - 8) / PERSON_SPACING)));
  const gap = (w - 12) / (count - 1);
  return (
    <g className={`fig-shape fig-people tone-${tone}`}>
      <Tile x={x} bottom={y + h} w={w} />
      <rect className="face" x={x} y={platformY} width={w} height={PLATFORM_HEIGHT} />
      <BlockFaces x={x} y={platformY} w={w} h={PLATFORM_HEIGHT} />
      {Array.from({ length: count }, (_, i) => {
        // Alternate heights a little so the group reads as a crowd, not a row of icons.
        const px = x + 6 + i * gap + DEPTH_X / 2;
        const base = platformY + DEPTH_Y / 2;
        const tall = i % 2 === 0 ? 0 : 1.5;
        return (
          <g key={i} className={`fig-person person-${i % PERSON_COLOURS}`}>
            <path d={`M${px - 3.2} ${base}v${-6 - tall}a3.2 3.2 0 0 1 6.4 0v${6 + tall}z`} />
            <circle cx={px} cy={base - 9.5 - tall} r={2.6} />
          </g>
        );
      })}
      <text className="fig-label" x={x + w / 2} y={y + 8} textAnchor="middle" {...fitted(text, LABEL_CHAR_WIDTH, w)}>{text}</text>
    </g>
  );
}

type ArrowProps = { x1: number; y1: number; x2: number; y2: number; label?: string; tone?: Tone; dashed?: boolean; labelBelow?: boolean };

/** Diagram units a traffic dot travels per second. */
const FLOW_SPEED = 70;
const MIN_TRIP_SECONDS = 0.9;
/** Dashed arrows are background or optional traffic: their dots move slower. */
const DASHED_SLOWDOWN = 1.7;

export function Arrow({ x1, y1, x2, y2, label, tone = 'muted', dashed = false, labelBelow = false }: ArrowProps) {
  const animate = useCanvasMotion();
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const wing = (offset: number) => `${x2 - ARROW_HEAD * Math.cos(angle + offset)},${y2 - ARROW_HEAD * Math.sin(angle + offset)}`;
  const flow = FLOW_OF_TONE[tone];
  const trip = Math.max(MIN_TRIP_SECONDS, Math.hypot(x2 - x1, y2 - y1) / FLOW_SPEED) * (dashed ? DASHED_SLOWDOWN : 1);
  return (
    <g className={`fig-arrow tone-${tone}`} data-flow={flow}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} strokeDasharray={dashed ? '4 3' : undefined} />
      <polygon points={`${x2},${y2} ${wing(0.5)} ${wing(-0.5)}`} />
      {animate && (
        <circle className={`fig-dot flow-${flow}`} r={2.8}>
          <animateMotion dur={`${trip.toFixed(2)}s`} repeatCount="indefinite" path={`M${x1} ${y1}L${x2} ${y2}`} />
        </circle>
      )}
      {label !== undefined && <text className="fig-sub fig-arrow-label" x={(x1 + x2) / 2 + 5} y={(y1 + y2) / 2 + (labelBelow ? 10 : -3)}>{label}</text>}
    </g>
  );
}

type NoteProps = { x: number; y: number; text: string; tone?: Tone; anchor?: 'start' | 'middle' | 'end'; strong?: boolean };

export function Note({ x, y, text, tone = 'muted', anchor = 'start', strong = false }: NoteProps) {
  return <text className={`${strong ? 'fig-label' : 'fig-sub'} tone-text-${tone}`} x={x} y={y} textAnchor={anchor}>{text}</text>;
}

/** A horizontal bar: `value` is the filled share (values above 1 are drawn full and should be labelled). */
export function Meter({ x, y, w, value, tone = 'good', label, valueText }: { x: number; y: number; w: number; value: number; tone?: Tone; label: string; valueText: string }) {
  return (
    <g>
      <text className="fig-sub" x={x} y={y - 4}>{label}</text>
      <text className={`fig-sub tone-text-${tone}`} x={x + w} y={y - 4} textAnchor="end">{valueText}</text>
      <rect className="fig-track" x={x} y={y} width={w} height={8} rx={4} />
      <rect className={`fig-fill tone-${tone}`} x={x} y={y} width={Math.max(0, Math.min(1, value)) * w} height={8} rx={4} />
    </g>
  );
}

export function toneForLoad(utilization: number): Tone {
  if (utilization >= 1) return 'bad';
  return utilization >= 0.8 ? 'warn' : 'good';
}

/** An interactive diagram: the drawing, its controls, and one sentence saying what the current state means. */
export function Lab({ children, controls, readout }: { children: ReactNode; controls: ReactNode; readout: string }) {
  return (
    <div className="lab">
      {children}
      <p className="lab-readout" aria-live="polite">{readout}</p>
      <div className="lab-controls">{controls}</div>
    </div>
  );
}
