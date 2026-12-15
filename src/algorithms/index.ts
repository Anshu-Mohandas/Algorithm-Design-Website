/** One entry point for the UI: run any operation on any tree by name. */
import type { Interval, OperationId, Snapshot, Trace, TreeKind } from '@/types';
import { avlTree } from './avlTree';
import { intervalTree } from './intervalTree';
import { redBlackTree } from './redBlackTree';
import { traverse } from './traversal';
import type { Options } from './core';

export * from './core';
export * from './traversal';
export * from './validate';
export { avlTree, intervalTree, redBlackTree };
export { overlaps } from './intervalTree';

/** A key for AVL and Red-Black trees, or an interval for interval trees. */
export type Value = number | Interval;

export const valueLabel = (v: Value): string => (typeof v === 'number' ? String(v) : `[${v.low}, ${v.high}]`);

export function runOperation(s: Snapshot, op: OperationId, value?: Value, opts: Options = {}): Trace {
  if (op === 'inorder' || op === 'preorder' || op === 'postorder') return traverse(s, op, opts);
  if (s.kind === 'interval') {
    if (op === 'showMax') return intervalTree.showMax(s, opts);
    if (typeof value !== 'object') throw new Error('This operation needs an interval');
    return intervalTree[op](s, value, opts);
  }
  if (typeof value !== 'number') throw new Error('This operation needs a number');
  const tree = s.kind === 'avl' ? avlTree : redBlackTree;
  if (op === 'insert' || op === 'delete' || op === 'search') return tree[op](s, value, opts);
  throw new Error(`${op} is not available for this tree`);
}

const empty: Record<TreeKind, () => Snapshot> = {
  avl: avlTree.empty,
  rb: redBlackTree.empty,
  interval: intervalTree.empty,
};

/** Insert values one after another and return the resulting tree. */
export function buildTree(kind: TreeKind, values: readonly Value[]): Snapshot {
  return values.reduce<Snapshot>((s, v) => runOperation(s, 'insert', v, { record: false }).final, empty[kind]());
}

/** Insert several values as one continuous trace that can be stepped through. */
export function insertMany(s: Snapshot, values: readonly Value[]): Trace {
  let tree = s;
  let added = 0;
  const traces = values.map((v) => {
    const tr = runOperation(tree, 'insert', v);
    tree = tr.final;
    if (tr.ok) added += 1;
    return tr;
  });
  const skipped = values.length - added;
  return {
    kind: s.kind,
    op: 'insert',
    label: `Insert ${values.map(valueLabel).join(', ')}`,
    steps: traces.flatMap((tr) => tr.steps),
    result: `Inserted ${added} ${added === 1 ? 'value' : 'values'}${skipped ? `, skipped ${skipped} already in the tree` : ''}.`,
    ok: added > 0,
    final: tree,
    rotations: traces.flatMap((tr) => tr.rotations),
    output: [],
  };
}
