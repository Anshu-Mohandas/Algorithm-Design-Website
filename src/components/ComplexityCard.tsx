import type { OperationId, Snapshot, TreeKind } from '@/types';
import { size, treeHeight } from '@/algorithms/core';
import { complexityOf } from '@/data/complexity';

const OP_NAME: Record<OperationId, string> = {
  insert: 'insert',
  delete: 'delete',
  search: 'search',
  findOverlap: 'find one overlap',
  findAll: 'find all overlaps',
  showMax: 'show max values',
  inorder: 'in-order traversal',
  preorder: 'pre-order traversal',
  postorder: 'post-order traversal',
};

export function ComplexityCard({ kind, op, tree }: { kind: TreeKind; op: OperationId; tree: Snapshot }) {
  const c = complexityOf(kind, op);
  const n = size(tree);
  return (
    <section className="panel p-4" aria-label="Complexity">
      <h3 className="text-base font-semibold">Cost of {OP_NAME[op]}</h3>
      <p className="mt-1 font-mono text-lg text-accent">{c.time}</p>
      <p className="mt-1 text-[0.95rem] leading-snug text-haze">{c.note}</p>
      <p className="mt-2 text-[0.95rem] text-haze">Space: {c.space}</p>
      <p className="mt-2 border-t border-white/7 pt-2 text-[0.95rem]">
        This tree: n = {n}, height h = {treeHeight(tree)}, and log₂ n ≈ {n > 0 ? Math.log2(n).toFixed(1) : '0'}.
      </p>
    </section>
  );
}
