/**
 * State for one visualiser page. The committed tree and the trace being viewed
 * are both plain data, so stepping backwards is just a smaller index.
 */
import { useCallback, useEffect, useMemo, useReducer } from 'react';
import type { Check, NodeId, OperationId, Role, Snapshot, Trace, TreeKind } from '@/types';
import { buildTree, insertMany, runOperation, size, validate, type Value } from '@/algorithms';
import { MAX_NODES } from '@/utils/input';

interface State {
  /** The real tree, after every operation so far. */
  tree: Snapshot;
  /** What Reset goes back to. */
  base: Snapshot;
  trace: Trace | null;
  index: number;
  playing: boolean;
  speed: number;
  selected: NodeId | null;
  checks: Check[] | null;
  notice: string | null;
}

type Action =
  | { type: 'load'; tree: Snapshot; trace?: Trace }
  | { type: 'run'; trace: Trace }
  | { type: 'reset' }
  | { type: 'seek'; index: number; keepPlaying?: boolean }
  | { type: 'play'; on: boolean }
  | { type: 'speed'; speed: number }
  | { type: 'select'; id: NodeId | null }
  | { type: 'checks'; checks: Check[] | null }
  | { type: 'notice'; text: string | null }
  | { type: 'close' };

const fresh = { index: 0, selected: null, checks: null, notice: null };

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'load':
      return { ...s, ...fresh, base: a.tree, tree: a.trace?.final ?? a.tree, trace: a.trace ?? null, playing: !!a.trace };
    case 'run':
      return { ...s, ...fresh, tree: a.trace.final, trace: a.trace, playing: true };
    case 'reset':
      return { ...s, ...fresh, tree: s.base, trace: null, playing: false };
    case 'seek': {
      if (!s.trace) return s;
      const last = s.trace.steps.length - 1;
      const index = Math.max(0, Math.min(last, a.index));
      return { ...s, index, playing: !!a.keepPlaying && index < last, checks: null, notice: null };
    }
    case 'play': {
      if (!s.trace) return s;
      const atEnd = s.index >= s.trace.steps.length - 1;
      return { ...s, playing: a.on, index: a.on && atEnd ? 0 : s.index, checks: null };
    }
    case 'speed':
      return { ...s, speed: a.speed };
    case 'select':
      return { ...s, selected: a.id };
    case 'checks':
      return { ...s, checks: a.checks, playing: false };
    case 'notice':
      return { ...s, notice: a.text };
    case 'close':
      return { ...s, ...fresh, trace: null, playing: false };
  }
}

const STEP_MS = 2400;

export function useVisualizer(kind: TreeKind, initial: () => { build: readonly Value[]; op?: OperationId; value?: Value }) {
  const [state, dispatch] = useReducer(reducer, null, (): State => {
    const { build, op, value } = initial();
    const base = buildTree(kind, build);
    const trace = op ? runOperation(base, op, value) : null;
    return { ...fresh, base, tree: trace?.final ?? base, trace, playing: false, speed: 1 };
  });
  const { tree, trace, index, playing, speed, checks } = state;
  const step = trace ? trace.steps[index] : null;
  /** The tree on screen: a moment inside the trace, or the committed tree. */
  const shown = step?.tree ?? tree;

  useEffect(() => {
    if (!playing || !trace) return;
    const timer = setTimeout(() => dispatch({ type: 'seek', index: index + 1, keepPlaying: true }), STEP_MS / speed);
    return () => clearTimeout(timer);
  }, [playing, trace, index, speed]);

  const run = useCallback(
    (op: OperationId, value?: Value) => {
      if (op === 'insert' && size(tree) >= MAX_NODES) {
        dispatch({ type: 'notice', text: `The tree is full at ${MAX_NODES} nodes. Delete some nodes or clear the tree.` });
        return;
      }
      dispatch({ type: 'run', trace: runOperation(tree, op, value) });
    },
    [tree],
  );

  const insertList = useCallback(
    (values: readonly Value[]) => {
      if (size(tree) + values.length > MAX_NODES) {
        dispatch({ type: 'notice', text: `That would pass the limit of ${MAX_NODES} nodes. Use a shorter list or clear the tree.` });
        return;
      }
      dispatch({ type: 'run', trace: insertMany(tree, values) });
    },
    [tree],
  );

  const load = useCallback(
    (build: readonly Value[], op?: OperationId, value?: Value) => {
      const base = buildTree(kind, build);
      dispatch({ type: 'load', tree: base, trace: op ? runOperation(base, op, value) : undefined });
    },
    [kind],
  );

  const overrides = useMemo<Record<NodeId, Role> | null>(() => {
    if (!checks) return null;
    return Object.fromEntries(checks.flatMap((c) => c.nodes).map((id) => [id, 'violation' as const]));
  }, [checks]);

  const lastIndex = trace ? trace.steps.length - 1 : 0;
  return {
    ...state,
    step,
    shown,
    overrides,
    lastIndex,
    atEnd: !trace || index >= lastIndex,
    run,
    insertList,
    load,
    clear: useCallback(() => load([]), [load]),
    reset: useCallback(() => dispatch({ type: 'reset' }), []),
    seek: useCallback((i: number) => dispatch({ type: 'seek', index: i }), []),
    play: useCallback((on: boolean) => dispatch({ type: 'play', on }), []),
    setSpeed: useCallback((s: number) => dispatch({ type: 'speed', speed: s }), []),
    select: useCallback((id: NodeId | null) => dispatch({ type: 'select', id }), []),
    closeTrace: useCallback(() => dispatch({ type: 'close' }), []),
    runChecks: useCallback(() => dispatch({ type: 'checks', checks: validate(shown) }), [shown]),
    hideChecks: useCallback(() => dispatch({ type: 'checks', checks: null }), []),
  };
}

export type Visualizer = ReturnType<typeof useVisualizer>;
