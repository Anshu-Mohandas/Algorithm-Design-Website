/** AVL tree: a BST in which every balance factor stays in {-1, 0, +1}. */
import type { NodeId, RotationCase, Side, Snapshot, Trace } from '@/types';
import type { TreeNode } from '@/types';
import { descend, emptyTree, missingTrace, nodeLabel, other, Recorder, searchTrace, spliceOut, WorkingTree, type Options } from './core';

const h = (t: WorkingTree, id: NodeId | null): number => t.maybe(id)?.height ?? 0;

/** Recompute the stored height and balance factor from the children. */
function refresh(t: WorkingTree, n: TreeNode): void {
  n.height = 1 + Math.max(h(t, n.left), h(t, n.right));
  n.bf = h(t, n.left) - h(t, n.right);
}

const signed = (n: number): string => (n > 0 ? `+${n}` : `${n}`);
const bfText = (t: WorkingTree, n: TreeNode): string => `${h(t, n.left)} - ${h(t, n.right)} = ${signed(h(t, n.left) - h(t, n.right))}`;

const CASE_TEXT: Record<RotationCase, { path: string; fix: string }> = {
  LL: { path: 'left child, then left again', fix: 'one right rotation' },
  RR: { path: 'right child, then right again', fix: 'one left rotation' },
  LR: { path: 'left child, then right', fix: 'a left rotation, then a right rotation' },
  RL: { path: 'right child, then left', fix: 'a right rotation, then a left rotation' },
};

/** Fix one node whose balance factor is +2 or -2. Returns the new subtree root. */
function rebalance(t: WorkingTree, rec: Recorder, z: TreeNode, why: 'insert' | 'delete'): TreeNode {
  const heavy: Side = z.bf! > 0 ? 'left' : 'right';
  const light = other(heavy);
  const y = t.get(z[heavy]!);
  const yHeavy = heavy === 'left' ? y.bf! : -y.bf!;
  // When y is perfectly balanced (only possible after a deletion) a single
  // rotation is the correct choice; a double rotation would leave it unbalanced.
  const straight = yHeavy >= 0;
  const kase: RotationCase = heavy === 'left' ? (straight ? 'LL' : 'LR') : straight ? 'RR' : 'RL';
  const x = t.get(straight ? y[heavy]! : y[light]!);
  const [zl, yl, xl] = [nodeLabel(z), nodeLabel(y), nodeLabel(x)];
  rec.rotations.push(kase);

  rec.push({
    title: `${zl} is unbalanced: ${kase} case`,
    explain:
      `${zl} has balance factor ${signed(z.bf!)}, so its ${heavy} side is too tall. ` +
      (why === 'insert' ? 'The insertion made that side one level taller. ' : `The deletion made the ${light} side one level shorter. `) +
      (yHeavy === 0
        ? `Its ${heavy} child ${yl} is evenly balanced, so a single rotation is enough and we treat it as ${kase}.`
        : `From ${zl}, the tall path goes to the ${CASE_TEXT[kase].path} (${zl}, ${yl}, ${xl}). This is the ${kase} case, fixed by ${CASE_TEXT[kase].fix}.`),
    current: z.id,
    roles: { [z.id]: 'unbalanced', [y.id]: 'child', [x.id]: 'grandchild' },
    condition: { text: `|BF(${zl})| = ${Math.abs(z.bf!)} > 1`, holds: true },
    tag: kase,
  });

  if (!straight) {
    rec.rotate(
      y,
      heavy,
      `${heavy === 'left' ? 'Left' : 'Right'} rotation at ${yl}`,
      {
        title: `${kase}, rotation 1 of 2: rotate ${heavy} at ${yl}`,
        explain: `The path bends, and one rotation cannot fix a bend. First rotate ${yl} to the ${heavy}. ${xl} moves above ${yl}, and now the path from ${zl} is a straight line.`,
        current: x.id,
        roles: { [z.id]: 'unbalanced', [x.id]: 'child', [y.id]: 'grandchild' },
        changes: [`${xl} moved above ${yl}`],
        tag: kase,
      },
      () => {
        refresh(t, y);
        refresh(t, x);
        refresh(t, z);
      },
    );
  }

  const pivot = straight ? y : x;
  const pl = nodeLabel(pivot);
  const middle = t.maybe(pivot[light]);
  const top = rec.rotate(
    z,
    light,
    `${light === 'left' ? 'Left' : 'Right'} rotation at ${zl}`,
    {
      title: straight ? `${kase}: rotate ${light} at ${zl}` : `${kase}, rotation 2 of 2: rotate ${light} at ${zl}`,
      explain:
        `${pl} moves up and ${zl} moves down to its ${light}. ` +
        (middle ? `The subtree at ${nodeLabel(middle)} lies between ${pl} and ${zl}, so it changes parent and now hangs from ${zl}. ` : '') +
        'The left-to-right order of the keys has not changed.',
      current: pivot.id,
      roles: { [pivot.id]: 'found', [z.id]: 'updated' },
      changes: [`${pl} is the new root of this subtree`, `${zl} is now its ${light} child`],
      tag: kase,
    },
    () => {
      refresh(t, z);
      refresh(t, pivot);
    },
  );

  const touched = straight ? [z, pivot] : [z, y, pivot];
  rec.push({
    title: `Balanced again at ${pl}`,
    explain: 'Only the rotated nodes have new heights. Each of their balance factors is back between -1 and +1.',
    current: top.id,
    roles: Object.fromEntries(touched.map((n) => [n.id, 'updated' as const])),
    condition: { text: `|BF(${pl})| = ${Math.abs(top.bf!)} ≤ 1`, holds: true },
    changes: touched.map((n) => `${nodeLabel(n)}: height ${n.height}, BF ${signed(n.bf!)}`),
    tag: 'update',
  });
  return top;
}

