import type { OperationId, TreeKind } from '@/types';

export interface Complexity {
  time: string;
  space: string;
  note: string;
}

const TRAVERSAL: Complexity = { time: 'O(n)', space: 'O(h) for the recursion', note: 'Every node is visited exactly once.' };

const balanced = (kind: 'avl' | 'rb', op: 'insert' | 'delete' | 'search'): Complexity => {
  const height = kind === 'avl' ? 'The height is at most about 1.44 log₂ n' : 'The height is at most 2 log₂(n + 1)';
  const repair = {
    avl: { insert: 'at most one LL, RR, LR or RL fix is needed', delete: 'up to O(log n) fixes may be needed on the way up', search: '' },
    rb: { insert: 'at most 2 rotations, plus O(log n) recolouring', delete: 'at most 3 rotations, plus O(log n) recolouring', search: '' },
  }[kind][op];
  return { time: 'O(log n)', space: 'O(1) extra', note: `${height}, even in the worst case${repair ? `, and ${repair}` : ''}.` };
};

const PLAIN = 'This tree is not self-balancing. h is about log n for random input, but reaches n for sorted input.';

export function complexityOf(kind: TreeKind, op: OperationId): Complexity {
  if (op === 'inorder' || op === 'preorder' || op === 'postorder') return TRAVERSAL;
  if (kind !== 'interval') return balanced(kind, op as 'insert' | 'delete' | 'search');
  switch (op) {
    case 'findAll':
      return { time: 'O(min(n, (k + 1) · h))', space: 'O(h) for the recursion', note: `k is the number of intervals reported. ${PLAIN}` };
    case 'showMax':
      return { time: 'O(n)', space: 'O(h) for the recursion', note: 'This tour visits every node. Reading one stored max is O(1).' };
    default:
      return { time: 'O(h)', space: 'O(1) extra', note: PLAIN };
  }
}
