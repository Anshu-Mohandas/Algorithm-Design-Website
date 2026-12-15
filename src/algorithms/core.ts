/**
 * Building blocks shared by the three trees: a mutable working copy, a step
 * recorder, and the parts of BST insertion/deletion/search that are identical
 * in every binary search tree.
 */
import type {
  Interval,
  NodeId,
  OperationId,
  RotationCase,
  Side,
  Snapshot,
  Step,
  Trace,
  TreeKind,
  TreeNode,
} from '@/types';

export const emptyTree = (kind: TreeKind): Snapshot => ({ kind, root: null, nodes: {}, nextId: 1 });

export const size = (s: Snapshot): number => Object.keys(s.nodes).length;

/** Number of levels (empty = 0, single node = 1), measured from the pointers. */
export function treeHeight(s: Snapshot, id: NodeId | null = s.root): number {
  if (id === null) return 0;
  const n = s.nodes[id];
  return 1 + Math.max(treeHeight(s, n.left), treeHeight(s, n.right));
}

export function inorderIds(s: Snapshot, id: NodeId | null = s.root, out: NodeId[] = []): NodeId[] {
  if (id === null) return out;
  const n = s.nodes[id];
  inorderIds(s, n.left, out);
  out.push(id);
  inorderIds(s, n.right, out);
  return out;
}

export const subtreeIds = (s: Snapshot, id: NodeId | null): NodeId[] => inorderIds(s, id, []);

export const nodeLabel = (n: Readonly<TreeNode>): string =>
  n.high === undefined ? String(n.key) : `[${n.key}, ${n.high}]`;

export const other = (side: Side): Side => (side === 'left' ? 'right' : 'left');

/** A mutable copy of a snapshot. Every operation works on one of these. */
export class WorkingTree {
  readonly kind: TreeKind;
  root: NodeId | null;
  nextId: number;
  private readonly map = new Map<NodeId, TreeNode>();

  constructor(s: Snapshot) {
    this.kind = s.kind;
    this.root = s.root;
    this.nextId = s.nextId;
    for (const n of Object.values(s.nodes)) this.map.set(n.id, { ...n });
  }

  get(id: NodeId): TreeNode {
    const n = this.map.get(id);
    if (!n) throw new Error(`Node ${id} is not in the tree`);
    return n;
  }

  maybe(id: NodeId | null): TreeNode | null {
    return id === null ? null : this.get(id);
  }

  create(fields: Omit<TreeNode, 'id' | 'left' | 'right' | 'parent'>): TreeNode {
    const n: TreeNode = { id: this.nextId++, left: null, right: null, parent: null, ...fields };
    this.map.set(n.id, n);
    return n;
  }

  remove(id: NodeId): void {
    this.map.delete(id);
  }

  sideOf(n: TreeNode): Side {
    return n.parent !== null && this.get(n.parent).right === n.id ? 'right' : 'left';
  }

  /** Attach `child` under `parent`, or make it the root when parent is null. */
  link(parent: NodeId | null, side: Side, child: NodeId | null): void {
    if (parent === null) this.root = child;
    else this.get(parent)[side] = child;
    if (child !== null) this.get(child).parent = parent;
  }

  /** CLRS TRANSPLANT: put subtree `v` where `u` hangs. */
  transplant(u: TreeNode, v: NodeId | null): void {
    this.link(u.parent, this.sideOf(u), v);
  }

  min(id: NodeId): TreeNode {
    let n = this.get(id);
    while (n.left !== null) n = this.get(n.left);
    return n;
  }

  /**
   * Rotate around `x` in the given direction. Returns the node that took x's
   * place. The middle subtree changes parent; the in-order sequence does not
   * change.
   */
  rotate(x: TreeNode, dir: Side): TreeNode {
    const up = other(dir);
    const yId = x[up];
    if (yId === null) throw new Error(`Cannot rotate ${dir} at ${nodeLabel(x)}: no ${up} child`);
    const y = this.get(yId);
    const middle = y[dir];
    this.transplant(x, y.id);
    this.link(x.id, up, middle);
    this.link(y.id, dir, x.id);
    return y;
  }

  snapshot(): Snapshot {
    const nodes: Record<NodeId, TreeNode> = {};
    for (const [id, n] of this.map) nodes[id] = { ...n };
    return { kind: this.kind, root: this.root, nodes, nextId: this.nextId };
  }
}

type StepInput = Pick<Step, 'title' | 'explain'> & Partial<Omit<Step, 'tree' | 'visited'>>;

/** Collects steps. Each push copies the tree as it stands at that instant. */
export class Recorder {
  readonly steps: Step[] = [];
  readonly rotations: RotationCase[] = [];
  private visited: string[] = [];
  private readonly tree: WorkingTree;
  private readonly enabled: boolean;

  constructor(tree: WorkingTree, enabled = true) {
    this.tree = tree;
    this.enabled = enabled;
  }

