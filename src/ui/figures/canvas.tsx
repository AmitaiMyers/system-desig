// The paper canvas every diagram is drawn on: a light isometric grid, an SVG stage, a legend of the
// traffic dots that are moving, and replay / pause / full-screen controls.
// The figure around it (FigureShell) owns full screen, so labs can grow together with their controls.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { FigureTone } from '../../content/types';
import { REDUCED_MOTION_QUERY, useMediaQuery } from '../primitives/hooks';
import { Icon } from '../primitives/Icon';

/** Width of every diagram in SVG units; heights vary. */
export const WIDTH = 320;
/** How far a block's top and side faces reach up and to the right: the isometric depth. */
export const DEPTH_X = 6;
export const DEPTH_Y = -4;
const PAD = 6;

/** What a moving dot on an arrow stands for. The arrow's tone picks the kind. */
export type FlowKind = 'request' | 'response' | 'miss' | 'event' | 'abuse' | 'failed';

export const FLOW_OF_TONE: Record<FigureTone, FlowKind> = {
  plain: 'request',
  muted: 'request',
  good: 'response',
  warn: 'miss',
  info: 'event',
  abuse: 'abuse',
  bad: 'failed',
};

/** Legend order and wording. */
const FLOW_LABEL: Record<FlowKind, string> = {
  request: 'request',
  response: 'response',
  miss: 'cache miss / slow',
  event: 'write / event',
  abuse: 'abuse',
  failed: 'failed request',
};
const FLOW_ORDER = Object.keys(FLOW_LABEL) as FlowKind[];

/** Whether arrows inside the current canvas should carry moving dots. */
const MotionContext = createContext<boolean | null>(null);

export function useCanvasMotion(): boolean {
  const animate = useContext(MotionContext);
  if (animate === null) throw new Error('A diagram shape was drawn outside a Canvas (use Frame or Canvas)');
  return animate;
}

type Shell = { expanded: boolean; toggle: () => void };
const ShellContext = createContext<Shell | null>(null);

function useFigureShell(): Shell {
  const shell = useContext(ShellContext);
  if (shell === null) throw new Error('A Canvas must be rendered inside a FigureShell');
  return shell;
}

/** The card around one diagram. It can expand to fill the screen; Escape or the button closes it. */
export function FigureShell({ badge, children }: { badge: string | null; children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!expanded) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, [expanded]);
  return (
    <ShellContext.Provider value={{ expanded, toggle: () => setExpanded((value) => !value) }}>
      <figure className={expanded ? 'figure paper figure-expanded' : 'figure paper'}>
        {badge !== null && <figcaption className="figure-badge">{badge}</figcaption>}
        {children}
      </figure>
    </ShellContext.Provider>
  );
}

/** Flow kinds drawn in the SVG right now, read from the arrows' data-flow attributes after each render. */
function useFlowKinds(svgRef: React.RefObject<SVGSVGElement | null>): FlowKind[] {
  const [kinds, setKinds] = useState<FlowKind[]>([]);
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (svg === null) throw new Error('Canvas lost its SVG element');
    const found = FLOW_ORDER.filter((kind) => svg.querySelector(`[data-flow="${kind}"]`) !== null);
    setKinds((previous) => (previous.join() === found.join() ? previous : found));
  });
  return kinds;
}

type CanvasProps = {
  height: number;
  /** The text alternative: say what the diagram shows, not what it looks like. */
  label: string;
  children: ReactNode;
};

export function Canvas({ height, label, children }: CanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const shell = useFigureShell();
  const [paused, setPaused] = useState(false);
  // Re-keying the SVG restarts every animation in it: the dots and the step's entrance.
  const [run, setRun] = useState(0);
  const flows = useFlowKinds(svgRef);
  const animate = !reducedMotion;

  const svg = () => {
    const element = svgRef.current;
    if (element === null) throw new Error('Canvas lost its SVG element');
    return element;
  };
  const togglePause = () => {
    if (paused) svg().unpauseAnimations();
    else svg().pauseAnimations();
    setPaused(!paused);
  };
  const replay = () => {
    setPaused(false);
    setRun((count) => count + 1);
  };

  const viewBox = `${-PAD} ${-PAD + DEPTH_Y} ${WIDTH + 2 * PAD + DEPTH_X} ${height + 2 * PAD - DEPTH_Y}`;
  return (
    <MotionContext.Provider value={animate}>
      <div className={paused ? 'fig-canvas iso-grid fig-paused' : 'fig-canvas iso-grid'}>
        <svg key={run} ref={svgRef} className="fig" viewBox={viewBox} role="img" aria-label={label}>
          {children}
        </svg>
      </div>
      <div className="canvas-bar">
        {animate && flows.length > 0 && (
          <ul className="legend" aria-label="What the moving dots are">
            {flows.map((kind) => <li key={kind}><span className={`legend-dot flow-${kind}`} />{FLOW_LABEL[kind]}</li>)}
          </ul>
        )}
        <div className="canvas-actions">
          {animate && flows.length > 0 && (
            <>
              <button className="canvas-btn" aria-label="Replay the animation" onClick={replay}><Icon name="reset" size={18} /></button>
              <button className="canvas-btn" aria-label={paused ? 'Play the animation' : 'Pause the animation'} onClick={togglePause}><Icon name={paused ? 'play' : 'pause'} size={18} /></button>
            </>
          )}
          <button className="canvas-btn" aria-label={shell.expanded ? 'Exit full screen' : 'Show full screen'} aria-pressed={shell.expanded} onClick={shell.toggle}>
            <Icon name={shell.expanded ? 'collapse' : 'expand'} size={18} />
          </button>
        </div>
      </div>
    </MotionContext.Provider>
  );
}
