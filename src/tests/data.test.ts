import { describe, expect, it } from 'vitest';
import { buildTree, isValid, runOperation, size } from '@/algorithms';
import { PRESETS } from '@/data/presets';
import { PSEUDOCODE } from '@/data/pseudocode';
import { KINDS } from '@/data/theme';
import { decodeValues, encodeValues, parseInterval, parseList, parseNumber, randomValues } from '@/utils/input';
import { GAPS, layoutTree } from '@/visualization/TreeLayout';

describe('presets do what their labels promise', () => {
  for (const kind of KINDS) {
    it.each(PRESETS[kind].map((p) => [p.name, p] as const))(`${kind}: %s`, (_, p) => {
      const tree = buildTree(kind, p.build);
      expect(size(tree)).toBe(p.build.length);
      expect(isValid(tree)).toBe(true);
      if (!p.op) return;
      const t = runOperation(tree, p.op, p.value);
      const tags = new Set(t.steps.map((s) => s.tag));
      if (p.expect?.rotations) expect(t.rotations).toEqual(p.expect.rotations);
      if (p.expect?.output) expect(t.output).toEqual(p.expect.output);
      for (const tag of p.expect?.tags ?? []) expect(tags).toContain(tag);
      expect(isValid(t.final)).toBe(true);
    });
  }
});

describe('pseudocode', () => {
  it('has a highlighted line for every step the algorithms produce', () => {
    for (const kind of KINDS) {
      for (const p of PRESETS[kind]) {
        if (!p.op) continue;
        const lines = PSEUDOCODE[kind][p.op]!;
        for (const s of runOperation(buildTree(kind, p.build), p.op, p.value).steps) {
          expect(lines.some((l) => l.tags?.includes(s.tag!)), `${kind} ${p.op} ${s.tag}`).toBe(true);
        }
      }
    }
  });
});

describe('layout', () => {
  it('never lets nodes overlap, and keeps children on their own side', () => {
    for (const kind of KINDS) {
      for (const showNil of [false, true]) {
        for (let i = 0; i < 60; i++) {
          const tree = buildTree(kind, randomValues(kind, 1 + (i % 40)));
          const { nodes, nils } = layoutTree(tree, { ...GAPS[kind], showNil });
          const rows = new Map<number, number[]>();
          for (const p of [...nodes.values(), ...nils]) rows.set(p.y, [...(rows.get(p.y) ?? []), p.x]);
          for (const xs of rows.values()) {
            xs.sort((a, b) => a - b);
            for (let j = 1; j < xs.length; j++) expect(xs[j] - xs[j - 1]).toBeGreaterThan(GAPS[kind].gapX - 1e-6);
          }
          for (const n of Object.values(tree.nodes)) {
            const at = nodes.get(n.id)!;
            if (n.left !== null) expect(nodes.get(n.left)!.x).toBeLessThan(at.x);
            if (n.right !== null) expect(nodes.get(n.right)!.x).toBeGreaterThan(at.x);
          }
          if (showNil) expect(nils).toHaveLength(size(tree) + 1);
        }
      }
    }
  });
});

describe('input', () => {
  it('accepts whole numbers and explains everything else', () => {
    expect(parseNumber(' 42 ')).toEqual({ ok: true, value: 42 });
    expect(parseNumber('-7')).toEqual({ ok: true, value: -7 });
    for (const bad of ['', '  ', 'abc', '1.5', '1e3', '1000', 'NaN', '<b>']) expect(parseNumber(bad).ok).toBe(false);
  });

  it('rejects reversed intervals and allows single points', () => {
    expect(parseInterval('20', '10').ok).toBe(false);
    expect(parseInterval('5', '5')).toEqual({ ok: true, value: { low: 5, high: 5 } });
  });

  it('reads lists in several styles', () => {
    expect(parseList('avl', '10, 20 30;40')).toEqual({ ok: true, value: [10, 20, 30, 40] });
    expect(parseList('avl', '10, x').ok).toBe(false);
    const want = { ok: true, value: [{ low: 15, high: 20 }, { low: 10, high: 30 }] };
    expect(parseList('interval', '[15, 20], [10, 30]')).toEqual(want);
    expect(parseList('interval', '15-20, 10-30')).toEqual(want);
    expect(parseList('interval', '(15,20) (10,30)')).toEqual(want);
    expect(parseList('interval', '[-5, 3]')).toEqual({ ok: true, value: [{ low: -5, high: 3 }] });
    for (const bad of ['', '15', '[15, 20], 7', '[20, 10]', 'hello']) expect(parseList('interval', bad).ok).toBe(false);
  });

  it('round-trips shareable links and ignores broken ones', () => {
    const v = [{ low: -5, high: 20 }, { low: 1, high: 2 }];
    expect(decodeValues('interval', encodeValues(v))).toEqual(v);
    expect(decodeValues('avl', '3,1,2')).toEqual([3, 1, 2]);
    for (const bad of [null, '', 'x', '1_2']) expect(decodeValues('avl', bad)).toBeNull();
    expect(decodeValues('interval', '5')).toBeNull();
  });
});