  visit(n: TreeNode): void {
    const label = nodeLabel(n);
    if (this.visited[this.visited.length - 1] !== label) this.visited = [...this.visited, label];
  }

  push(step: StepInput): void {
    if (!this.enabled) return;
    this.steps.push({
      roles: {},
      current: null,
      changes: [],
      ...step,
      tree: this.tree.snapshot(),
      visited: this.visited,
    });
  }

  /** Perform a rotation and record it with before/after pictures. */
  rotate(x: TreeNode, dir: Side, label: string, step: StepInput, after?: () => void): TreeNode {
    const before = this.enabled ? this.tree.snapshot() : null;
    const top = this.tree.rotate(x, dir);
    after?.();
    if (before) this.push({ ...step, rotation: { before, after: this.tree.snapshot(), label } });
    return top;
  }

  finish(
    op: OperationId,
    label: string,
    result: string,
    ok = true,
    extra: { query?: Interval; output?: readonly string[] } = {},
  ): Trace {
    return {
      kind: this.tree.kind,
      op,
      label,
      steps: this.steps,
      result,
      ok,
      final: this.tree.snapshot(),
      rotations: this.rotations,
      output: extra.output ?? [],
      query: extra.query,
    };
  }
}

export interface Options {
  /** Turn step recording off for bulk work such as tests and height charts. */
  record?: boolean;
}

/** What to look for: a key, plus a high endpoint when the tree holds intervals. */
export interface Target {
  key: number;
  high?: number;
}

export const targetLabel = (t: Target): string => (t.high === undefined ? `${t.key}` : `[${t.key}, ${t.high}]`);

/** Ordering used by every tree. Interval ties on low are broken by high. */
export function compare(a: Target, b: Target): number {
  return a.key - b.key || (a.high ?? 0) - (b.high ?? 0);
}

export interface Descent {
  /** Exact match, when there is one. */
  found: TreeNode | null;
  /** Last node examined. */
  last: TreeNode | null;
  /** Side of `last` where the search fell off the tree. */
  side: Side;
}

/** Ordinary BST descent, recording one step per comparison. */
export function descend(t: WorkingTree, rec: Recorder, target: Target, goal: 'insert' | 'delete' | 'search'): Descent {
  const want = targetLabel(target);
  const isInterval = target.high !== undefined;
  let id = t.root;
  let last: TreeNode | null = null;
  let side: Side = 'left';
  while (id !== null) {
    const n = t.get(id);
    rec.visit(n);
    const here = nodeLabel(n);
    const c = compare(target, n);
    if (c === 0) {
      rec.push({
        title: `Found ${want}`,
        explain:
          goal === 'insert'
            ? `${want} is already stored here. This tree keeps each ${isInterval ? 'interval' : 'key'} only once, so nothing is inserted.`
            : `${want} matches this node, so the search stops here.`,
        current: n.id,
        roles: { [n.id]: 'found' },
        condition: { text: `${want} = ${here}`, holds: true },
        tag: 'equal',
      });
      return { found: n, last: n, side };
    }
    side = c < 0 ? 'left' : 'right';
    const tie = isInterval && target.key === n.key;
    const childId = n[side];
    const test = tie ? `${want} and ${here} share low ${n.key}, high ${target.high} ${c < 0 ? '<' : '>'} ${n.high}` : `${target.key} ${c < 0 ? '<' : '>'} ${n.key}`;
    const because = tie
      ? `Both intervals start at ${n.key}, so the high endpoint breaks the tie: ${target.high} is ${c < 0 ? 'smaller' : 'larger'} than ${n.high}.`
      : `${target.key} is ${c < 0 ? 'smaller' : 'larger'} than ${n.key}${isInterval ? ' (we compare low endpoints)' : ''}.`;
    rec.push({
      title: `Compare with ${here}`,
      explain: `${because} Everything ${c < 0 ? 'smaller is in the left' : 'larger is in the right'} subtree, so go ${side}${childId === null ? `. The ${side} side is empty` : ''}.`,
      current: n.id,
      roles: { [n.id]: 'current' },
      condition: { text: test, holds: true },
      tag: side === 'left' ? 'goLeft' : 'goRight',
    });
    last = n;
    id = childId;
  }
  return { found: null, last, side };
}

export interface Splice {
  /** Node that moved up into the gap, or null for NIL. */
  x: NodeId | null;
  xParent: NodeId | null;
  xSide: Side;
  /** In-order successor that replaced the deleted node, when it had two children. */
  successor: TreeNode | null;
}

/**
 * Remove node `z` from the links of the tree (CLRS-style, moving the successor
 * node itself rather than copying its key). Balancing is left to the caller.
 */
