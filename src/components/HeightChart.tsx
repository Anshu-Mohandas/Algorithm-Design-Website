import { useMemo, useState, type PointerEvent } from 'react';
import type { TreeKind } from '@/types';
import { runOperation, treeHeight, buildTree } from '@/algorithms';
import { KINDS, TREE_INFO } from '@/data/theme';

type Order = 'sorted' | 'random';
const N = 64;

/** Heights measured by building the trees, one insertion at a time. */
function measure(kind: TreeKind, keys: readonly number[]): number[] {
  let tree = buildTree(kind, []);
  return keys.map((k) => {
    tree = runOperation(tree, 'insert', kind === 'interval' ? { low: k, high: k + 5 } : k, { record: false }).final;
    return treeHeight(tree);
  });
}

function shuffled(): number[] {
  const a = Array.from({ length: N }, (_, i) => i + 1);
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const W = 720;
const H = 300;
const PAD = { l: 40, r: 128, t: 14, b: 40 };

export function HeightChart() {
  const [order, setOrder] = useState<Order>('sorted');
  const [draw, setDraw] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const data = useMemo(() => {
    const keys = order === 'sorted' ? Array.from({ length: N }, (_, i) => i + 1) : shuffled();
    return Object.fromEntries(KINDS.map((k) => [k, measure(k, keys)])) as Record<TreeKind, number[]>;
    // `draw` asks for a new shuffle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order, draw]);

  const top = order === 'sorted' ? 64 : Math.max(12, Math.ceil(Math.max(...KINDS.flatMap((k) => data[k])) / 4) * 4);
  const x = (n: number) => PAD.l + ((n - 1) / (N - 1)) * (W - PAD.l - PAD.r);
  const y = (h: number) => H - PAD.b - (h / top) * (H - PAD.t - PAD.b);
  const at = hover ?? N;

  // Keep the direct labels from sitting on top of each other.
  const ends = KINDS.map((k) => ({ k, y: y(data[k][N - 1]) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 19);
  const spill = Math.max(0, ends[ends.length - 1].y - (H - PAD.b + 4));
  for (const e of ends) e.y -= spill;

  const move = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    setHover(Math.max(1, Math.min(N, Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * (N - 1)) + 1)));
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="seg" role="group" aria-label="Insertion order">
          <button type="button" aria-pressed={order === 'sorted'} onClick={() => setOrder('sorted')}>
            Sorted keys
          </button>
          <button type="button" aria-pressed={order === 'random'} onClick={() => setOrder('random')}>
            Random keys
          </button>
        </div>
        {order === 'random' && (
          <button type="button" className="btn" onClick={() => setDraw(draw + 1)}>
            Shuffle again
          </button>
        )}
      </div>
      <div className="mt-4 overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[34rem]" onPointerMove={move} onPointerLeave={() => setHover(null)} role="img" aria-label={`Height after ${N} insertions: ${KINDS.map((k) => `${TREE_INFO[k].name} ${data[k][N - 1]}`).join(', ')}`}>
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <g key={f}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(top * f)} y2={y(top * f)} stroke="#ffffff" strokeOpacity={f === 0 ? 0.25 : 0.08} />
              <text x={PAD.l - 8} y={y(top * f)} dy="0.35em" textAnchor="end" fontSize={13} fill="#a9b6da">
                {top * f}
              </text>
            </g>
          ))}
          {[1, 16, 32, 48, 64].map((n) => (
            <text key={n} x={x(n)} y={H - PAD.b + 18} textAnchor="middle" fontSize={13} fill="#a9b6da">
              {n}
            </text>
          ))}
          <text x={(PAD.l + W - PAD.r) / 2} y={H - 4} textAnchor="middle" fontSize={13} fill="#a9b6da">
            Keys inserted
          </text>
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} stroke="#fff" strokeOpacity={0.35} />}
          {KINDS.map((k) => (
            <polyline key={k} points={data[k].map((h, i) => `${x(i + 1)},${y(h)}`).join(' ')} fill="none" stroke={TREE_INFO[k].accent} strokeWidth={2.5} strokeLinejoin="round" />
          ))}
          {KINDS.map((k) => (
            <circle key={k} cx={x(at)} cy={y(data[k][at - 1])} r={4.5} fill={TREE_INFO[k].accent} stroke="#0f1730" strokeWidth={2} />
          ))}
          {ends.map((e) => (
            <text key={e.k} x={W - PAD.r + 12} y={e.y} dy="0.35em" fontSize={14} fontWeight={700} fill={TREE_INFO[e.k].accent}>
              {TREE_INFO[e.k].name.replace(' tree', '')} {data[e.k][at - 1]}
            </text>
          ))}
        </svg>
      </div>
      <p className="mt-2 text-sm text-haze">
        Height after {at} {at === 1 ? 'key' : 'keys'}. These numbers come from building the three trees in your browser with the code used in the visualisers.
      </p>
    </div>
  );
}
