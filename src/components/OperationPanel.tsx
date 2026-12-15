import { useId, useState, type FormEvent } from 'react';
import { ChevronDown, Plus, RotateCcw, Search, ShieldCheck, Shuffle, Trash2 } from 'lucide-react';
import type { OperationId, TreeKind } from '@/types';
import type { Value } from '@/algorithms';
import { TRAVERSALS, type TraversalOrder } from '@/algorithms/traversal';
import { PRESETS } from '@/data/presets';
import { parseInterval, parseList, parseNumber, randomValues, type Parsed } from '@/utils/input';
import type { Visualizer } from '@/hooks/useVisualizer';
import { useMedia } from '@/hooks/useMedia';

const CHECK_LABEL: Record<TreeKind, string> = {
  rb: 'Validate Red-Black properties',
  avl: 'Validate AVL properties',
  interval: 'Validate interval tree',
};

function Section({ title, children, open = true }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-b border-white/7 last:border-0">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-display text-base font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="size-4 text-haze transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}

/** Left column: everything that changes or queries the tree. */
export function OperationPanel({ kind, viz }: { kind: TreeKind; viz: Visualizer }) {
  const isInterval = kind === 'interval';
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [list, setList] = useState('');
  const [count, setCount] = useState(9);
  const [error, setError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const ids = useId();
  // On small screens the long sections start closed, to keep the page short.
  const wide = useMedia('(min-width: 1024px)');

  const read = (): Parsed<Value> => (isInterval ? parseInterval(a, b) : parseNumber(a, 'key'));
  const go = (op: OperationId) => {
    const v = read();
    setError(v.ok ? null : v.error);
    if (!v.ok) return;
    viz.run(op, v.value);
    if (op === 'insert') {
      setA('');
      setB('');
    }
  };
  const submitList = (e: FormEvent) => {
    e.preventDefault();
    const v = parseList(kind, list);
    setListError(v.ok ? null : v.error);
    if (v.ok) {
      viz.insertList(v.value);
      setList('');
    }
  };
  const groups = [...new Set(PRESETS[kind].map((p) => p.group))];

  return (
    <div className="panel">
      <Section title={isInterval ? 'Work with an interval' : 'Work with a key'}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            go('insert');
          }}
        >
          <div className="flex gap-2">
            <label className="flex-1 text-sm text-haze">
              {isInterval ? 'Low' : 'Key'}
              <input className="field mt-1" inputMode="numeric" value={a} onChange={(e) => setA(e.target.value)} placeholder={isInterval ? '15' : '42'} aria-invalid={!!error} aria-describedby={`${ids}e`} />
            </label>
            {isInterval && (
              <label className="flex-1 text-sm text-haze">
                High
                <input className="field mt-1" inputMode="numeric" value={b} onChange={(e) => setB(e.target.value)} placeholder="20" aria-invalid={!!error} aria-describedby={`${ids}e`} />
              </label>
            )}
          </div>
          <p id={`${ids}e`} role="alert" className="text-sm text-warn empty:hidden mt-2">
            {error}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button type="submit" className="btn btn-primary px-2">
              <Plus className="size-4" aria-hidden /> Insert
            </button>
            <button type="button" className="btn px-2" onClick={() => go('delete')}>
              <Trash2 className="size-4" aria-hidden /> Delete
            </button>
            <button type="button" className="btn px-2" onClick={() => go('search')}>
              <Search className="size-4" aria-hidden /> Search
            </button>
          </div>
          {isInterval && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" className="btn px-2" onClick={() => go('findOverlap')}>
                Any overlap
              </button>
              <button type="button" className="btn px-2" onClick={() => go('findAll')}>
                All overlaps
              </button>
              <button type="button" className="btn col-span-2" onClick={() => viz.run('showMax')}>
                Show every max value
              </button>
            </div>
          )}
        </form>
      </Section>

      <Section title="Examples" open={wide}>
        {groups.map((g) => (
          <div key={g} className="mb-3 last:mb-0">
            <h4 className="mb-1 text-sm text-haze">{g}</h4>
            <ul className="-mx-2">
              {PRESETS[kind]
                .filter((p) => p.group === g)
                .map((p) => (
                  <li key={p.id}>
                    <button type="button" className="w-full cursor-pointer rounded-lg px-2 py-1.5 text-left hover:bg-ink-700/60" onClick={() => viz.load(p.build, p.op, p.value)}>
                      <span className="block font-semibold">{p.name}</span>
                      <span className="block text-sm text-haze">{p.blurb}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </Section>

      <Section title="Build a tree" open={wide}>
        <form onSubmit={submitList}>
          <label className="text-sm text-haze">
            {isInterval ? 'Insert several intervals' : 'Insert several keys'}
            <input className="field mt-1" value={list} onChange={(e) => setList(e.target.value)} placeholder={isInterval ? '[5, 20], [12, 15]' : '10, 20, 30'} aria-invalid={!!listError} aria-describedby={`${ids}l`} />
          </label>
          <p id={`${ids}l`} role="alert" className="mt-2 text-sm text-warn empty:hidden">
            {listError}
          </p>
          <button type="submit" className="btn mt-2 w-full">
            Insert one by one
          </button>
        </form>
        <label className="mt-4 block text-sm text-haze">
          Random tree with <strong className="text-mist tabular-nums">{count}</strong> {count === 1 ? 'node' : 'nodes'}
          <input type="range" min={1} max={31} value={count} onChange={(e) => setCount(Number(e.target.value))} className="mt-2" />
        </label>
        <button type="button" className="btn mt-2 w-full" onClick={() => viz.load(randomValues(kind, count))}>
          <Shuffle className="size-4" aria-hidden /> Generate random tree
        </button>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button type="button" className="btn" onClick={viz.reset}>
            <RotateCcw className="size-4" aria-hidden /> Reset
          </button>
          <button type="button" className="btn" onClick={viz.clear}>
            Clear tree
          </button>
        </div>
      </Section>

      <Section title="Traverse and check" open={wide}>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(TRAVERSALS) as TraversalOrder[]).map((o) => (
            <button key={o} type="button" className="btn px-0 text-sm" title={TRAVERSALS[o].rule} onClick={() => viz.run(o)}>
              {TRAVERSALS[o].name}
            </button>
          ))}
        </div>
        <button type="button" className="btn mt-2 w-full" onClick={viz.runChecks}>
          <ShieldCheck className="size-4" aria-hidden /> {CHECK_LABEL[kind]}
        </button>
        <p className="mt-2 text-sm text-haze">This checks the tree on screen. Pause in the middle of {isInterval ? 'an insert' : 'a fix-up'} to see a property broken.</p>
      </Section>
    </div>
  );
}