export function spliceOut(
  t: WorkingTree,
  rec: Recorder,
  z: TreeNode,
  adopt: (successor: TreeNode, z: TreeNode) => void = () => {},
  note = '',
): Splice {
  const zl = nodeLabel(z);
  let x: NodeId | null;
  let xParent: NodeId | null;
  let xSide: Side;
  let successor: TreeNode | null = null;

  if (z.left === null || z.right === null) {
    x = z.left ?? z.right;
    xParent = z.parent;
    xSide = t.sideOf(z);
    const child = t.maybe(x);
    rec.push({
      title: child ? `${zl} has one child` : `${zl} is a leaf`,
      explain: child
        ? `${zl} has only one child, ${nodeLabel(child)}. That child can simply move up and take its place.`
        : `${zl} has no children, so it can be removed without moving any other node.`,
      current: z.id,
      roles: { [z.id]: 'removed', ...(child ? { [child.id]: 'replacement' as const } : {}) },
      condition: { text: child ? 'node has exactly one child' : 'node has no children', holds: true },
      tag: 'zeroOne',
    });
    t.transplant(z, x);
    t.remove(z.id);
    rec.push({
      title: `Remove ${zl}`,
      explain: (child ? `${nodeLabel(child)} now sits where ${zl} was.` : `${zl} is gone. Its place is now an empty (NIL) link.`) + note,
      current: x ?? xParent,
      roles: child ? { [child.id]: 'replacement' } : {},
      changes: [`Removed ${zl}`, ...(child ? [`${nodeLabel(child)} moved up`] : [])],
      tag: 'zeroOne',
    });
  } else {
    rec.push({
      title: `${zl} has two children`,
      explain: `We cannot just cut out ${zl}, because two subtrees hang from it. We need a replacement that keeps the order correct: the in-order successor, which is the smallest node in the right subtree.`,
      current: z.id,
      roles: { [z.id]: 'removed' },
      condition: { text: 'node has two children', holds: true },
      tag: 'successor',
    });
    const y = t.min(z.right);
    const yl = nodeLabel(y);
    rec.visit(y);
    successor = y;
    rec.push({
      title: `Successor is ${yl}`,
      explain: `Go right once, then left as far as possible. That leads to ${yl}. It is larger than everything on the left of ${zl} and smaller than everything else on the right, so it fits exactly.`,
      current: y.id,
      roles: { [z.id]: 'removed', [y.id]: 'replacement' },
      tag: 'successor',
    });
    x = y.right;
    if (y.parent === z.id) {
      xParent = y.id;
      xSide = 'right';
    } else {
      xParent = y.parent;
      xSide = 'left';
      t.transplant(y, y.right);
      t.link(y.id, 'right', z.right);
    }
    t.transplant(z, y.id);
    t.link(y.id, 'left', z.left);
    adopt(y, z);
    t.remove(z.id);
    rec.push({
      title: `${yl} replaces ${zl}`,
      explain: `${yl} moves into the place of ${zl} and takes over both of its subtrees.${note}`,
      current: y.id,
      roles: { [y.id]: 'replacement' },
      changes: [`Removed ${zl}`, `${yl} moved into its place`],
      tag: 'replace',
    });
  }
  return { x, xParent, xSide, successor };
}

/** Exact search, shared by all three trees. */
export function searchTrace(s: Snapshot, target: Target, opts: Options = {}): Trace {
  const t = new WorkingTree(s);
  const rec = new Recorder(t, opts.record);
  const want = targetLabel(target);
  const label = `Search ${want}`;
  if (t.root === null) {
    rec.push({ title: 'The tree is empty', explain: 'There is nothing to search yet. Insert something first.', tag: 'nil' });
    return rec.finish('search', label, `${want} was not found: the tree is empty.`, false);
  }
  const d = descend(t, rec, target, 'search');
  if (d.found) return rec.finish('search', label, `${want} is in the tree.`, true, { output: [want] });
  rec.push({
    title: 'Reached an empty link',
    explain: `If ${want} were in the tree it would have to be here, to the ${d.side} of ${nodeLabel(d.last!)}. The link is empty, so it is not in the tree.`,
    current: d.last!.id,
    roles: { [d.last!.id]: 'current' },
    condition: { text: 'node = NIL', holds: true },
    tag: 'nil',
  });
  return rec.finish('search', label, `${want} is not in the tree.`, false);
}

/** Trace used when a deletion target does not exist. The tree is unchanged. */
export function missingTrace(rec: Recorder, t: WorkingTree, target: Target, last: TreeNode | null): Trace {
  const want = targetLabel(target);
  rec.push({
    title: t.root === null ? 'The tree is empty' : `${want} is not here`,
    explain: t.root === null ? 'There is nothing to delete.' : `The search reached an empty link, so ${want} is not in the tree. Nothing changes.`,
    current: last?.id ?? null,
    roles: last ? { [last.id]: 'current' } : {},
    condition: { text: 'node = NIL', holds: true },
    tag: 'missing',
  });
  return rec.finish('delete', `Delete ${want}`, `${want} is not in the tree, so nothing was deleted.`, false);
}
