import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, Focus, Maximize } from 'lucide-react';
import type { OperationId, TreeKind } from '@/types';
import { PRESETS } from '@/data/presets';
import { PSEUDOCODE } from '@/data/pseudocode';
import { TREE_INFO } from '@/data/theme';
import { useVisualizer } from '@/hooks/useVisualizer';
import { usePage } from '@/hooks/usePage';
import { decodeValues } from '@/utils/input';
import type { CameraCommand } from '@/visualization/CameraControls';
import { AlgorithmSteps, ChecksPanel } from './AlgorithmSteps';
import { CodePanel } from './CodePanel';
import { ComplexityCard } from './ComplexityCard';
import { NodeProperties } from './NodeProperties';
import { NumberLine } from './NumberLine';
import { OperationPanel } from './OperationPanel';
import { Transport } from './Transport';
import { TreeViewport } from './TreeViewport';

const START: Record<TreeKind, string> = { interval: 'many', avl: 'lr', rb: 'bend' };

/** Read ?build=...&op=...&value=... and fall back to a good first example. */
function initialFrom(kind: TreeKind, params: URLSearchParams) {
  const build = decodeValues(kind, params.get('build'));
  const value = decodeValues(kind, params.get('value'))?.[0];
  const op = params.get('op');
  if (build && value !== undefined && (op === 'insert' || op === 'delete' || (kind === 'interval' && op === 'findAll'))) {
    return { build, op: op as OperationId, value };
  }
  if (build) return { build };
  return PRESETS[kind].find((p) => p.id === START[kind])!;
}

export function VisualizerPage({ kind }: { kind: TreeKind }) {
  const info = TREE_INFO[kind];
  usePage(`${info.name} visualiser`, info.accent);
  const [params] = useSearchParams();
  const viz = useVisualizer(kind, () => initialFrom(kind, params));
  const [showNil, setShowNil] = useState(false);
  const [command, setCommand] = useState<CameraCommand>({ type: 'reset', id: 0 });
  const { trace, step, shown, index, playing, seek, play, checks, overrides, selected } = viz;

  // Space and arrow keys drive the player unless the user is typing or on a control.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select') || (e.key === ' ' && el.closest('button, a, summary'))) return;
      if (e.key === ' ') play(!playing);
      else if (e.key === 'ArrowRight') seek(index + 1);
      else if (e.key === 'ArrowLeft') seek(index - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playing, index, play, seek]);

  // On small screens the controls sit below the scene, so bring it back into view.
  const started = useRef(trace);
  useEffect(() => {
    if (trace === started.current) return;
    started.current = trace;
    if (trace && window.matchMedia('(max-width: 1023px)').matches) window.scrollTo({ top: 0 });
  }, [trace]);

  const op = trace?.op ?? 'insert';
  const code = PSEUDOCODE[kind][op];
  const roles = overrides ?? step?.roles;
  const camera = (type: CameraCommand['type']) => setCommand((c) => ({ type, id: c.id + 1 }));

  return (
    <main className="mx-auto grid max-w-[1720px] grid-cols-[minmax(0,1fr)] gap-3 p-3 lg:h-[calc(100dvh-3.75rem)] lg:grid-cols-[18.5rem_minmax(0,1fr)_22rem] lg:grid-rows-[minmax(0,1fr)]">
      <h1 className="sr-only">{info.name} visualiser</h1>

      <div className="order-3 min-h-0 min-w-0 lg:order-1 lg:overflow-y-auto lg:pr-1">
        <OperationPanel kind={kind} viz={viz} />
      </div>

      <div className="order-1 flex min-h-0 min-w-0 flex-col gap-3 lg:order-2">
        <div
          className="relative h-[56dvh] min-h-80 overflow-hidden rounded-2xl border border-white/8 lg:h-auto lg:flex-1"
          style={{ background: `radial-gradient(90% 70% at 50% 8%, color-mix(in oklab, ${info.deep} 26%, #101935), #0b1226 72%)` }}
        >
          <TreeViewport
            tree={shown}
            step={step}
            overrides={overrides}
            selected={selected}
            onSelect={viz.select}
            showNil={showNil}
            speed={viz.speed}
            command={command}
          />
          {shown.root === null && (
            <div className="pointer-events-none absolute inset-0 grid place-content-center px-6 text-center">
              <p className="font-display text-2xl font-semibold">The tree is empty</p>
              <p className="mt-1 text-haze">Insert {kind === 'interval' ? 'an interval' : 'a key'}, or pick an example to start.</p>
            </div>
          )}
          {selected !== null && (
            <NodeProperties tree={shown} id={selected} step={step} role={roles?.[selected]} onClose={() => viz.select(null)} onSelect={viz.select} />
          )}
          <div className="absolute top-3 right-3 flex flex-wrap justify-end gap-2">
            {kind === 'rb' && (
              <button type="button" className="btn" aria-pressed={showNil} onClick={() => setShowNil(!showNil)}>
                {showNil ? 'Hide NIL leaves' : 'Show NIL leaves'}
              </button>
            )}
            <button type="button" className="btn btn-icon" onClick={() => camera('fit')} aria-label="Fit tree to view" title="Fit tree to view">
              <Maximize className="size-4" />
            </button>
            <button type="button" className="btn btn-icon" onClick={() => camera('reset')} aria-label="Reset camera" title="Reset camera">
              <Focus className="size-4" />
            </button>
          </div>
          {viz.notice && (
            <p role="alert" className="panel absolute inset-x-3 bottom-3 mx-auto w-fit px-4 py-2 text-note">
              {viz.notice}
            </p>
          )}
        </div>
        {kind === 'interval' && (
          <div className="panel">
            <NumberLine tree={shown} roles={roles} query={trace?.query} selected={selected} onSelect={viz.select} />
          </div>
        )}
        <Transport viz={viz} />
      </div>

      <div className="contents lg:order-3 lg:flex lg:min-h-0 lg:min-w-0 lg:flex-col gap-3 lg:overflow-y-auto lg:pr-1">
        <div className="order-2 space-y-3 lg:shrink-0">
          {checks && <ChecksPanel checks={checks} midway={!viz.atEnd} onClose={viz.hideChecks} />}
          {trace && step ? (
            <AlgorithmSteps trace={trace} step={step} index={index} />
          ) : (
            <section className="panel p-4">
              <h3 className="text-xl font-semibold">Ready when you are</h3>
              <p className="mt-2 leading-relaxed text-haze">
                Insert, delete or search for something. Each step is explained here while the tree moves. Click any node to inspect it, and drag to rotate the
                scene.
              </p>
            </section>
          )}
        </div>
        <div className="order-4 flex flex-col gap-3 lg:shrink-0">
          {code && <CodePanel lines={code} tag={step?.tag} title="Pseudocode" />}
          <ComplexityCard kind={kind} op={op} tree={shown} />
          <Link to={info.learn} className="btn shrink-0">
            <BookOpen className="size-4" aria-hidden /> Read the {info.name} lesson
          </Link>
        </div>
      </div>
    </main>
  );
}
