/**
 * Red-Black tree following CLRS: insertion with three fix-up cases and deletion
 * with four fix-up cases, each with its mirror image.
 */
import type { DoubleBlack, NodeId, RbColor, Role, Side, Snapshot, Trace, TreeNode } from '@/types';
import { descend, emptyTree, missingTrace, nodeLabel, other, Recorder, searchTrace, spliceOut, WorkingTree, type Options } from './core';

const colorOf = (t: WorkingTree, id: NodeId | null): RbColor => t.maybe(id)?.color ?? 'black';
const isRed = (t: WorkingTree, id: NodeId | null): boolean => colorOf(t, id) === 'red';

/** Set a colour and describe the change, or return nothing if it is already right. */
function paint(n: TreeNode, color: RbColor): string[] {
  if (n.color === color) return [];
  const line = `${nodeLabel(n)}: ${n.color} to ${color}`;
  n.color = color;
  return [line];
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function insertFixup(t: WorkingTree, rec: Recorder, start: TreeNode): void {
  let z = start;
  for (;;) {
    const p = t.maybe(z.parent);
    if (p === null || p.color === 'black') {
      if (p !== null) {
        rec.push({
          title: 'No red-red conflict',
          explain: `${z.key} is red and its parent ${p.key} is black. A red node did not change any black count, so all the properties hold here.`,
          current: z.id,
          roles: { [z.id]: 'current', [p.id]: 'parent' },
          condition: { text: `parent ${p.key} is red`, holds: false },
          tag: 'loop',
        });
      }
      break;
    }
    // p is red, so p is not the root and the grandparent exists.
    const g = t.get(p.parent!);
    const side = t.sideOf(p);
    const u = t.maybe(g[other(side)]);
    const uncleText = u ? `${u.key}` : 'NIL';
    const family: Record<NodeId, Role> = { [g.id]: 'grandparent', [p.id]: 'parent', [z.id]: 'current' };
    if (u) family[u.id] = 'uncle';
    const uncleRed = u !== null && u.color === 'red';

    rec.push({
      title: 'Red-red conflict',
      explain: `${z.key} and its parent ${p.key} are both red, which breaks property 4. What we do next depends on the uncle, the other child of grandparent ${g.key}. Here the uncle is ${uncleText}, which is ${uncleRed ? 'red' : 'black'}.`,
      current: z.id,
      roles: family,
      condition: { text: `uncle ${uncleText} is red`, holds: uncleRed },
      tag: 'loop',
    });

    if (uncleRed) {
      const changes = [...paint(p, 'black'), ...paint(u, 'black'), ...paint(g, 'red')];
      rec.push({
        title: 'Case 1: recolour',
        explain: `The uncle is red. Make parent ${p.key} and uncle ${u.key} black, and grandparent ${g.key} red. Every path below ${g.key} keeps the same black count. ${g.key} is now red, so it could clash with its own parent. We continue from ${g.key}.`,
        current: g.id,
        roles: family,
        changes,
        tag: 'case1',
      });
      z = g;
      continue;
    }

    if (t.sideOf(z) !== side) {
      const [zk, pk] = [z.key, p.key];
      rec.rotate(p, side, `${cap(side)} rotation at ${pk}`, {
        title: `Case 2: rotate ${side} at ${pk}`,
        explain: `The uncle is black and the path ${g.key}, ${pk}, ${zk} bends. Rotating ${pk} to the ${side} straightens it. The two red nodes are still touching, so case 3 always follows.`,
        current: p.id,
        roles: { [g.id]: 'grandparent', [z.id]: 'parent', [p.id]: 'current' },
        condition: { text: `${zk} is a ${other(side)} child of ${pk}`, holds: true },
        changes: [`${zk} moved above ${pk}`],
        tag: 'case2',
      });
      z = p;
    }

    const top = t.get(z.parent!);
    const changes = [...paint(top, 'black'), ...paint(g, 'red')];
    rec.push({
      title: 'Case 3: recolour',
      explain: `The uncle is black and the path ${g.key}, ${top.key}, ${z.key} is straight. Colour parent ${top.key} black and grandparent ${g.key} red. The black counts are uneven for a moment, and the rotation fixes that.`,
      current: z.id,
      roles: { [g.id]: 'grandparent', [top.id]: 'parent', [z.id]: 'current' },
      changes,
      tag: 'case3',
    });
    rec.rotate(g, other(side), `${cap(other(side))} rotation at ${g.key}`, {
      title: `Case 3: rotate ${other(side)} at ${g.key}`,
      explain: `${top.key} moves up to the top of this subtree. It is black with two red children, so there is no red-red conflict and the black count is the same as before the insertion. The fix-up is finished.`,
      current: top.id,
      roles: { [top.id]: 'found', [z.id]: 'updated', [g.id]: 'updated' },
      changes: [`${top.key} moved above ${g.key}`],
      tag: 'case3',
    });
    break;
  }

  const root = t.get(t.root!);
  if (root.color === 'red') {
    rec.push({
      title: 'The root must be black',
      explain: `${root.key} is the root and it is red, which breaks property 2. Painting the root black adds one black node to every path, so the counts stay equal.`,
      current: root.id,
      roles: { [root.id]: 'updated' },
      condition: { text: `root ${root.key} is red`, holds: true },
      changes: paint(root, 'black'),
      tag: 'root',
    });
  }
}

function deleteFixup(t: WorkingTree, rec: Recorder, x0: NodeId | null, parent0: NodeId | null, side0: Side): void {
  let x = x0;
  let parent = parent0;
  let side = side0;
  const nameOf = (id: NodeId | null) => (id === null ? 'NIL' : nodeLabel(t.get(id)));
  const mark = (): DoubleBlack => ({ id: x, parent, side });

  if (parent !== null && !isRed(t, x)) {
    rec.push({
      title: `Double black at ${nameOf(x)}`,
      explain: `A black node left this path, so every path through here has one black node too few. We record that by giving ${nameOf(x)} an extra black, called double black. It is not a real colour. It is a debt that we have to repay.`,
      current: x ?? parent,
      roles: x !== null ? { [x]: 'doubleBlack', [parent]: 'parent' } : { [parent]: 'parent' },
      doubleBlack: mark(),
      condition: { text: 'removed colour was black', holds: true },
      tag: 'fixup',
    });
  }

  while (parent !== null && !isRed(t, x)) {
    const p: TreeNode = t.get(parent);
    const far = other(side);
    // x is short one black node, so its sibling's subtree cannot be empty.
    let w = t.get(p[far]!);
    const roles = (extra: Record<NodeId, Role> = {}): Record<NodeId, Role> => ({
      [p.id]: 'parent',
      [w.id]: 'sibling',
      ...(x !== null ? { [x]: 'doubleBlack' as const } : {}),
      ...extra,
    });

    if (w.color === 'red') {
      rec.push({
        title: 'Sibling is red: case 1',
        explain: `The sibling ${w.key} is red, so it cannot lend us a black node yet. We swap colours between ${w.key} and parent ${p.key}, then rotate, so that the new sibling is black.`,
        current: w.id,
        roles: roles(),
        doubleBlack: mark(),
        condition: { text: `sibling ${w.key} is red`, holds: true },
        tag: 'case1',
      });
      const changes = [...paint(w, 'black'), ...paint(p, 'red')];
      const old = w;
      w = t.get(old[side]!);
      rec.rotate(p, side, `${cap(side)} rotation at ${p.key}`, {
        title: `Case 1: recolour, then rotate ${side} at ${p.key}`,
        explain: `${old.key} moves up and the new sibling is ${w.key}, which is black. The double black is still there, but one of cases 2, 3 or 4 can now handle it.`,
        current: p.id,
        roles: roles(),
        doubleBlack: mark(),
        changes: [...changes, `${old.key} moved above ${p.key}`],
        tag: 'case1',
      });
    }

    const near = t.maybe(w[side]);
    const farKid = t.maybe(w[far]);
    const nearRed = near?.color === 'red';
    const farRed = farKid?.color === 'red';
    const kids: Record<NodeId, Role> = {};
    if (nearRed) kids[near!.id] = 'nephew';
    if (farRed) kids[farKid!.id] = 'nephew';

    if (!nearRed && !farRed) {
      const wasRed = p.color === 'red';
      const changes = paint(w, 'red');
      x = p.id;
      parent = p.parent;
      side = t.sideOf(p);
      const isRoot = parent === null;
      rec.push({
        title: 'Case 2: recolour the sibling',
        explain:
          `Sibling ${w.key} is black and both of its children are black. Take one black off both sides: ${w.key} becomes red, and the extra black moves up to parent ${p.key}. ` +
          (wasRed
            ? `${p.key} is red, so it can absorb the extra black by turning black.`
            : isRoot
              ? `${p.key} is the root, so the extra black can simply be dropped.`
              : `${p.key} was already black, so it is now double black and we repeat one level higher.`),
        current: p.id,
        roles: { [p.id]: wasRed ? 'updated' : 'doubleBlack', [w.id]: 'sibling' },
        doubleBlack: wasRed ? undefined : mark(),
        condition: { text: `both children of ${w.key} are black`, holds: true },
        changes: [...changes, `Extra black moved up to ${p.key}`],
        tag: 'case2',
      });
      continue;
    }

    if (!farRed) {
      rec.push({
        title: 'Near nephew is red: case 3',
        explain: `Sibling ${w.key} is black. Its child nearest to the double black, ${near!.key}, is red and the far one is black. Case 4 needs a red far child, so we rearrange first.`,
        current: w.id,
        roles: roles(kids),
        doubleBlack: mark(),
        condition: { text: `far child of ${w.key} is red`, holds: false },
        tag: 'case3',
      });
      const changes = [...paint(near!, 'black'), ...paint(w, 'red')];
      const old = w;
      w = near!;
      rec.rotate(old, far, `${cap(far)} rotation at ${old.key}`, {
        title: `Case 3: recolour, then rotate ${far} at ${old.key}`,
        explain: `${w.key} is the new sibling. It is black, and its far child ${old.key} is red. That is exactly what case 4 needs.`,
        current: w.id,
        roles: roles({ [old.id]: 'nephew' }),
        doubleBlack: mark(),
        changes: [...changes, `${w.key} moved above ${old.key}`],
        tag: 'case3',
      });
    }

    const nephew = t.get(w[far]!);
    rec.push({
      title: 'Far nephew is red: case 4',
      explain: `Sibling ${w.key} is black and its far child ${nephew.key} is red. One rotation can now repay the missing black: ${w.key} takes the colour of ${p.key}, while ${p.key} and ${nephew.key} become black.`,
      current: w.id,
      roles: roles({ [nephew.id]: 'nephew' }),
      doubleBlack: mark(),
      condition: { text: `far child ${nephew.key} is red`, holds: true },
      tag: 'case4',
    });
    const changes = [...paint(w, p.color!), ...paint(p, 'black'), ...paint(nephew, 'black')];
    rec.rotate(p, side, `${cap(side)} rotation at ${p.key}`, {
      title: `Case 4: recolour, then rotate ${side} at ${p.key}`,
      explain: `${w.key} moves up and ${p.key} moves down as a black node on the side that was short. That side gains the missing black, so the double black is gone and the fix-up is finished.`,
      current: w.id,
      roles: { [w.id]: 'found', [p.id]: 'updated', [nephew.id]: 'updated' },
      changes: [...changes, `${w.key} moved above ${p.key}`, 'Double black removed'],
      tag: 'case4',
    });
    return;
  }

  const last = t.maybe(x);
  if (last === null) return; // The tree became empty.
  const changes = paint(last, 'black');
  if (changes.length > 0) {
    rec.push({
      title: `Paint ${last.key} black`,
      explain: `${last.key} is red and has an extra black to absorb. Painting it black restores the missing black node, and there is no double black left.`,
      current: last.id,
      roles: { [last.id]: 'updated' },
      changes,
      tag: 'done',
    });
  } else if (parent === null) {
    rec.push({
      title: 'Double black reached the root',
      explain: `${last.key} is the root. Dropping its extra black shortens every path by one, so all the paths stay equal. The whole tree has lost one level of black height.`,
      current: last.id,
      roles: { [last.id]: 'updated' },
      condition: { text: 'x is the root', holds: true },
      changes: ['Extra black removed at the root'],
      tag: 'done',
    });
  }
}

export const redBlackTree = {
  empty: () => emptyTree('rb'),

  insert(s: Snapshot, key: number, opts: Options = {}): Trace {
    const t = new WorkingTree(s);
    const rec = new Recorder(t, opts.record);
    const label = `Insert ${key}`;
    const d = descend(t, rec, { key }, 'insert');
    if (d.found) return rec.finish('insert', label, `${key} is already in the tree, so nothing changed.`, false);

    const z = t.create({ key, color: 'red' });
    t.link(d.last?.id ?? null, d.side, z.id);
    rec.push({
      title: `Insert ${key} as a red node`,
      explain:
        (d.last ? `The ${d.side} link of ${d.last.key} is empty, so ${key} goes there. ` : `The tree is empty, so ${key} becomes the root. `) +
        'New nodes start red. A red node does not change the black count of any path, so property 5 stays true. Only property 2 or 4 can break.',
      current: z.id,
      roles: { [z.id]: 'new' },
      changes: [`Added ${key} (red)`],
      tag: 'attach',
    });
    insertFixup(t, rec, z);
    return rec.finish('insert', label, `Inserted ${key}. All Red-Black properties hold.`);
  },

  delete(s: Snapshot, key: number, opts: Options = {}): Trace {
    const t = new WorkingTree(s);
    const rec = new Recorder(t, opts.record);
    const d = descend(t, rec, { key }, 'delete');
    if (!d.found) return missingTrace(rec, t, { key }, d.last);
    const z = d.found;
    const two = z.left !== null && z.right !== null;
    // The colour that disappears from the tree is the successor's when z has
    // two children, because the successor takes over z's colour.
    const lostColor = two ? t.min(z.right!).color! : z.color!;
    const cut = spliceOut(
      t,
      rec,
      z,
      (y, old) => {
        y.color = old.color;
      },
      two
        ? ` It also takes the colour ${z.color}, so the colour that really left the tree is its own old colour, ${lostColor}.`
        : ` The removed node was ${lostColor}.`,
    );
    if (lostColor === 'red') {
      rec.push({
        title: 'A red node was lost: no fix-up',
        explain: 'Removing a red node does not change any black count and cannot create a red-red pair, so all the properties still hold.',
        current: cut.successor?.id ?? cut.xParent,
        condition: { text: 'removed colour was black', holds: false },
        tag: 'fixup',
      });
    } else {
      deleteFixup(t, rec, cut.x, cut.xParent, cut.xSide);
    }
    const empty = t.root === null;
    return rec.finish('delete', `Delete ${key}`, `Deleted ${key}. ${empty ? 'The tree is now empty.' : 'All Red-Black properties hold.'}`);
  },

  search: (s: Snapshot, key: number, opts: Options = {}): Trace => searchTrace(s, { key }, opts),
};