/** Walk from `from` to the root, refreshing heights and rotating where needed. */
function walkUp(t: WorkingTree, rec: Recorder, from: NodeId | null, why: 'insert' | 'delete'): void {
  let id = from;
  while (id !== null) {
    const z = t.get(id);
    const oldHeight = z.height!;
    const oldBf = z.bf!;
    refresh(t, z);
    const zl = nodeLabel(z);
    const balanced = Math.abs(z.bf!) <= 1;
    const changes: string[] = [];
    if (z.height !== oldHeight) changes.push(`Height of ${zl}: ${oldHeight} to ${z.height}`);
    if (z.bf !== oldBf) changes.push(`BF of ${zl}: ${signed(oldBf)} to ${signed(z.bf!)}`);
    rec.push({
      title: `Check balance at ${zl}`,
      explain:
        `Balance factor = height of left subtree - height of right subtree = ${bfText(t, z)}. ` +
        (balanced ? 'That is allowed, so no rotation is needed here.' : 'That is outside -1 to +1, so this node must be fixed.'),
      current: z.id,
      roles: { [z.id]: balanced ? 'updated' : 'unbalanced' },
      condition: { text: `-1 ≤ BF(${zl}) = ${signed(z.bf!)} ≤ 1`, holds: balanced },
      changes,
      tag: 'update',
    });

    const top = balanced ? z : rebalance(t, rec, z, why);
    if (top.height === oldHeight) {
      if (top.parent !== null) {
        rec.push({
          title: 'Stop early',
          explain: `This subtree has the same height (${oldHeight}) as before the ${why === 'insert' ? 'insertion' : 'deletion'}. Nodes above it cannot notice any change, so we can stop.`,
          current: top.id,
          roles: { [top.id]: 'found' },
          condition: { text: `height is still ${oldHeight}`, holds: true },
          tag: 'stop',
        });
      }
      return;
    }
    id = top.parent;
  }
}

const rotationSummary = (rec: Recorder): string =>
  rec.rotations.length === 0 ? 'No rotation was needed.' : `Rotation cases used: ${rec.rotations.join(', ')}.`;

export const avlTree = {
  empty: () => emptyTree('avl'),

  insert(s: Snapshot, key: number, opts: Options = {}): Trace {
    const t = new WorkingTree(s);
    const rec = new Recorder(t, opts.record);
    const label = `Insert ${key}`;
    const d = descend(t, rec, { key }, 'insert');
    if (d.found) return rec.finish('insert', label, `${key} is already in the tree, so nothing changed.`, false);

    const n = t.create({ key, height: 1, bf: 0 });
    t.link(d.last?.id ?? null, d.side, n.id);
    rec.push({
      title: `Insert ${key}`,
      explain: d.last
        ? `The ${d.side} link of ${d.last.key} is empty, so ${key} goes there as a new leaf. Next we walk back up to check the balance.`
        : `The tree is empty, so ${key} becomes the root.`,
      current: n.id,
      roles: { [n.id]: 'new' },
      changes: [`Added ${key} with height 1, BF 0`],
      tag: 'attach',
    });
    walkUp(t, rec, n.parent, 'insert');
    return rec.finish('insert', label, `Inserted ${key}. ${rotationSummary(rec)}`);
  },

  delete(s: Snapshot, key: number, opts: Options = {}): Trace {
    const t = new WorkingTree(s);
    const rec = new Recorder(t, opts.record);
    const d = descend(t, rec, { key }, 'delete');
    if (!d.found) return missingTrace(rec, t, { key }, d.last);
    const cut = spliceOut(
      t,
      rec,
      d.found,
      (y, z) => {
        // y stands in for z until walkUp reaches it, so it starts with z's numbers.
        y.height = z.height;
        y.bf = z.bf;
      },
      ' Next we walk up from here to check the balance.',
    );
    walkUp(t, rec, cut.xParent, 'delete');
    return rec.finish('delete', `Delete ${key}`, `Deleted ${key}. ${rotationSummary(rec)}`);
  },

  search: (s: Snapshot, key: number, opts: Options = {}): Trace => searchTrace(s, { key }, opts),
};
