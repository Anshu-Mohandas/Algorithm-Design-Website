import type { NodeId, OperationId, Role, Snapshot, Trace } from '@/types';
import { nodeLabel, Recorder, WorkingTree, type Options } from './core';

export type TraversalOrder = 'inorder' | 'preorder' | 'postorder';

export const TRAVERSALS: Record<TraversalOrder, { name: string; rule: string; use: string }> = {
  inorder: {
    name: 'In-order',
    rule: 'left subtree, node, right subtree',
    use: 'In a binary search tree this always gives the keys in sorted order.',
  },
  preorder: {
    name: 'Pre-order',
    rule: 'node, left subtree, right subtree',
    use: 'Inserting keys in this order into an empty plain BST rebuilds the same shape.',
  },
  postorder: {
    name: 'Post-order',
    rule: 'left subtree, right subtree, node',
    use: 'Children come before their parent, which is the safe order for freeing a tree.',
  },
};

export function traverse(s: Snapshot, order: TraversalOrder, opts: Options = {}): Trace {
  const t = new WorkingTree(s);
  const rec = new Recorder(t, opts.record);
  const info = TRAVERSALS[order];
  const output: string[] = [];
  const done: NodeId[] = [];

  const reason = (hasLeft: boolean, hasRight: boolean): string => {
    if (order === 'inorder') return hasLeft ? 'Its left subtree is finished, so now we visit the node itself.' : 'It has no left child, so we visit it straight away.';
    if (order === 'preorder') return 'In pre-order we visit a node as soon as we reach it, before its children.';
    return hasLeft || hasRight ? 'All of its children are finished, so now we visit the node itself.' : 'It has no children, so we visit it straight away.';
  };

  const visit = (id: NodeId) => {
    const n = t.get(id);
    rec.visit(n);
    output.push(nodeLabel(n));
    const roles: Record<NodeId, Role> = {};
    for (const d of done) roles[d] = 'match';
    roles[id] = 'current';
    done.push(id);
    rec.push({
      title: `Visit ${nodeLabel(n)}`,
      explain: `${reason(n.left !== null, n.right !== null)} It is number ${output.length} in the sequence.`,
      current: id,
      roles,
      output: [...output],
      tag: 'visit',
    });
  };

  const walk = (id: NodeId | null): void => {
    if (id === null) return;
    const n = t.get(id);
    if (order === 'preorder') visit(id);
    walk(n.left);
    if (order === 'inorder') visit(id);
    walk(n.right);
    if (order === 'postorder') visit(id);
  };

  const op: OperationId = order;
  if (t.root === null) {
    rec.push({ title: 'The tree is empty', explain: 'There are no nodes to visit.', tag: 'nil' });
    return rec.finish(op, `${info.name} traversal`, 'The tree is empty, so the sequence is empty.', false);
  }
  walk(t.root);
  return rec.finish(op, `${info.name} traversal`, `${info.name}: ${output.join(', ')}`, true, { output });
}
