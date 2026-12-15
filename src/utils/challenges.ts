/**
 * Builds practice questions by running the real algorithms on random trees, so
 * every answer is computed rather than typed in.
 */
import type { Interval, NodeId, Role, Snapshot, TreeKind } from '@/types';
import { buildTree, inorderIds, nodeLabel, overlaps, runOperation, WorkingTree, type Value } from '@/algorithms';
import { encodeValues, randomValues } from './input';

export type ChallengeType = 'rotation' | 'recolour' | 'overlap' | 'result';

export const CHALLENGE_INFO: Record<ChallengeType, { name: string; hint: string }> = {
  rotation: { name: 'Predict the rotation', hint: 'AVL insertion' },
  recolour: { name: 'Predict the recolouring', hint: 'Red-Black insertion' },
  overlap: { name: 'Find the overlaps', hint: 'Interval query' },
  result: { name: 'Pick the final tree', hint: 'AVL and Red-Black' },
};

export interface Option {
  id: string;
  label: string;
  tree?: Snapshot;
  correct: boolean;
}

export interface Challenge {
  type: ChallengeType;
  kind: TreeKind;
  prompt: string;
  tree: Snapshot;
  query?: Interval;
  /** Several options may be correct and all of them are needed. */
  multi: boolean;
  options: Option[];
  explain: string;
  /** Highlights for the tree once the answer is shown. */
  roles: Record<NodeId, Role>;
  /** Final tree, shown with the answer where it helps. */
  final?: Snapshot;
  /** Opens the same operation in the visualiser. */
  link: string;
}

type Rand = () => number;
const pick = <T>(xs: readonly T[], r: Rand): T => xs[Math.floor(r() * xs.length)];

function shuffle<T>(xs: readonly T[], r: Rand): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const PATH: Record<TreeKind, string> = { interval: '/interval', avl: '/avl', rb: '/red-black' };
const linkTo = (kind: TreeKind, build: readonly Value[], op: string, value: Value) => `${PATH[kind]}?build=${encodeValues(build)}&op=${op}&value=${encodeValues([value])}`;

/** Draw random cases until one is suitable. The fallback never runs in practice. */
function until<T>(make: () => T | null): T {
  for (let i = 0; i < 5000; i++) {
    const v = make();
    if (v !== null) return v;
  }
  throw new Error('Could not generate a question');
}

function newKey(tree: Snapshot, r: Rand): number {
  const used = new Set(Object.values(tree.nodes).map((n) => n.key));
  for (;;) {
    const k = 1 + Math.floor(r() * 99);
    if (!used.has(k)) return k;
  }
}

/** Equal exactly when two trees have the same keys, shape and colours. */
export const signature = (s: Snapshot, id: NodeId | null = s.root): string => {
  if (id === null) return '.';
  const n = s.nodes[id];
  return `(${n.key}${n.color?.[0] ?? ''}${signature(s, n.left)}${signature(s, n.right)})`;
};

function rotationQuestion(r: Rand): Challenge {
  const want = pick(['LL', 'RR', 'LR', 'RL', 'none'] as const, r);
  return until(() => {
    const build = randomValues('avl', 5 + Math.floor(r() * 5), r);
    const tree = buildTree('avl', build);
    const key = newKey(tree, r);
    const t = runOperation(tree, 'insert', key);
    const got = t.rotations[0] ?? 'none';
    if (got !== want) return null;
    const fix = t.steps.find((s) => s.tag === got);
    const names = { LL: 'LL: one right rotation', RR: 'RR: one left rotation', LR: 'LR: left, then right', RL: 'RL: right, then left', none: 'No rotation' };
    return {
      type: 'rotation' as const,
      kind: 'avl' as const,
      prompt: `Insert ${key} into this AVL tree. Which rotation happens?`,
      tree,
      multi: false,
      options: (['LL', 'RR', 'LR', 'RL', 'none'] as const).map((id) => ({ id, label: names[id], correct: id === want })),
      explain: fix?.explain ?? `After inserting ${key}, every balance factor is still -1, 0 or +1, so nothing has to rotate.`,
      roles: fix?.roles ?? {},
      final: t.final,
      link: linkTo('avl', build, 'insert', key),
    };
  });
}

