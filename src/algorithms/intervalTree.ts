/**
 * Augmented interval search tree: a plain BST ordered by low endpoint, where
 * every node also stores the largest high endpoint in its subtree.
 *
 * It is deliberately not self-balancing. Costs are O(h), where h is the height,
 * and h can reach n for sorted input.
 */
import type { Interval, NodeId, Role, Snapshot, Trace, TreeNode } from '@/types';
import { descend, emptyTree, missingTrace, nodeLabel, Recorder, searchTrace, spliceOut, subtreeIds, WorkingTree, type Options } from './core';

/** Closed intervals overlap when each one starts before the other ends. */
export const overlaps = (a: Interval, b: Interval): boolean => a.low <= b.high && b.low <= a.high;

const text = (i: Interval): string => `[${i.low}, ${i.high}]`;
const target = (i: Interval) => ({ key: i.low, high: i.high });

function computeMax(t: WorkingTree, n: TreeNode): number {
  return Math.max(n.high!, t.maybe(n.left)?.max ?? -Infinity, t.maybe(n.right)?.max ?? -Infinity);
}

/** Spell out the max formula with this node's real numbers. */
function maxFormula(t: WorkingTree, n: TreeNode): string {
  const part = (id: NodeId | null) => (id === null ? 'none' : String(t.get(id).max));
  return `max = largest of high ${n.high}, left max ${part(n.left)}, right max ${part(n.right)} = ${computeMax(t, n)}`;
}

/** Recompute max from `from` up to the root. */
function walkUp(t: WorkingTree, rec: Recorder, from: NodeId | null, why: 'insert' | 'delete', cause: string): void {
  let id = from;
  while (id !== null) {
    const n = t.get(id);
    const before = n.max!;
    n.max = computeMax(t, n);
    const changed = n.max !== before;
    const nl = nodeLabel(n);
    rec.push({
      title: changed ? `Update max at ${nl}` : `max at ${nl} stays ${before}`,
      explain:
        `${maxFormula(t, n)}. ` +
        (changed
          ? why === 'insert'
            ? `${cause} is in this subtree and reaches further right than anything that was here, so max grows.`
            : `${cause} was the interval that reached furthest right here, so max shrinks.`
          : `The ${why === 'insert' ? 'new' : 'deleted'} interval does not change the furthest endpoint here.`),
      current: n.id,
      roles: { [n.id]: changed ? 'updated' : 'current' },
      condition: { text: `new max ${n.max} ≠ old max ${before}`, holds: changed },
      changes: changed ? [`max of ${nl}: ${before} to ${n.max}`] : [],
      tag: 'max',
    });
    id = n.parent;
  }
}

/** Mark matches and pruned subtrees that stay visible for the rest of a query. */
class QueryMarks {
  private readonly roles: Record<NodeId, Role> = {};
  private readonly t: WorkingTree;
  constructor(t: WorkingTree) {
    this.t = t;
  }
  prune(id: NodeId | null): void {
    if (id === null) return;
    for (const k of subtreeIds(this.t.snapshot(), id)) this.roles[k] = 'pruned';
  }
  match(id: NodeId): void {
    this.roles[id] = 'match';
  }
  with(id: NodeId, role: Role): Record<NodeId, Role> {
    return { ...this.roles, [id]: role };
  }
  all(): Record<NodeId, Role> {
    return { ...this.roles };
  }
}

function overlapText(n: TreeNode, q: Interval): { condition: string; holds: boolean; explain: string } {
  const a = n.key <= q.high;
  const b = q.low <= n.high!;
  const holds = a && b;
  const explain = holds
    ? `${nodeLabel(n)} starts before the query ends (${n.key} ≤ ${q.high}), and the query starts before ${nodeLabel(n)} ends (${q.low} ≤ ${n.high}). Both are true, so they overlap.`
    : !a
      ? `${nodeLabel(n)} starts at ${n.key}, after the query ends at ${q.high}. They do not overlap.`
      : `${nodeLabel(n)} ends at ${n.high}, before the query starts at ${q.low}. They do not overlap.`;
  return { condition: `${n.key} ≤ ${q.high} and ${q.low} ≤ ${n.high}`, holds, explain };
}

