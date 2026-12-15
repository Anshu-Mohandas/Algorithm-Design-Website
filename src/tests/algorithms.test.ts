import { describe, expect, it } from 'vitest';
import type { Interval, Snapshot, Trace, TreeKind } from '@/types';
import {
  buildTree,
  inorderIds,
  insertMany,
  isValid,
  overlaps,
  runOperation,
  size,
  traverse,
  treeHeight,
  validateAvl,
  validateRedBlack,
  type Value,
} from '@/algorithms';

/** Small seeded generator so a failing case can be repeated. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
const keys = (s: Snapshot) => inorderIds(s).map((id) => s.nodes[id].key);
const intervals = (s: Snapshot): Interval[] => inorderIds(s).map((id) => ({ low: s.nodes[id].key, high: s.nodes[id].high! }));
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const iv = (low: number, high: number): Interval => ({ low, high });
const SAMPLE = [iv(15, 20), iv(10, 30), iv(17, 19), iv(5, 20), iv(12, 15), iv(30, 40)];
const tags = (t: Trace) => t.steps.map((s) => s.tag);

describe.each<TreeKind>(['avl', 'rb'])('%s tree: shared behaviour', (kind) => {
  it('handles an empty tree', () => {
    const s = buildTree(kind, []);
    expect(isValid(s)).toBe(true);
    expect(runOperation(s, 'delete', 5).ok).toBe(false);
    expect(runOperation(s, 'search', 5).ok).toBe(false);
    expect(runOperation(s, 'inorder').output).toEqual([]);
  });

  it('handles a single node, and deleting it', () => {
    const s = buildTree(kind, [5]);
    expect(isValid(s)).toBe(true);
    const t = runOperation(s, 'delete', 5);
    expect(t.final.root).toBeNull();
    expect(size(t.final)).toBe(0);
  });

  it('rejects duplicates without changing the tree', () => {
    const s = buildTree(kind, [5, 3, 8]);
    const t = runOperation(s, 'insert', 3);
    expect(t.ok).toBe(false);
    expect(t.final).toEqual(s);
  });

  it('leaves the tree alone when deleting a missing key', () => {
    const s = buildTree(kind, [5, 3, 8]);
    const t = runOperation(s, 'delete', 99);
    expect(t.ok).toBe(false);
    expect(t.final).toEqual(s);
  });

  it('never modifies its input', () => {
    const s = buildTree(kind, range(20));
    const copy = structuredClone(s);
    runOperation(s, 'insert', 100);
    runOperation(s, 'delete', 8);
    expect(s).toEqual(copy);
  });

  it.each([
    ['increasing', range(64)],
    ['decreasing', range(64).reverse()],
  ])('stays valid for an %s sequence', (_, seq) => {
    let s = buildTree(kind, []);
    for (const k of seq) {
      s = runOperation(s, 'insert', k).final;
      expect(isValid(s)).toBe(true);
    }
    expect(keys(s)).toEqual(range(64));
    expect(treeHeight(s)).toBeLessThanOrEqual(kind === 'avl' ? 8 : 12);
  });

  it('can delete the root again and again', () => {
    let s = buildTree(kind, range(31));
    while (s.root !== null) {
      s = runOperation(s, 'delete', s.nodes[s.root].key).final;
      expect(isValid(s)).toBe(true);
    }
  });

  it('matches a Set over 6000 random operations', () => {
    const rand = rng(42);
    const model = new Set<number>();
    let s = buildTree(kind, []);
    for (let i = 0; i < 6000; i++) {
      const k = Math.floor(rand() * 60);
      const roll = rand();
      const op = roll < 0.45 ? 'insert' : roll < 0.9 ? 'delete' : 'search';
      const t = runOperation(s, op, k);
      expect(t.ok).toBe(op === 'insert' ? !model.has(k) : model.has(k));
      if (op === 'insert') model.add(k);
      if (op === 'delete') model.delete(k);
      s = t.final;
      if (!isValid(s)) throw new Error(`Invalid after ${t.label} (operation ${i})`);
      // The last thing shown must be the tree that is kept.
      expect(t.steps.at(-1)!.tree).toEqual(s);
    }
    expect(keys(s)).toEqual([...model].sort((a, b) => a - b));
  });
});

describe('AVL rotations', () => {
  it.each([
    ['LL', [30, 20, 10]],
    ['RR', [10, 20, 30]],
    ['LR', [30, 10, 20]],
    ['RL', [10, 30, 20]],
  ])('applies the %s case', (kase, seq) => {
    const t = insertMany(buildTree('avl', []), seq);
    expect(t.rotations).toEqual([kase]);
    expect(t.final.nodes[t.final.root!].key).toBe(20);
    const rotationSteps = t.steps.filter((s) => s.rotation);
    expect(rotationSteps).toHaveLength(kase[0] === kase[1] ? 1 : 2);
  });

  it('inserts without rotating when the tree stays balanced', () => {
    expect(insertMany(buildTree('avl', []), [20, 10, 30, 5]).rotations).toEqual([]);
  });

  it('uses a single rotation when the tall child is even (deletion only)', () => {
    const s = buildTree('avl', [20, 10, 30, 5, 15]);
    const t = runOperation(s, 'delete', 30);
    expect(t.rotations).toEqual(['LL']);
    expect(isValid(t.final)).toBe(true);
  });

  it('rotates more than once when a deletion needs it', () => {
    // A minimal (Fibonacci) AVL tree: deleting on the light side cascades.
    const s = buildTree('avl', [8, 5, 11, 3, 7, 10, 12, 2, 4, 6, 9, 1]);
    expect(isValid(s)).toBe(true);
    const t = runOperation(s, 'delete', 12);
    expect(t.rotations).toEqual(['LL', 'LL']);
    expect(isValid(t.final)).toBe(true);
  });

  it('shows a real violation in the middle of a trace', () => {
    const t = insertMany(buildTree('avl', []), [30, 20, 10]);
    const mid = t.steps.find((s) => s.tag === 'LL')!;
    expect(validateAvl(mid.tree).some((c) => !c.ok)).toBe(true);
  });
});

describe('Red-Black fix-up cases', () => {
  it('reaches every insertion case, with mirrors', () => {
    expect(tags(insertMany(buildTree('rb', []), [20, 10, 30, 5]))).toContain('case1');
    expect(tags(insertMany(buildTree('rb', []), [30, 10, 20]))).toContain('case2');
    expect(tags(insertMany(buildTree('rb', []), [10, 30, 20]))).toContain('case2');
    expect(tags(insertMany(buildTree('rb', []), [30, 20, 10]))).toContain('case3');
    expect(tags(insertMany(buildTree('rb', []), [10, 20, 30]))).toContain('case3');
  });

  it('reaches every deletion case on both sides', () => {
    const rand = rng(7);
    const seen = new Set<string>();
    for (let i = 0; i < 800; i++) {
      const s = buildTree('rb', Array.from({ length: 14 }, () => Math.floor(rand() * 50)));
      const all = keys(s);
      const t = runOperation(s, 'delete', all[Math.floor(rand() * all.length)]);
      for (const st of t.steps) if (st.tag?.startsWith('case') && st.doubleBlack) seen.add(st.tag + st.doubleBlack.side);
      expect(isValid(t.final)).toBe(true);
    }
    for (const c of ['case1', 'case2', 'case3', 'case4']) for (const side of ['left', 'right']) expect(seen).toContain(c + side);
  });

  it('keeps the height within 2 log2(n + 1)', () => {
    const s = buildTree('rb', range(500));
    expect(treeHeight(s)).toBeLessThanOrEqual(2 * Math.log2(501));
  });

  it('the validator notices each broken property', () => {
    const good = buildTree('rb', [20, 10, 30, 5]);
    const recolour = (key: number, color: 'red' | 'black'): Snapshot => {
      const id = inorderIds(good).find((i) => good.nodes[i].key === key)!;
      return { ...good, nodes: { ...good.nodes, [id]: { ...good.nodes[id], color } } };
    };
    const failing = (s: Snapshot) => validateRedBlack(s).map((c) => c.ok);
    expect(failing(good)).toEqual([true, true, true, true, true]);
    expect(failing(recolour(20, 'red'))[1]).toBe(false);
    expect(failing(recolour(10, 'red'))[3]).toBe(false);
    expect(failing(recolour(5, 'black'))[4]).toBe(false);
  });
});

describe('Interval tree', () => {
  it('stores the correct max at every node of the example', () => {
    const s = buildTree('interval', SAMPLE);
    const max = Object.fromEntries(Object.values(s.nodes).map((n) => [`${n.key},${n.high}`, n.max]));
    expect(max).toEqual({ '15,20': 40, '10,30': 30, '17,19': 40, '5,20': 20, '12,15': 15, '30,40': 40 });
    expect(isValid(s)).toBe(true);
  });

  it('is not self-balancing: sorted input gives height n', () => {
    expect(treeHeight(buildTree('interval', range(12).map((i) => iv(i, i + 2))))).toBe(12);
  });

  it('updates max after deleting the furthest interval', () => {
    const t = runOperation(buildTree('interval', SAMPLE), 'delete', iv(30, 40));
    expect(t.final.nodes[t.final.root!].max).toBe(30);
    expect(isValid(t.final)).toBe(true);
  });

  it('keeps intervals that share a low endpoint apart', () => {
    const s = buildTree('interval', [iv(5, 10), iv(5, 7), iv(5, 20)]);
    expect(intervals(s)).toEqual([iv(5, 7), iv(5, 10), iv(5, 20)]);
    expect(runOperation(s, 'insert', iv(5, 7)).ok).toBe(false);
    expect(runOperation(s, 'search', iv(5, 8)).ok).toBe(false);
    expect(intervals(runOperation(s, 'delete', iv(5, 10)).final)).toEqual([iv(5, 7), iv(5, 20)]);
  });

  it('counts touching endpoints as overlapping', () => {
    expect(overlaps(iv(1, 5), iv(5, 9))).toBe(true);
    expect(overlaps(iv(1, 5), iv(6, 9))).toBe(false);
    const s = buildTree('interval', SAMPLE);
    expect(runOperation(s, 'findAll', iv(40, 50)).output).toEqual(['[30, 40]']);
    expect(runOperation(s, 'findAll', iv(41, 50)).output).toEqual([]);
  });

  it('answers queries on an empty tree', () => {
    const s = buildTree('interval', []);
    expect(runOperation(s, 'findAll', iv(1, 2)).output).toEqual([]);
    expect(runOperation(s, 'findOverlap', iv(1, 2)).ok).toBe(false);
  });

  it('reports several overlaps in order', () => {
    expect(runOperation(buildTree('interval', SAMPLE), 'findAll', iv(14, 16)).output).toEqual(['[5, 20]', '[10, 30]', '[12, 15]', '[15, 20]']);
  });

  it('agrees with brute force over 5000 random operations', () => {
    const rand = rng(99);
    let s = buildTree('interval', []);
    let model: Interval[] = [];
    const same = (a: Interval) => (b: Interval) => a.low === b.low && a.high === b.high;
    for (let i = 0; i < 5000; i++) {
      const low = Math.floor(rand() * 40);
      const v = iv(low, low + Math.floor(rand() * 10));
      const roll = rand();
      if (roll < 0.35) {
        s = runOperation(s, 'insert', v).final;
        if (!model.some(same(v))) model.push(v);
      } else if (roll < 0.6) {
        const pick = model.length && rand() < 0.8 ? model[Math.floor(rand() * model.length)] : v;
        const t = runOperation(s, 'delete', pick);
        expect(t.ok).toBe(model.some(same(pick)));
        s = t.final;
        model = model.filter((m) => !same(pick)(m));
      } else {
        const expected = model
          .filter((m) => overlaps(m, v))
          .sort((a, b) => a.low - b.low || a.high - b.high)
          .map((m) => `[${m.low}, ${m.high}]`);
        expect(runOperation(s, 'findAll', v).output).toEqual(expected);
        const one = runOperation(s, 'findOverlap', v);
        expect(one.ok).toBe(expected.length > 0);
        if (one.ok) expect(expected).toContain(one.output[0]);
      }
      if (!isValid(s)) throw new Error(`Invalid at operation ${i}`);
    }
  });
});

describe('Traversals', () => {
  const s = buildTree('avl', [4, 2, 6, 1, 3, 5, 7] as Value[]);
  it.each([
    ['inorder', ['1', '2', '3', '4', '5', '6', '7']],
    ['preorder', ['4', '2', '1', '3', '6', '5', '7']],
    ['postorder', ['1', '3', '2', '5', '7', '6', '4']],
  ] as const)('%s', (order, expected) => {
    expect(traverse(s, order).output).toEqual(expected);
  });
});