function recolourQuestion(r: Rand): Challenge {
  return until(() => {
    const build = randomValues('rb', 5 + Math.floor(r() * 4), r);
    const tree = buildTree('rb', build);
    const key = newKey(tree, r);
    const t = runOperation(tree, 'insert', key);
    const changed = inorderIds(tree).filter((id) => tree.nodes[id].color !== t.final.nodes[id].color);
    if (changed.length === 0) return null;
    const story = t.steps.filter((s) => s.changes.some((c) => c.includes(' to '))).map((s) => `${s.title}. ${s.changes.filter((c) => c.includes(' to ')).join(', ')}.`);
    return {
      type: 'recolour' as const,
      kind: 'rb' as const,
      prompt: `Insert ${key} into this Red-Black tree. Which of the existing nodes end up with a different colour? Select all of them.`,
      tree,
      multi: true,
      options: inorderIds(tree).map((id) => ({ id: String(id), label: String(tree.nodes[id].key), correct: changed.includes(id) })),
      explain: story.join(' '),
      roles: Object.fromEntries(changed.map((id) => [id, 'match' as const])),
      final: t.final,
      link: linkTo('rb', build, 'insert', key),
    };
  });
}

function overlapQuestion(r: Rand): Challenge {
  return until(() => {
    const build = randomValues('interval', 5 + Math.floor(r() * 3), r);
    const tree = buildTree('interval', build);
    const low = 5 + Math.floor(r() * 90);
    const q: Interval = { low, high: low + 2 + Math.floor(r() * 12) };
    const ids = inorderIds(tree);
    const hit = (id: NodeId) => overlaps({ low: tree.nodes[id].key, high: tree.nodes[id].high! }, q);
    const hits = ids.filter(hit);
    if (hits.length === 0 || hits.length === ids.length) return null;
    return {
      type: 'overlap' as const,
      kind: 'interval' as const,
      prompt: `The query is [${q.low}, ${q.high}]. Which stored intervals overlap it? Select all of them.`,
      tree,
      query: q,
      multi: true,
      options: ids.map((id) => ({ id: String(id), label: nodeLabel(tree.nodes[id]), correct: hit(id) })),
      explain: `An interval overlaps when its low is at most ${q.high} and its high is at least ${q.low}. That is true for ${hits.map((id) => nodeLabel(tree.nodes[id])).join(', ')}.`,
      roles: Object.fromEntries(hits.map((id) => [id, 'match' as const])),
      link: linkTo('interval', build, 'findAll', q),
    };
  });
}

/** Wrong but believable trees: the unfixed tree, stray rotations, wrong colours. */
function lookalikes(correct: Snapshot, unfixed: Snapshot, r: Rand): Snapshot[] {
  const out: Snapshot[] = [unfixed];
  const variants: Snapshot[] = [];
  for (const n of Object.values(correct.nodes)) {
    for (const dir of ['left', 'right'] as const) {
      if (n[dir === 'left' ? 'right' : 'left'] === null) continue;
      const t = new WorkingTree(correct);
      t.rotate(t.get(n.id), dir);
      variants.push(t.snapshot());
    }
    if (correct.kind === 'rb' && n.parent !== null) {
      const t = new WorkingTree(correct);
      const m = t.get(n.id);
      m.color = m.color === 'red' ? 'black' : 'red';
      variants.push(t.snapshot());
    }
  }
  out.push(...shuffle(variants, r));
  const seen = new Set([signature(correct)]);
  return out.filter((s) => {
    const k = signature(s);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function resultQuestion(r: Rand): Challenge {
  return until(() => {
    const kind = pick(['avl', 'rb'] as const, r);
    const build = randomValues(kind, 5 + Math.floor(r() * 2), r);
    const tree = buildTree(kind, build);
    const key = newKey(tree, r);
    const t = runOperation(tree, 'insert', key);
    const fixes = t.steps.filter((s) => s.rotation);
    if (fixes.length === 0) return null;
    const unfixed = t.steps.find((s) => s.tag === 'attach')!.tree;
    const wrong = lookalikes(t.final, unfixed, r).slice(0, 3);
    if (wrong.length < 3) return null;
    const options = shuffle([{ tree: t.final, correct: true }, ...wrong.map((w) => ({ tree: w, correct: false }))], r).map((o, i) => ({ id: String(i), label: `Tree ${i + 1}`, ...o }));
    return {
      type: 'result' as const,
      kind,
      prompt: `Insert ${key} into this ${kind === 'avl' ? 'AVL' : 'Red-Black'} tree. Which tree do you get?`,
      tree,
      multi: false,
      options,
      explain: fixes.map((s) => `${s.title}. ${s.explain}`).join(' '),
      roles: {},
      link: linkTo(kind, build, 'insert', key),
    };
  });
}

const MAKERS: Record<ChallengeType, (r: Rand) => Challenge> = {
  rotation: rotationQuestion,
  recolour: recolourQuestion,
  overlap: overlapQuestion,
  result: resultQuestion,
};

export const makeChallenge = (type: ChallengeType, rand: Rand = Math.random): Challenge => MAKERS[type](rand);

/** Right only when the chosen set is exactly the correct set. */
export const isCorrect = (c: Challenge, chosen: ReadonlySet<string>): boolean => c.options.every((o) => o.correct === chosen.has(o.id));
