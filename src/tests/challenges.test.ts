import { describe, expect, it } from 'vitest';
import { buildTree, isValid, runOperation } from '@/algorithms';
import { LESSONS } from '@/data/lessons';
import { KINDS } from '@/data/theme';
import { decodeValues } from '@/utils/input';
import { CHALLENGE_INFO, isCorrect, makeChallenge, signature, type ChallengeType } from '@/utils/challenges';

describe.each(Object.keys(CHALLENGE_INFO) as ChallengeType[])('%s challenge', (type) => {
  it('always has a correct answer, and its link replays the same operation', () => {
    for (let i = 0; i < 80; i++) {
      const c = makeChallenge(type);
      const right = new Set(c.options.filter((o) => o.correct).map((o) => o.id));
      expect(right.size).toBeGreaterThan(0);
      if (!c.multi) expect(right.size).toBe(1);
      expect(isCorrect(c, right)).toBe(true);
      expect(isCorrect(c, new Set())).toBe(false);
      expect(isCorrect(c, new Set(c.options.map((o) => o.id)))).toBe(false);
      expect(c.explain.length).toBeGreaterThan(20);

      const params = new URLSearchParams(c.link.split('?')[1]);
      const rebuilt = buildTree(c.kind, decodeValues(c.kind, params.get('build'))!);
      expect(signature(rebuilt)).toBe(signature(c.tree));
      const value = decodeValues(c.kind, params.get('value'))![0];
      const t = runOperation(rebuilt, params.get('op') as 'insert' | 'findAll', value);
      expect(isValid(t.final)).toBe(true);
      if (type === 'result') {
        expect(signature(c.options.find((o) => o.correct)!.tree!)).toBe(signature(t.final));
        expect(new Set(c.options.map((o) => signature(o.tree!))).size).toBe(4);
      }
    }
  });
});

describe('lessons', () => {
  it('cover the same topics at both levels, and every figure can be drawn', () => {
    for (const kind of KINDS) {
      const ids = LESSONS[kind].sections.map((s) => s.id);
      for (const need of ['definition', 'purpose', 'structure', 'properties', 'how', 'insert', 'delete', 'search', 'time', 'space', 'tradeoffs', 'uses']) expect(ids).toContain(need);
      for (const s of LESSONS[kind].sections) {
        expect(s.beginner.length).toBeGreaterThan(0);
        expect(s.technical.length).toBeGreaterThan(0);
        for (const t of s.figure?.().trees ?? []) expect(t.tree.root).not.toBeNull();
      }
    }
  });
});
