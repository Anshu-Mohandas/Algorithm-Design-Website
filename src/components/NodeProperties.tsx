import { X } from 'lucide-react';
import type { NodeId, Role, Snapshot, Step } from '@/types';
import { nodeLabel, subtreeIds, treeHeight } from '@/algorithms/core';

const MEANING: Record<Role, string> = {
  current: 'The algorithm is looking at this node right now.',
  new: 'This node was just inserted.',
  found: 'This is where the current step ended up.',
  match: 'This node is already part of the result.',
  removed: 'This is the node being deleted.',
  replacement: 'This node takes the place of the deleted one.',
  updated: 'Stored information in this node was just checked or changed.',
  unbalanced: 'Its two subtrees differ in height by 2, so it needs a rotation.',
  child: 'It is the taller child of the unbalanced node, so it takes part in the rotation.',
  grandchild: 'It is the third node of the rotation. Its position decides the case.',
  parent: 'It is the parent of the node being fixed.',
  uncle: 'It is the sibling of the parent. Its colour decides which case applies.',
  grandparent: 'It is the parent of the parent. Recolouring and rotation happen around it.',
  sibling: 'It is the sibling of the double black node. Its colour picks the case.',
  nephew: 'It is a red child of the sibling. It supplies the missing black node.',
  doubleBlack: 'It carries an extra black that the fix-up has to get rid of.',
  violation: 'It is part of a property that does not hold at this moment.',
  pruned: 'The query proved that nothing in this part can match, so it is skipped.',
};

/** Details of the node the user clicked. */
export function NodeProperties({ tree, id, step, role, onClose, onSelect }: { tree: Snapshot; id: NodeId; step: Step | null; role?: Role; onClose: () => void; onSelect: (id: NodeId) => void }) {
  const n = tree.nodes[id];
  if (!n) return null;
  const link = (to: NodeId | null) =>
    to === null ? (
      <span className="text-haze">NIL</span>
    ) : (
      <button type="button" className="cursor-pointer font-semibold text-accent underline underline-offset-2" onClick={() => onSelect(to)}>
        {nodeLabel(tree.nodes[to])}
      </button>
    );
  const rows: [string, React.ReactNode][] = [
    ['Parent', n.parent === null ? <span className="text-haze">none, this is the root</span> : link(n.parent)],
    ['Left', link(n.left)],
    ['Right', link(n.right)],
  ];
  if (n.high !== undefined) rows.push(['max', n.max]);
  if (n.bf !== undefined) rows.push(['Height', n.height], ['Balance', `${n.bf > 0 ? '+' : ''}${n.bf}`]);
  if (n.color) rows.push(['Colour', n.color], ['Levels below', treeHeight(tree, id) - 1]);
  rows.push(['Subtree', `${subtreeIds(tree, id).length} node${subtreeIds(tree, id).length === 1 ? '' : 's'}`]);

  return (
    <aside className="panel absolute top-3 left-3 w-60 p-3.5" aria-label={`Node ${nodeLabel(n)}`}>
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Node {nodeLabel(n)}</h3>
        <button type="button" className="btn btn-icon size-8 min-h-0" onClick={onClose} aria-label="Close node details">
          <X className="size-4" />
        </button>
      </div>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[0.95rem]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-haze">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2.5 border-t border-white/7 pt-2 text-sm leading-snug text-haze">
        {role ? MEANING[role] : step ? 'This node plays no part in the current step.' : 'Run an operation to see what this node does in it.'}
      </p>
    </aside>
  );
}
