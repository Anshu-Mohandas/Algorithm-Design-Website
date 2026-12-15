/**
 * Turns a tree snapshot into positions. Pure function of the tree's shape:
 * nothing here is hand-placed. Uses the contour method (Reingold-Tilford):
 * subtrees are pushed apart until no level overlaps, and parents sit above the
 * middle of their children. An only child is still offset to its own side.
 */
import type { DoubleBlack, NodeId, Side, Snapshot } from '@/types';

export interface PlacedNode {
  id: NodeId;
  x: number;
  y: number;
  z: number;
  depth: number;
}

export interface PlacedNil {
  /** Stable name such as "nil-7-left". */
  id: string;
  parent: NodeId;
  side: Side;
  x: number;
  y: number;
  z: number;
}

export interface Layout {
  nodes: Map<NodeId, PlacedNode>;
  nils: PlacedNil[];
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
}

export interface LayoutOptions {
  /** Minimum horizontal distance between neighbours on a level. */
  gapX: number;
  gapY: number;
  showNil?: boolean;
  /** A double black NIL is always shown, even when other NILs are hidden. */
  doubleBlack?: DoubleBlack;
}

interface Box {
  id: NodeId | null;
  nil?: { parent: NodeId; side: Side };
  left: Box | null;
  right: Box | null;
  /** Offset from parent. */
  dx: number;
  /** Leftmost and rightmost offset at each level, relative to this box. */
  lo: number[];
  hi: number[];
}

const leaf = (id: NodeId | null, nil?: Box['nil']): Box => ({ id, nil, left: null, right: null, dx: 0, lo: [0], hi: [0] });

export function layoutTree(s: Snapshot, opts: LayoutOptions): Layout {
  const { gapX, gapY, showNil = false, doubleBlack } = opts;

  const nilBox = (parent: NodeId, side: Side): Box | null => {
    const isDouble = doubleBlack?.id === null && doubleBlack.parent === parent && doubleBlack.side === side;
    return showNil || isDouble ? leaf(null, { parent, side }) : null;
  };

  const build = (id: NodeId): Box => {
    const n = s.nodes[id];
    const left = n.left === null ? nilBox(id, 'left') : build(n.left);
    const right = n.right === null ? nilBox(id, 'right') : build(n.right);
    const box = leaf(id);
    box.left = left;
    box.right = right;
    if (left && right) {
      let gap = gapX;
      for (let i = 0; i < Math.min(left.hi.length, right.lo.length); i++) gap = Math.max(gap, left.hi[i] - right.lo[i] + gapX);
      left.dx = -gap / 2;
      right.dx = gap / 2;
    } else {
      if (left) left.dx = -gapX / 2;
      if (right) right.dx = gapX / 2;
    }
    const depth = Math.max(left?.lo.length ?? 0, right?.lo.length ?? 0);
    for (let i = 0; i < depth; i++) {
      const l = left && i < left.lo.length ? left : null;
      const r = right && i < right.lo.length ? right : null;
      box.lo.push(Math.min(l ? l.dx + l.lo[i] : Infinity, r ? r.dx + r.lo[i] : Infinity));
      box.hi.push(Math.max(l ? l.dx + l.hi[i] : -Infinity, r ? r.dx + r.hi[i] : -Infinity));
    }
    return box;
  };

  const nodes = new Map<NodeId, PlacedNode>();
  const nils: PlacedNil[] = [];
  const bounds = { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  if (s.root === null) return { nodes, nils, bounds };

  const root = build(s.root);
  const half = Math.max(-Math.min(...root.lo), Math.max(...root.hi), gapX);

  const place = (box: Box, x: number, depth: number) => {
    const y = -depth * gapY;
    // Wide trees curve gently towards the viewer, like a curved monitor.
    const z = (x / half) ** 2 * Math.min(half * 0.12, 1.6);
    bounds.minX = Math.min(bounds.minX, x);
    bounds.maxX = Math.max(bounds.maxX, x);
    bounds.minY = Math.min(bounds.minY, y);
    if (box.id !== null) nodes.set(box.id, { id: box.id, x, y, z, depth });
    else if (box.nil) nils.push({ id: `nil-${box.nil.parent}-${box.nil.side}`, ...box.nil, x, y, z });
    if (box.left) place(box.left, x + box.left.dx, depth + 1);
    if (box.right) place(box.right, x + box.right.dx, depth + 1);
  };
  place(root, 0, 0);
  return { nodes, nils, bounds };
}

export const GAPS = {
  interval: { gapX: 2.5, gapY: 1.95 },
  avl: { gapX: 1.95, gapY: 1.95 },
  rb: { gapX: 1.7, gapY: 1.75 },
} as const;
