/** Turns what people type into values, with messages that say how to fix it. */
import type { Interval, TreeKind } from '@/types';
import type { Value } from '@/algorithms';

export const LIMIT = 999;
export const MAX_NODES = 63;

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

export function parseNumber(raw: string, what = 'value'): Parsed<number> {
  const s = raw.trim();
  if (s === '') return fail(`Enter a ${what}.`);
  if (!/^[+-]?\d+$/.test(s)) return fail(`"${s}" is not a whole number. Use digits only, like 42.`);
  const n = Number(s);
  if (Math.abs(n) > LIMIT) return fail(`Use a number from -${LIMIT} to ${LIMIT}.`);
  return { ok: true, value: n === 0 ? 0 : n };
}

export function parseInterval(low: string, high: string): Parsed<Interval> {
  const a = parseNumber(low, 'low endpoint');
  if (!a.ok) return a;
  const b = parseNumber(high, 'high endpoint');
  if (!b.ok) return b;
  if (a.value > b.value) return fail(`Low (${a.value}) must not be larger than high (${b.value}). Swap them.`);
  return { ok: true, value: { low: a.value, high: b.value } };
}

/** "10, 20 30" for keys, or "[15,20], 10-30 (17 19)" for intervals. */
export function parseList(kind: TreeKind, raw: string): Parsed<Value[]> {
  if (raw.trim() === '') return fail(kind === 'interval' ? 'Enter intervals, like [5, 20], [12, 15].' : 'Enter keys, like 10, 20, 30.');
  const out: Value[] = [];
  if (kind === 'interval') {
    const pair = /[[(]?\s*([+-]?\d+)\s*(?:,|-|\s|to)\s*([+-]?\d+)\s*[\])]?/g;
    const rest = raw.replace(pair, (_, l: string, h: string) => {
      out.push({ low: Number(l), high: Number(h) });
      return ' ';
    });
    if (/[^\s,;]/.test(rest) || out.length === 0) return fail('Write each interval as a pair, like [5, 20], [12, 15].');
    for (const v of out as Interval[]) {
      const checked = parseInterval(String(v.low), String(v.high));
      if (!checked.ok) return fail(`[${v.low}, ${v.high}]: ${checked.error}`);
    }
  } else {
    for (const part of raw.split(/[\s,;]+/).filter(Boolean)) {
      const n = parseNumber(part);
      if (!n.ok) return n;
      out.push(n.value);
    }
  }
  if (out.length > MAX_NODES) return fail(`Enter at most ${MAX_NODES} values at a time.`);
  return { ok: true, value: out };
}

export function randomValues(kind: TreeKind, count: number, rand: () => number = Math.random): Value[] {
  const seen = new Set<string>();
  const out: Value[] = [];
  while (out.length < count) {
    const low = Math.floor(rand() * 99) + 1;
    const v: Value = kind === 'interval' ? { low, high: low + 1 + Math.floor(rand() * 25) } : low;
    const key = JSON.stringify(v);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(v);
  }
  return out;
}

/** Links such as /avl?build=30,20,40&op=insert&value=10 open a ready-made example. */
export function encodeValues(values: readonly Value[]): string {
  return values.map((v) => (typeof v === 'number' ? v : `${v.low}_${v.high}`)).join(',');
}

export function decodeValues(kind: TreeKind, raw: string | null): Value[] | null {
  if (!raw) return null;
  const out: Value[] = [];
  for (const part of raw.split(',').slice(0, MAX_NODES)) {
    if (kind === 'interval') {
      const [l, h, extra] = part.split('_');
      const v = parseInterval(l ?? '', h ?? '');
      if (!v.ok || extra !== undefined) return null;
      out.push(v.value);
    } else {
      const v = parseNumber(part);
      if (!v.ok) return null;
      out.push(v.value);
    }
  }
  return out;
}
