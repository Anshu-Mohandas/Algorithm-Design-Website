import { useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { Trace, TreeKind } from '@/types';
import { buildTree, insertMany, runOperation } from '@/algorithms';
import { TREE_INFO } from '@/data/theme';
import { TreeViewport } from './TreeViewport';

/** Steps worth showing at a glance: skip the plain comparisons. */
const highlights = (t: Trace): Trace => ({ ...t, steps: t.steps.filter((s) => s.changes.length > 0 || s.rotation || !['goLeft', 'goRight', 'update', 'stop', 'loop', 'max'].includes(s.tag ?? '')) });

const demos: { kind: TreeKind; make: () => Trace }[] = [
  { kind: 'avl', make: () => highlights(insertMany(buildTree('avl', [30, 10, 40]), [20, 25, 50, 60])) },
  { kind: 'rb', make: () => highlights(insertMany(buildTree('rb', [20, 10, 30]), [5, 7, 40, 50])) },
  {
    kind: 'interval',
    make: () => runOperation(buildTree('interval', [15, 10, 17, 5, 12, 30].map((low, i) => ({ low, high: [20, 30, 19, 20, 15, 40][i] }))), 'findAll', { low: 14, high: 16 }),
  },
];

/** The homepage scene. It runs the same algorithms as the visualisers. */
export function HeroDemo({ onKind, offsetX }: { onKind: (k: TreeKind) => void; offsetX: number }) {
  const still = useReducedMotion();
  const [at, setAt] = useState({ demo: 0, step: 0 });
  const traces = useMemo(() => demos.map((d) => d.make()), []);
  const trace = traces[at.demo];
  const step = trace.steps[still ? trace.steps.length - 1 : at.step];
  const { kind } = demos[at.demo];

  useEffect(() => onKind(kind), [kind, onKind]);
  useEffect(() => {
    if (still) return;
    const last = at.step >= trace.steps.length - 1;
    const timer = setTimeout(() => setAt(last ? { demo: (at.demo + 1) % demos.length, step: 0 } : { ...at, step: at.step + 1 }), last ? 3200 : 1700);
    return () => clearTimeout(timer);
  }, [at, trace, still]);

  return (
    <>
      <TreeViewport key={kind} tree={step.tree} step={step} drift={!still} interactive={false} offsetX={offsetX} quiet />
      <p className="panel absolute right-4 bottom-4 max-w-[calc(100%-2rem)] px-4 py-2 text-[0.95rem] md:right-8 md:bottom-8">
        <span className="font-semibold text-accent">{TREE_INFO[kind].name}</span>
        <span className="ml-2">{step.title}</span>
      </p>
    </>
  );
}
