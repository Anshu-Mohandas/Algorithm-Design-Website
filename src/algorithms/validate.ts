/**
 * Independent checks. These recompute everything from the raw links and never
 * trust the stored heights, colours or max values.
 */
import type { Check, NodeId, Snapshot } from '@/types';
import { compare, inorderIds, nodeLabel, treeHeight } from './core';

const name = (s: Snapshot, id: NodeId) => nodeLabel(s.nodes[id]);
const list = (s: Snapshot, ids: readonly NodeId[]) => ids.map((i) => name(s, i)).join(', ');
const check = (label: string, bad: NodeId[], good: string, why: (ids: NodeId[]) => string): Check => ({
  name: label,
  ok: bad.length === 0,
  detail: bad.length === 0 ? good : why(bad),
  nodes: bad,
});

/** Parent/child links agree, every node is reachable, and nothing is shared. */
export function checkLinks(s: Snapshot): Check {
  const bad: NodeId[] = [];
  const seen = new Set<NodeId>();
  const stack: Array<[NodeId, NodeId | null]> = s.root === null ? [] : [[s.root, null]];
  while (stack.length) {
    const [id, parent] = stack.pop()!;
    const n = s.nodes[id];
    if (!n || seen.has(id)) {
      bad.push(id);
      continue;
    }
    seen.add(id);
    if (n.parent !== parent) bad.push(id);
    if (n.left !== null) stack.push([n.left, id]);
    if (n.right !== null) stack.push([n.right, id]);
  }
  for (const n of Object.values(s.nodes)) if (!seen.has(n.id)) bad.push(n.id);
  return check('Links are consistent', bad, 'Every node is reachable and agrees with its parent.', (b) => `Broken links at ${b.length} node(s).`);
}

export function checkOrder(s: Snapshot): Check {
  const ids = inorderIds(s);
  const bad = ids.filter((id, i) => i > 0 && compare(s.nodes[ids[i - 1]], s.nodes[id]) >= 0);
  return check('BST ordering', bad, 'Reading the tree left to right gives a sorted sequence.', (b) => `Out of order at ${list(s, b)}.`);
}

export function validateAvl(s: Snapshot): Check[] {
  const all = Object.values(s.nodes);
  const bf = (id: NodeId) => treeHeight(s, s.nodes[id].left) - treeHeight(s, s.nodes[id].right);
  const wrongHeight = all.filter((n) => n.height !== treeHeight(s, n.id)).map((n) => n.id);
  const wrongBf = all.filter((n) => n.bf !== bf(n.id)).map((n) => n.id);
  const tilted = all.filter((n) => Math.abs(bf(n.id)) > 1).map((n) => n.id);
  return [
    checkLinks(s),
    checkOrder(s),
    check('Stored heights are correct', wrongHeight, 'Every stored height matches the real height.', (b) => `Not updated yet at ${list(s, b)}.`),
    check('Stored balance factors are correct', wrongBf, 'Every stored balance factor matches the real one.', (b) => `Not updated yet at ${list(s, b)}.`),
    check('Balance factors are -1, 0 or +1', tilted, 'No node leans too far to either side.', (b) => `Unbalanced: ${b.map((i) => `${name(s, i)} (${bf(i)})`).join(', ')}.`),
  ];
}

export function validateInterval(s: Snapshot): Check[] {
  const all = Object.values(s.nodes);
  const realMax = (id: NodeId): number => {
    const n = s.nodes[id];
    return Math.max(n.high ?? -Infinity, n.left === null ? -Infinity : realMax(n.left), n.right === null ? -Infinity : realMax(n.right));
  };
  const badInterval = all.filter((n) => n.high === undefined || n.key > n.high).map((n) => n.id);
  const badMax = all.filter((n) => n.max !== realMax(n.id)).map((n) => n.id);
  return [
    checkLinks(s),
    checkOrder(s),
    check('Intervals are valid', badInterval, 'Every interval has low ≤ high.', (b) => `Invalid: ${list(s, b)}.`),
    check('max values are correct', badMax, 'Every max is the largest endpoint in its subtree.', (b) => `Not updated yet at ${list(s, b)}.`),
  ];
}

/** Longest common description of two root-to-NIL paths with different counts. */
function blackHeightProblem(s: Snapshot): { nodes: NodeId[]; detail: string } | null {
  let problem: { nodes: NodeId[]; detail: string } | null = null;
  const bh = (id: NodeId | null): number => {
    if (id === null) return 1;
    const n = s.nodes[id];
    const l = bh(n.left);
    const r = bh(n.right);
    if (l !== r && problem === null) {
      const short = l < r ? n.left : n.right;
      problem = {
        nodes: short === null ? [id] : [id, short],
        detail: `Below ${nodeLabel(n)}, paths to the left pass ${l} black node(s) and paths to the right pass ${r}, counting NIL.`,
      };
    }
    return Math.max(l, r) + (n.color === 'black' ? 1 : 0);
  };
  bh(s.root);
  return problem;
}

/** The five Red-Black properties, in textbook order. */
export function validateRedBlack(s: Snapshot): Check[] {
  const all = Object.values(s.nodes);
  const uncoloured = all.filter((n) => n.color !== 'red' && n.color !== 'black').map((n) => n.id);
  const redRoot = s.root !== null && s.nodes[s.root].color !== 'black' ? [s.root] : [];
  const redRed = all
    .filter((n) => n.color === 'red' && n.parent !== null && s.nodes[n.parent].color === 'red')
    .flatMap((n) => [n.parent!, n.id]);
  const uneven = blackHeightProblem(s);
  return [
    check('1. Every node is red or black', uncoloured, 'Every node has exactly one of the two colours.', (b) => `No colour at ${list(s, b)}.`),
    check('2. The root is black', redRoot, s.root === null ? 'An empty tree is just a black NIL.' : `The root ${name(s, s.root)} is black.`, (b) => `The root ${list(s, b)} is red.`),
    { name: '3. Every NIL leaf is black', ok: true, detail: 'Empty links are treated as black NIL leaves, so this always holds.', nodes: [] },
    check('4. A red node has no red child', [...new Set(redRed)], 'No two red nodes are directly connected.', (b) => `Red touching red at ${list(s, b)}.`),
    {
      name: '5. Equal black count on every path',
      ok: uneven === null,
      detail: uneven?.detail ?? 'Every path from a node down to NIL passes the same number of black nodes.',
      nodes: uneven?.nodes ?? [],
    },
  ];
}

export function validate(s: Snapshot): Check[] {
  if (s.kind === 'avl') return validateAvl(s);
  if (s.kind === 'rb') return validateRedBlack(s);
  return validateInterval(s);
}

/** Every structural and kind-specific check. Used by tests. */
export const isValid = (s: Snapshot): boolean => [checkLinks(s), checkOrder(s), ...validate(s)].every((c) => c.ok);
