import { useId, useMemo } from 'react';
import type { NodeId, Role, Snapshot } from '@/types';
import { inorderIds, nodeLabel } from '@/algorithms/core';
import { ROLES, SCENE, TREE_INFO } from '@/data/theme';
import { GAPS, layoutTree } from '@/visualization/TreeLayout';

interface Props {
  tree: Snapshot;
  roles?: Readonly<Record<NodeId, Role>>;
  className?: string;
  /** Show max, or height and balance factor, under each node. */
  meta?: boolean;
  showNil?: boolean;
  /** Largest scale, in pixels per layout unit. */
  maxUnit?: number;
}

const tint = (hex: string, k: number) => `color-mix(in oklab, ${hex} ${k}%, white)`;

/**
 * A small shaded drawing of a real tree. Shares the layout code with the 3D
 * scene, and also serves as the fallback when WebGL is not available.
 */
export function MiniTree({ tree, roles = {}, className, meta = false, showNil = false, maxUnit = 34 }: Props) {
  const uid = useId();
  const layout = useMemo(() => layoutTree(tree, { ...GAPS[tree.kind], gapY: meta ? 1.95 : 1.6, showNil }), [tree, showNil, meta]);
  const ids = useMemo(() => inorderIds(tree), [tree]);
  const isBox = tree.kind === 'interval';
  const info = TREE_INFO[tree.kind];
  if (tree.root === null) return <p className="py-6 text-center text-haze">The tree is empty.</p>;

  const halfW = isBox ? 0.98 : 0.66;
  const { minX, maxX, minY } = layout.bounds;
  const box = { x: minX - halfW - 0.1, y: -0.75, w: maxX - minX + halfW * 2 + 0.2, h: -minY + 1.5 + (meta ? 0.45 : 0) };
  const fills = tree.kind === 'rb' ? [SCENE.rbRed, '#1c2333'] : [info.deep];

  return (
    <svg
      viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
      className={className}
      style={{ width: '100%', maxWidth: box.w * maxUnit, display: 'block', marginInline: 'auto' }}
      role="img"
      aria-label={`Tree with root ${nodeLabel(tree.nodes[tree.root])}. Left to right: ${ids.map((i) => nodeLabel(tree.nodes[i])).join(', ')}.`}
    >
      <defs>
        {fills.map((f, i) => (
          <radialGradient key={f} id={`${uid}g${i}`} cx="35%" cy="28%" r="80%">
            <stop offset="0%" stopColor={tint(f, 58)} />
            <stop offset="45%" stopColor={f} />
            <stop offset="100%" stopColor={`color-mix(in oklab, ${f} 55%, black)`} />
          </radialGradient>
        ))}
      </defs>
      {ids.map((id) => {
        const n = tree.nodes[id];
        if (n.parent === null) return null;
        const a = layout.nodes.get(n.parent)!;
        const b = layout.nodes.get(id)!;
        return <line key={id} x1={a.x} y1={-a.y} x2={b.x} y2={-b.y} stroke="#6b7aa8" strokeWidth={0.09} strokeLinecap="round" />;
      })}
      {layout.nils.map((n) => {
        const a = layout.nodes.get(n.parent)!;
        return (
          <g key={n.id}>
            <line x1={a.x} y1={-a.y} x2={n.x} y2={-n.y} stroke="#4a5680" strokeWidth={0.05} />
            <rect x={n.x - 0.42} y={-n.y - 0.26} width={0.84} height={0.52} rx={0.06} fill="#05070d" stroke="#5a678f" strokeWidth={0.04} />
            <text x={n.x} y={-n.y} dy="0.35em" textAnchor="middle" fontSize={0.3} fontWeight={700} fill="#b5c0e0">
              NIL
            </text>
          </g>
        );
      })}
      {ids.map((id) => {
        const n = tree.nodes[id];
        const p = layout.nodes.get(id)!;
        const role = roles[id];
        const label = nodeLabel(n);
        const fill = `url(#${uid}g${tree.kind === 'rb' && n.color === 'black' ? 1 : 0})`;
        const stroke = role && role !== 'pruned' ? ROLES[role].color : tree.kind === 'rb' && n.color === 'black' ? '#8c9abf' : 'none';
        const width = role ? 0.13 : 0.06;
        const text = n.max !== undefined ? `max ${n.max}` : n.height !== undefined ? `h ${n.height}  bf ${n.bf! > 0 ? '+' : ''}${n.bf}` : '';
        return (
          <g key={id} opacity={role === 'pruned' ? 0.35 : 1}>
            {isBox ? (
              <rect x={p.x - 0.9} y={-p.y - 0.42} width={1.8} height={0.84} rx={0.3} fill={fill} stroke={stroke} strokeWidth={width} />
            ) : (
              <circle cx={p.x} cy={-p.y} r={0.56} fill={fill} stroke={stroke} strokeWidth={width} />
            )}
            <text x={p.x} y={-p.y} dy="0.35em" textAnchor="middle" fontSize={isBox ? Math.min(0.42, 3 / label.length) : Math.min(0.54, 1.5 / label.length)} fontWeight={700} fill="#fff">
              {label}
            </text>
            {meta && text && (
              <g transform={`translate(${p.x} ${-p.y + (isBox ? 0.66 : 0.82)})`}>
                <rect x={-text.length * 0.075 - 0.16} y={-0.2} width={text.length * 0.15 + 0.32} height={0.4} rx={0.2} fill="#1a2342" />
                <text dy="0.35em" textAnchor="middle" fontSize={0.28} fill="#d3dcf6" fontWeight={600}>
                  {text}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
