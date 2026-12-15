import type { Interval, OperationId, TreeKind } from '@/types';
import type { Value } from '@/algorithms';

export interface Preset {
  id: string;
  group: string;
  name: string;
  blurb: string;
  /** Inserted in this order to build the starting tree. */
  build: readonly Value[];
  /** Operation that plays once the tree is ready. */
  op?: OperationId;
  value?: Value;
  /** What the operation must do. Checked by the tests, so examples cannot go stale. */
  expect?: { rotations?: readonly string[]; tags?: readonly string[]; output?: readonly string[] };
}

const iv = (low: number, high: number): Interval => ({ low, high });
const CLASSIC = [iv(15, 20), iv(10, 30), iv(17, 19), iv(5, 20), iv(12, 15), iv(30, 40)];
const DAY = [iv(15, 18), iv(6, 8), iv(22, 25), iv(1, 3), iv(9, 10), iv(30, 32)];

export const PRESETS: Record<TreeKind, readonly Preset[]> = {
  interval: [
    { id: 'classic', group: 'Trees', name: 'Classic six intervals', blurb: 'The standard textbook set', build: CLASSIC },
    { id: 'chain', group: 'Trees', name: 'Sorted input', blurb: 'No balancing, so the tree becomes a chain', build: [1, 4, 7, 10, 13, 16, 19].map((x) => iv(x, x + 5)) },
    { id: 'shared-low', group: 'Trees', name: 'Same low endpoint', blurb: 'Ties are broken by the high endpoint', build: [iv(10, 20), iv(10, 14), iv(10, 30), iv(4, 9), iv(16, 22)] },
    { id: 'many', group: 'Queries', name: 'Several overlaps', blurb: 'All overlaps with [14, 16]', build: CLASSIC, op: 'findAll', value: iv(14, 16), expect: { output: ['[5, 20]', '[10, 30]', '[12, 15]', '[15, 20]'] } },
    { id: 'one', group: 'Queries', name: 'One overlap is enough', blurb: 'Any overlap with [32, 35]', build: CLASSIC, op: 'findOverlap', value: iv(32, 35), expect: { output: ['[30, 40]'] } },
    { id: 'gap', group: 'Queries', name: 'No overlap', blurb: '[11, 14] falls in a gap', build: DAY, op: 'findAll', value: iv(11, 14), expect: { output: [] } },
    { id: 'touch', group: 'Queries', name: 'Touching endpoints', blurb: '[40, 45] meets [30, 40] at 40', build: CLASSIC, op: 'findAll', value: iv(40, 45), expect: { output: ['[30, 40]'] } },
    { id: 'max-grow', group: 'Changes', name: 'max grows', blurb: 'Insert [6, 50] and watch max climb', build: CLASSIC, op: 'insert', value: iv(6, 50), expect: { tags: ['max'] } },
    { id: 'max-shrink', group: 'Changes', name: 'max shrinks', blurb: 'Delete [30, 40], the furthest interval', build: CLASSIC, op: 'delete', value: iv(30, 40), expect: { tags: ['max'] } },
    { id: 'two-kids', group: 'Changes', name: 'Delete the root', blurb: 'Two children, so a successor steps in', build: CLASSIC, op: 'delete', value: iv(15, 20), expect: { tags: ['successor'] } },
  ],
  avl: [
    { id: 'll', group: 'Insert rotations', name: 'LL case', blurb: 'Insert 5, one right rotation', build: [30, 20, 40, 10, 25], op: 'insert', value: 5, expect: { rotations: ['LL'] } },
    { id: 'rr', group: 'Insert rotations', name: 'RR case', blurb: 'Insert 50, one left rotation', build: [20, 10, 30, 25, 40], op: 'insert', value: 50, expect: { rotations: ['RR'] } },
    { id: 'lr', group: 'Insert rotations', name: 'LR case', blurb: 'Insert 25, left then right', build: [30, 10, 40, 5, 20], op: 'insert', value: 25, expect: { rotations: ['LR'] } },
    { id: 'rl', group: 'Insert rotations', name: 'RL case', blurb: 'Insert 25, right then left', build: [20, 10, 40, 30, 50], op: 'insert', value: 25, expect: { rotations: ['RL'] } },
    { id: 'calm', group: 'Insert rotations', name: 'No rotation', blurb: 'Insert 35, the tree stays balanced', build: [30, 20, 40, 10], op: 'insert', value: 35, expect: { rotations: [] } },
    { id: 'del-one', group: 'Deletions', name: 'Delete and rebalance', blurb: 'Delete 40, one rotation', build: [30, 20, 40, 10], op: 'delete', value: 40, expect: { rotations: ['LL'] } },
    { id: 'del-even', group: 'Deletions', name: 'Even child', blurb: 'A case that only deletion can cause', build: [20, 10, 30, 5, 15], op: 'delete', value: 30, expect: { rotations: ['LL'] } },
    { id: 'del-two', group: 'Deletions', name: 'Two rotations in one delete', blurb: 'Delete 12, the repair climbs up', build: [8, 5, 11, 3, 7, 10, 12, 2, 4, 6, 9, 1], op: 'delete', value: 12, expect: { rotations: ['LL', 'LL'] } },
    { id: 'sorted', group: 'Trees', name: 'Sorted input 1 to 15', blurb: 'A plain BST would be a chain', build: Array.from({ length: 15 }, (_, i) => i + 1) },
    { id: 'lean', group: 'Trees', name: 'Thinnest legal tree', blurb: 'As unbalanced as AVL allows', build: [8, 5, 11, 3, 7, 10, 12, 2, 4, 6, 9, 1] },
  ],
  rb: [
    { id: 'recolour', group: 'Insert fix-up', name: 'Red uncle', blurb: 'Insert 5, recolour only', build: [20, 10, 30], op: 'insert', value: 5, expect: { tags: ['case1', 'root'] } },
    { id: 'line', group: 'Insert fix-up', name: 'Black uncle, straight line', blurb: 'Insert 3, one rotation', build: [20, 10, 30, 5], op: 'insert', value: 3, expect: { tags: ['case3'] } },
    { id: 'bend', group: 'Insert fix-up', name: 'Black uncle, bent path', blurb: 'Insert 7, two rotations', build: [20, 10, 30, 5], op: 'insert', value: 7, expect: { tags: ['case2', 'case3'] } },
    { id: 'all-three', group: 'Insert fix-up', name: 'All three cases at once', blurb: 'Insert 4, the CLRS textbook example', build: [11, 2, 14, 1, 7, 15, 5, 8], op: 'insert', value: 4, expect: { tags: ['case1', 'case2', 'case3'] } },
    { id: 'del-red', group: 'Delete fix-up', name: 'Delete a red leaf', blurb: 'Nothing to repair', build: [20, 10, 30, 5], op: 'delete', value: 5, expect: { tags: ['fixup'] } },
    { id: 'del-2', group: 'Delete fix-up', name: 'Case 2, climbing up', blurb: 'Delete 85, double black moves up', build: [10, 15, 65, 85, 25, 55, 60, 50], op: 'delete', value: 85, expect: { tags: ['case2', 'done'] } },
    { id: 'del-12', group: 'Delete fix-up', name: 'Case 1 then 2', blurb: 'Delete 70, red sibling', build: [70, 75, 35, 45, 5, 30], op: 'delete', value: 70, expect: { tags: ['case1', 'case2', 'done'] } },
    { id: 'del-34', group: 'Delete fix-up', name: 'Case 3 then 4', blurb: 'Delete 25, two rotations', build: [25, 30, 80, 50], op: 'delete', value: 25, expect: { tags: ['case3', 'case4'] } },
    { id: 'del-4', group: 'Delete fix-up', name: 'Case 4', blurb: 'Delete 20, one rotation ends it', build: [20, 65, 45, 90], op: 'delete', value: 20, expect: { tags: ['case4'] } },
    { id: 'del-234', group: 'Delete fix-up', name: 'Case 2, then 3, then 4', blurb: 'Delete 90, the longest repair here', build: [10, 90, 85, 5, 15, 75, 70, 55, 30, 45], op: 'delete', value: 90, expect: { tags: ['case2', 'case3', 'case4'] } },
    { id: 'sorted', group: 'Trees', name: 'Sorted input 1 to 15', blurb: 'Leans right but stays legal', build: Array.from({ length: 15 }, (_, i) => i + 1) },
  ],
};