export const intervalTree = {
  empty: () => emptyTree('interval'),

  insert(s: Snapshot, i: Interval, opts: Options = {}): Trace {
    const t = new WorkingTree(s);
    const rec = new Recorder(t, opts.record);
    const label = `Insert ${text(i)}`;
    const d = descend(t, rec, target(i), 'insert');
    if (d.found) return rec.finish('insert', label, `${text(i)} is already in the tree, so nothing changed.`, false);
    const n = t.create({ key: i.low, high: i.high, max: i.high });
    t.link(d.last?.id ?? null, d.side, n.id);
    rec.push({
      title: `Insert ${text(i)}`,
      explain: d.last
        ? `The ${d.side} link of ${nodeLabel(d.last)} is empty, so ${text(i)} goes there. It has no children, so its max is its own high endpoint, ${i.high}. Every node above it now has one more interval in its subtree, so we walk back up and check each max.`
        : `The tree is empty, so ${text(i)} becomes the root. Its max is its own high endpoint, ${i.high}.`,
      current: n.id,
      roles: { [n.id]: 'new' },
      changes: [`Added ${text(i)} with max ${i.high}`],
      tag: 'attach',
    });
    walkUp(t, rec, n.parent, 'insert', text(i));
    return rec.finish('insert', label, `Inserted ${text(i)}.`);
  },

  delete(s: Snapshot, i: Interval, opts: Options = {}): Trace {
    const t = new WorkingTree(s);
    const rec = new Recorder(t, opts.record);
    const d = descend(t, rec, target(i), 'delete');
    if (!d.found) return missingTrace(rec, t, target(i), d.last);
    const cut = spliceOut(
      t,
      rec,
      d.found,
      (y, z) => {
        y.max = z.max;
      },
      ' Next we walk up from here and recompute max.',
    );
    walkUp(t, rec, cut.xParent, 'delete', text(i));
    return rec.finish('delete', `Delete ${text(i)}`, `Deleted ${text(i)}.`);
  },

  search: (s: Snapshot, i: Interval, opts: Options = {}): Trace => searchTrace(s, target(i), opts),

  /** CLRS INTERVAL-SEARCH: follow one path and return any one overlapping interval. */
  findOverlap(s: Snapshot, q: Interval, opts: Options = {}): Trace {
    const t = new WorkingTree(s);
    const rec = new Recorder(t, opts.record);
    const marks = new QueryMarks(t);
    const label = `Find one overlap with ${text(q)}`;
    let id = t.root;
    while (id !== null) {
      const n = t.get(id);
      rec.visit(n);
      const o = overlapText(n, q);
      rec.push({
        title: o.holds ? `${nodeLabel(n)} overlaps` : `Check ${nodeLabel(n)}`,
        explain: o.explain + (o.holds ? ' One match is all we need, so we stop.' : ''),
        current: n.id,
        roles: marks.with(n.id, o.holds ? 'match' : 'current'),
        condition: { text: o.condition, holds: o.holds },
        output: o.holds ? [nodeLabel(n)] : [],
        tag: 'check',
      });
      if (o.holds) return rec.finish('findOverlap', label, `${nodeLabel(n)} overlaps ${text(q)}.`, true, { query: q, output: [nodeLabel(n)] });

      const left = t.maybe(n.left);
      const goLeft = left !== null && left.max! >= q.low;
      marks.prune(goLeft ? n.right : n.left);
      rec.push({
        title: goLeft ? 'Go left' : 'Go right',
        explain: goLeft
          ? `The left subtree has max ${left.max}, which reaches the query's low end ${q.low}. If that interval does not overlap, it must start after the query ends, and then everything on the right starts even later. So the right side is safe to skip.`
          : left === null
            ? 'There is no left subtree, so the only place left to look is the right.'
            : `The left subtree has max ${left.max}, which is below ${q.low}. Every interval there ends before the query starts, so the whole left side is skipped.`,
        current: n.id,
        roles: marks.with(n.id, 'current'),
        condition: { text: left ? `left max ${left.max} ≥ query low ${q.low}` : 'left subtree exists', holds: goLeft },
        output: [],
        tag: goLeft ? 'goLeft' : 'goRight',
      });
      id = goLeft ? n.left : n.right;
    }
    rec.push({
      title: 'No overlap found',
      explain: t.root === null ? 'The tree is empty.' : `We reached an empty link. The max values proved that every skipped part was safe to skip, so nothing in the tree overlaps ${text(q)}.`,
      roles: marks.all(),
      condition: { text: 'node = NIL', holds: true },
      output: [],
      tag: 'nil',
    });
    return rec.finish('findOverlap', label, `No stored interval overlaps ${text(q)}.`, false, { query: q });
  },

  /** Report every overlapping interval, in order of low endpoint. */
  findAll(s: Snapshot, q: Interval, opts: Options = {}): Trace {
    const t = new WorkingTree(s);
    const rec = new Recorder(t, opts.record);
    const marks = new QueryMarks(t);
    const found: string[] = [];
    const label = `Find all overlaps with ${text(q)}`;

    const walk = (id: NodeId): void => {
      const n = t.get(id);
      const nl = nodeLabel(n);
      rec.visit(n);
      const left = t.maybe(n.left);
      if (left) {
        const go = left.max! >= q.low;
        if (!go) marks.prune(left.id);
        rec.push({
          title: go ? `At ${nl}: explore left` : `At ${nl}: prune left`,
          explain: go
            ? `The left subtree has max ${left.max}, at or beyond the query's low end ${q.low}. Something in there might reach the query, so we look.`
            : `The left subtree has max ${left.max}. Every interval there ends before ${q.low}, so none can overlap. Skip all of it.`,
          current: id,
          roles: marks.with(id, 'current'),
          condition: { text: `left max ${left.max} ≥ query low ${q.low}`, holds: go },
          output: [...found],
          tag: 'left',
        });
        if (go) walk(left.id);
      }

      const o = overlapText(n, q);
      if (o.holds) {
        found.push(nl);
        marks.match(id);
      }
      rec.push({
        title: o.holds ? `${nl} overlaps` : `${nl} does not overlap`,
        explain: o.explain,
        current: id,
        roles: marks.with(id, o.holds ? 'match' : 'current'),
        condition: { text: o.condition, holds: o.holds },
        changes: o.holds ? [`Reported ${nl}`] : [],
        output: [...found],
        tag: 'check',
      });

      const right = t.maybe(n.right);
      if (right) {
        const startsInTime = n.key <= q.high;
        const reaches = right.max! >= q.low;
        const go = startsInTime && reaches;
        if (!go) marks.prune(right.id);
        rec.push({
          title: go ? `At ${nl}: explore right` : `At ${nl}: prune right`,
          explain: go
            ? `Intervals on the right start at ${n.key} or later, which can still be inside the query, and their max ${right.max} reaches ${q.low}. So we look.`
            : !startsInTime
              ? `Every interval on the right starts at ${n.key} or later, and the query already ended at ${q.high}. Skip all of it.`
              : `The right subtree has max ${right.max}. Every interval there ends before ${q.low}, so none can overlap. Skip all of it.`,
          current: id,
          roles: marks.with(id, o.holds ? 'match' : 'current'),
          condition: { text: `${n.key} ≤ ${q.high} and right max ${right.max} ≥ ${q.low}`, holds: go },
          output: [...found],
          tag: 'right',
        });
        if (go) walk(right.id);
      }
    };

    if (t.root === null) {
      rec.push({ title: 'The tree is empty', explain: 'There are no intervals to check.', tag: 'nil', output: [] });
    } else {
      walk(t.root);
      rec.push({
        title: found.length ? `${found.length} overlapping ${found.length === 1 ? 'interval' : 'intervals'}` : 'No overlaps',
        explain: found.length ? `These stored intervals overlap ${text(q)}: ${found.join(', ')}. Faded nodes were never examined.` : `Nothing in the tree overlaps ${text(q)}.`,
        roles: marks.all(),
        output: [...found],
        tag: 'nil',
      });
    }
    return rec.finish('findAll', label, found.length ? `Overlapping intervals: ${found.join(', ')}` : `No stored interval overlaps ${text(q)}.`, found.length > 0, {
      query: q,
      output: found,
    });
  },

  /** Visit children before parents and show where every max value comes from. */
  showMax(s: Snapshot, opts: Options = {}): Trace {
    const t = new WorkingTree(s);
    const rec = new Recorder(t, opts.record);
    const done: Record<NodeId, Role> = {};
    const output: string[] = [];
    const walk = (id: NodeId | null): void => {
      if (id === null) return;
      const n = t.get(id);
      walk(n.left);
      walk(n.right);
      rec.visit(n);
      output.push(`${nodeLabel(n)} max ${n.max}`);
      rec.push({
        title: `max at ${nodeLabel(n)} is ${n.max}`,
        explain: `${maxFormula(t, n)}.`,
        current: id,
        roles: { ...done, [id]: 'current' },
        output: [...output],
        tag: 'max',
      });
      done[id] = 'match';
    };
    if (t.root === null) {
      rec.push({ title: 'The tree is empty', explain: 'There are no max values to show.', tag: 'nil' });
      return rec.finish('showMax', 'Show max values', 'The tree is empty.', false);
    }
    walk(t.root);
    return rec.finish('showMax', 'Show max values', `The largest endpoint in the whole tree is ${t.get(t.root).max}.`, true, { output });
  },
};
