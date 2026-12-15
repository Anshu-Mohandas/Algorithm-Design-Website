import { useMemo } from 'react';
import type { Interval, NodeId, Role, Snapshot } from '@/types';
import { inorderIds, nodeLabel } from '@/algorithms/core';
import { ROLES } from '@/data/theme';

interface Props {
  tree: Snapshot;
  roles?: Readonly<Record<NodeId, Role>>;
  query?: Interval;
  selected?: NodeId | null;
  onSelect?: (id: NodeId) => void;
}

function niceStep(span: number): number {
  const raw = span / 8;
  const pow = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  return [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow;
}

/** Every stored interval drawn to scale, with the query as a vertical band. */
export function NumberLine({ tree, roles = {}, query, selected, onSelect }: Props) {
  const { rows, lo, hi, ticks } = useMemo(() => {
    const items = inorderIds(tree).map((id) => ({ id, low: tree.nodes[id].key, high: tree.nodes[id].high! }));
    const lows = [...items.map((i) => i.low), ...(query ? [query.low] : [])];
    const highs = [...items.map((i) => i.high), ...(query ? [query.high] : [])];
    const min = lows.length ? Math.min(...lows) : 0;
    const max = highs.length ? Math.max(...highs) : 10;
    const tick = niceStep(Math.max(max - min, 4));
    const loT = Math.floor((min - tick * 0.3) / tick) * tick;
    const hiT = Math.ceil((max + tick * 0.3) / tick) * tick;
    // Sorted by low, so first-fit packs them into the fewest rows.
    const ends: number[] = [];
    const placed = items.map((i) => {
      let row = ends.findIndex((e) => e + (hiT - loT) * 0.015 < i.low);
      if (row < 0) row = ends.length;
      ends[row] = i.high;
      return { ...i, row };
    });
    return { rows: placed, lo: loT, hi: hiT, ticks: Array.from({ length: Math.round((hiT - loT) / tick) + 1 }, (_, k) => loT + k * tick) };
  }, [tree, query]);

  const x = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  const w = (a: number, b: number) => `${((b - a) / (hi - lo)) * 100}%`;
  const count = Math.max(1, ...rows.map((r) => r.row + 1));

  return (
    <div className="max-h-48 overflow-y-auto px-6 pt-3 pb-1" role="group" aria-label="Stored intervals on a number line">
      <div className="relative" style={{ height: count * 25 + 30 }}>
        {ticks.map((t) => (
          <div key={t} className="absolute top-0 bottom-6 w-px bg-white/7" style={{ left: x(t) }}>
            <span className="absolute top-full mt-1 -translate-x-1/2 text-xs text-haze tabular-nums">{t}</span>
          </div>
        ))}
        {query && (
          <div
            className="absolute top-0 bottom-6 min-w-0.5 rounded-sm border-x-2 border-note bg-note/18"
            style={{ left: x(query.low), width: w(query.low, query.high) }}
            aria-label={`Query from ${query.low} to ${query.high}`}
          />
        )}
        {rows.map((r) => {
          const role = roles[r.id];
          const color = role && role !== 'pruned' ? ROLES[role].color : 'var(--accent)';
          const n = tree.nodes[r.id];
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => onSelect?.(r.id)}
              className="absolute flex h-5 min-w-2 cursor-pointer items-center justify-center rounded-md text-xs font-bold whitespace-nowrap text-ink-950 transition-all duration-300"
              style={{
                left: x(r.low),
                width: w(r.low, r.high),
                top: r.row * 25,
                background: color,
                opacity: role === 'pruned' ? 0.3 : 1,
                boxShadow: selected === r.id ? '0 0 0 2px white' : undefined,
              }}
              title={`${nodeLabel(n)}, max ${n.max}`}
            >
              <span className={(r.high - r.low) / (hi - lo) < 0.07 ? 'sr-only' : ''}>{nodeLabel(n)}</span>
            </button>
          );
        })}
        {rows.length === 0 && <p className="text-sm text-haze">Intervals appear here once the tree has some.</p>}
      </div>
    </div>
  );
}
