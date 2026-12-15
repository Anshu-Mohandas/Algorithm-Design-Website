import type { NodeId, OperationId, Role, Snapshot, TreeKind } from '@/types';
import { buildTree, runOperation } from '@/algorithms';

export interface Figure {
  caption: string;
  trees: readonly { label: string; tree: Snapshot; roles?: Record<NodeId, Role>; showNil?: boolean; meta?: boolean }[];
}

export interface Lesson {
  id: string;
  title: string;
  /** Short paragraphs. Lines that start with "- " become bullets and "# " become numbered items. */
  beginner: readonly string[];
  technical: readonly string[];
  figure?: () => Figure;
  code?: readonly OperationId[];
}

const iv = (low: number, high: number) => ({ low, high });
const CLASSIC = [iv(15, 20), iv(10, 30), iv(17, 19), iv(5, 20), iv(12, 15), iv(30, 40)];

/** Before and after pictures taken from a real run of the algorithm. */
function beforeAfter(kind: TreeKind, build: number[], op: 'insert' | 'delete', value: number, caption: string): Figure {
  const before = buildTree(kind, build);
  const t = runOperation(before, op, value);
  const broken = t.steps.find((s) => s.tag === (op === 'insert' ? 'attach' : 'zeroOne') && s.changes.length > 0) ?? t.steps[0];
  return {
    caption,
    trees: [
      { label: op === 'insert' ? `${value} added, not fixed yet` : `${value} removed, not fixed yet`, tree: broken.tree, roles: broken.roles },
      { label: 'After the fix', tree: t.final },
    ],
  };
}

const APPLY_DELETE = [
  'First find the node. Then there are three situations:',
  '- It is a leaf: just remove it.',
  '- It has one child: the child moves up into its place.',
  '- It has two children: its in-order successor (the smallest node on its right) moves into its place.',
];

export const LESSONS: Record<TreeKind, { intro: string; sections: readonly Lesson[]; terms: readonly [string, string][] }> = {
  interval: {
    intro: 'A search tree for ranges. It answers one question very well: which stored ranges overlap this one?',
    sections: [
      {
        id: 'definition',
        title: 'Definition',
        beginner: ['An interval tree stores ranges such as [15, 20], which means "from 15 to 20". It is a binary search tree sorted by where each range starts, and every node also remembers the furthest end point found anywhere below it.'],
        technical: [
          'An interval tree here is an augmented binary search tree. Each node holds an interval [low, high], is keyed on low, and stores max, the largest high endpoint in the subtree rooted at that node.',
          'It is not a segment tree, which is built over a fixed set of elementary segments, and not a centered interval tree, which splits intervals around a chosen midpoint.',
        ],
        figure: () => ({ caption: 'Six intervals. The number under each node is its max.', trees: [{ label: '', tree: buildTree('interval', CLASSIC), meta: true }] }),
      },
      {
        id: 'purpose',
        title: 'Purpose',
        beginner: ['Suppose a meeting room has 1,000 bookings and someone asks for 2 pm to 3 pm. Checking all 1,000 is slow. An interval tree finds a clash by looking at only a few of them.'],
        technical: ['It supports insertion, deletion and overlap queries on a changing set of closed intervals. A single overlap query follows one root-to-leaf path, instead of the Θ(n) scan that an unsorted list needs.'],
      },
      {
        id: 'structure',
        title: 'Structure',
        beginner: ['Each node holds:', '- the interval, like [10, 30]', '- max, the furthest end point in this node and everything below it', '- a left child and a right child'],
        technical: ['Node fields: low (the key), high, max, left, right, parent.', 'max(x) = max(high(x), max(left(x)), max(right(x))), where a NIL child contributes -∞.', 'Intervals with equal low are ordered by high, so the order is total and exact search is well defined.'],
      },
      {
        id: 'properties',
        title: 'Properties',
        beginner: ['- Ranges that start earlier are on the left. Ranges that start later are on the right.', '- max is never smaller than the max of a child.', '- Two ranges overlap when each one starts before (or exactly when) the other ends.'],
        technical: [
          '- BST order on (low, high).',
          '- max(x) is the maximum high endpoint over the whole subtree of x.',
          '- Overlap test for closed intervals: i.low ≤ q.high and q.low ≤ i.high. Touching endpoints count as overlap.',
          '- There is no balance property, so the height h satisfies ⌈log₂(n + 1)⌉ ≤ h ≤ n.',
        ],
      },
      {
        id: 'how',
        title: 'How it works',
        beginner: ['The max value lets us skip whole branches. If the question is about 25 and later, and a branch has max 20, then everything in that branch ends by 20. Nothing there can overlap, so we do not look at it at all.'],
        technical: [
          'Two facts allow pruning for a query q. If max(left(x)) < q.low, every interval in the left subtree ends before q starts. If low(x) > q.high, every interval in the right subtree starts after q ends.',
          'When searching for a single overlap, we go left if max(left(x)) ≥ q.low. If the left subtree then has no overlap, the interval that gives max(left(x)) must start after q.high, so every interval to the right starts after q.high too. One path is therefore enough.',
        ],
        figure: () => {
          const tree = buildTree('interval', CLASSIC);
          const t = runOperation(tree, 'findAll', iv(32, 35));
          return { caption: 'All overlaps with [32, 35]. Faded nodes were skipped because their max is too small.', trees: [{ label: '', tree, roles: t.steps.at(-1)!.roles, meta: true }] };
        },
      },
      {
        id: 'insert',
        title: 'Insertion',
        beginner: ['Start at the root. If the new range starts earlier, go left, otherwise go right. Put it in the first empty place. Then walk back up and raise max wherever the new range reaches further.'],
        technical: ['Perform an ordinary BST insertion on low, set max(new) = high(new), then recompute max on every ancestor. Cost: O(h).'],
        code: ['insert'],
      },
      {
        id: 'delete',
        title: 'Deletion',
        beginner: [...APPLY_DELETE, 'Then walk back up and recompute max, because the deleted range may have been the one that reached furthest.'],
        technical: ['Perform an ordinary BST deletion. The lowest node whose subtree changed is the parent of the removed position, or the successor itself if it was the right child of the deleted node. Recompute max from there up to the root. Cost: O(h).'],
        code: ['delete'],
      },
      {
        id: 'search',
        title: 'Searching and overlap queries',
        beginner: ['There are three kinds of search:', '- Find this exact range.', '- Find any one range that overlaps mine. We can stop at the first hit.', '- Find every range that overlaps mine. We may need to look on both sides, but still skip branches using max.'],
        technical: ['Exact search and single-overlap search each follow one path: O(h).', 'Reporting all k overlaps visits O(min(n, (k + 1) · h)) nodes, because at most one explored branch at each level can turn out to contain no result.'],
        code: ['findOverlap', 'findAll'],
      },
      {
        id: 'time',
        title: 'Time complexity',
        beginner: ['If the tree is bushy, operations are fast, around log n steps. If ranges arrive already sorted, this tree becomes one long chain and operations take up to n steps. It does not rebalance itself.'],
        technical: ['- Insert, delete, exact search, single overlap: O(h).', '- All overlaps: O(min(n, (k + 1) · h)).', '- h is O(log n) on average for random insertion order, and n in the worst case.', 'Adding the same max field to a Red-Black or AVL tree guarantees h = O(log n), because max can be repaired in O(1) during each rotation.'],
        figure: () => ({
          caption: 'The same four intervals inserted in two different orders.',
          trees: [
            { label: 'Mixed order', tree: buildTree('interval', [iv(7, 12), iv(1, 6), iv(10, 15), iv(4, 9)]) },
            { label: 'Sorted order', tree: buildTree('interval', [iv(1, 6), iv(4, 9), iv(7, 12), iv(10, 15)]) },
          ],
        }),
      },
      { id: 'space', title: 'Space complexity', beginner: ['One node for each range, so the space grows in step with the number of ranges.'], technical: ['O(n) for the nodes. Iterative operations with parent links use O(1) extra space. The recursive all-overlaps query uses O(h) stack space.'] },
      {
        id: 'tradeoffs',
        title: 'Advantages and disadvantages',
        beginner: ['Good:', '- Finds overlaps without checking everything.', '- Ranges can be added and removed at any time.', 'Not so good:', '- Needs an extra max value that must be kept correct.', '- This simple version can become a slow chain.'],
        technical: ['Advantages:', '- Fully dynamic, unlike a static segment tree.', '- Linear space, with one extra field per node.', 'Disadvantages:', '- No worst-case logarithmic bound unless it is built on a balanced tree.', '- One-dimensional. Rectangles need range trees, R-trees or similar.'],
      },
      { id: 'uses', title: 'Real-world applications', beginner: ['- Calendar apps that warn about clashing meetings', '- Finding genes that overlap a region of DNA', '- Finding which song or subtitle is active at a given moment'], technical: ['- Scheduling and reservation conflict detection', '- Genomic range overlap queries', '- Operating systems: the Linux kernel includes an interval tree built on its augmented red-black tree', '- Sweep-line algorithms in computational geometry'] },
    ],
    terms: [
      ['Augmented BST', 'a binary search tree with extra information stored in each node'],
      ['max attribute', 'the largest high endpoint in the subtree of a node'],
      ['Overlap condition', 'i.low ≤ q.high and q.low ≤ i.high'],
      ['Pruning', 'skipping a subtree that cannot contain an answer'],
      ['O(h)', 'the cost of insert, delete and single search, where h is the height'],
    ],
  },

  avl: {
    intro: 'A search tree that checks its own balance after every change and fixes it with rotations.',
    sections: [
      {
        id: 'definition',
        title: 'Definition',
        beginner: ['An AVL tree is a binary search tree that never lets one side get much taller than the other. At every node, the heights of the left and right sides may differ by at most 1.'],
        technical: ['An AVL tree is a self-balancing binary search tree in which, for every node x, |height(left(x)) - height(right(x))| ≤ 1. It is named after Adelson-Velsky and Landis, who published it in 1962.'],
        figure: () => ({ caption: 'An AVL tree with the height (h) and balance factor (bf) of each node.', trees: [{ label: '', tree: buildTree('avl', [30, 20, 40, 10, 25, 50]), meta: true }] }),
      },
      { id: 'purpose', title: 'Purpose', beginner: ['A plain search tree can turn into a long chain if the keys arrive in sorted order. Searching a chain is slow. An AVL tree repairs itself after every change, so it always stays short and quick to search.'], technical: ['It guarantees O(log n) search, insertion and deletion in the worst case, where a plain BST degrades to O(n). Its strict balance makes it especially good when searches are far more common than updates.'] },
      {
        id: 'structure',
        title: 'Structure',
        beginner: ['Each node holds:', '- a key', '- its height, where a leaf has height 1', '- its balance factor, which is left height minus right height'],
        technical: ['height(NIL) = 0 and height(x) = 1 + max(height(left(x)), height(right(x))).', 'BF(x) = height(left(x)) - height(right(x)).', 'Some books use height(leaf) = 0. The balance factors are the same with either convention.'],
      },
      {
        id: 'properties',
        title: 'Properties',
        beginner: ['- Smaller keys are on the left and larger keys are on the right.', '- The balance factor of every node is -1, 0 or +1.', '- A positive balance factor means the left side is taller. A negative one means the right side is taller.'],
        technical: ['- BST order.', '- BF(x) ∈ {-1, 0, +1} for every node x.', '- The fewest nodes an AVL tree of height h can have follows N(h) = 1 + N(h - 1) + N(h - 2), like the Fibonacci numbers. This gives h < 1.4405 log₂(n + 2).'],
      },
      {
        id: 'how',
        title: 'How it works: the four rotations',
        beginner: [
          'A rotation lifts one node up and pushes its parent down, without changing the left-to-right order. Look at the path from the unbalanced node towards the tall side:',
          '- Left, left (LL): one right rotation.',
          '- Right, right (RR): one left rotation.',
          '- Left, right (LR): the path bends, so rotate left first, then right.',
          '- Right, left (RL): rotate right first, then left.',
        ],
        technical: [
          'Let z be the lowest node with |BF| = 2 and y its taller child.',
          '- BF(z) = +2, BF(y) ≥ 0: LL, rotate right at z.',
          '- BF(z) = +2, BF(y) = -1: LR, rotate left at y, then right at z.',
          '- BF(z) = -2, BF(y) ≤ 0: RR, rotate left at z.',
          '- BF(z) = -2, BF(y) = +1: RL, rotate right at y, then left at z.',
          'BF(y) = 0 can only happen during deletion, and a single rotation is correct there.',
        ],
        figure: () => beforeAfter('avl', [30, 10, 40, 5, 20], 'insert', 25, 'An LR case: 30 leans left, but its child 10 leans right. Two rotations lift 20 to the top.'),
      },
      {
        id: 'insert',
        title: 'Insertion',
        beginner: ['Insert the key like in any search tree. Then walk back up towards the root, updating heights. At the first node whose balance factor becomes +2 or -2, do the matching rotation. After that one fix, the whole tree is balanced.'],
        technical: ['Insert as in a BST, then retrace towards the root while recomputing height and BF. A single or double rotation at the first unbalanced ancestor restores that subtree to its height before the insertion, so at most one rebalancing step is needed. Retracing also stops when a height does not change.'],
        code: ['insert'],
      },
      {
        id: 'delete',
        title: 'Deletion',
        beginner: [...APPLY_DELETE, 'Then walk up and fix the balance. Unlike insertion, one fix may not be enough. Fixing a lower node can make that branch shorter, which can unbalance a node above it.'],
        technical: ['Delete as in a BST, then retrace from the parent of the removed position. A rotation can reduce the height of the subtree by 1, so the imbalance can move upwards and up to O(log n) rebalancing steps may be needed. Stop as soon as the height of a subtree equals its height before the deletion.'],
        figure: () => beforeAfter('avl', [8, 5, 11, 3, 7, 10, 12, 2, 4, 6, 9, 1], 'delete', 12, 'Deleting 12 needs two rotations: one at 11, and then one at the root.'),
        code: ['delete'],
      },
      { id: 'search', title: 'Searching', beginner: ['Compare with the node. Smaller, go left. Larger, go right. Because the tree is short, you reach the answer quickly. Searching never changes the tree.'], technical: ['Identical to BST search, with at most h comparisons, where h ≤ 1.44 log₂ n approximately.'], code: ['search'] },
      { id: 'time', title: 'Time complexity', beginner: ['Searching, inserting and deleting all take about log n steps. With a million keys, that is at most about 28 levels.'], technical: ['- Search: O(log n).', '- Insertion: O(log n), with at most one single or double rotation.', '- Deletion: O(log n), with up to O(log n) rotations.', '- Traversal: Θ(n).'] },
      { id: 'space', title: 'Space complexity', beginner: ['One node for each key, plus a small number stored for its height.'], technical: ['O(n) for the nodes. Only the balance factor is essential, which fits in 2 bits per node. This site stores both height and BF for clarity.'] },
      {
        id: 'tradeoffs',
        title: 'Advantages and disadvantages',
        beginner: ['Good:', '- Very short, so searching is fast.', '- Never becomes a chain.', 'Not so good:', '- More rotations when keys are added and removed often.', '- A little harder to program than a plain search tree.'],
        technical: ['Advantages:', '- Tighter height bound than a Red-Black tree (1.44 log₂ n against 2 log₂ n).', '- Worst-case guarantees, not only average ones.', 'Disadvantages:', '- Deletion may rotate O(log n) times, while a Red-Black tree needs at most 3 rotations.', '- Heights or balance factors must be stored and maintained.'],
      },
      { id: 'uses', title: 'Real-world applications', beginner: ['- Dictionaries and lookup tables that are read much more often than they are changed', '- In-memory indexes'], technical: ['- Read-heavy ordered maps and in-memory indexes', '- The ZFS file system uses AVL trees for several of its in-memory structures'] },
    ],
    terms: [
      ['Height-balanced BST', 'the heights of the two subtrees of every node differ by at most 1'],
      ['Balance factor', 'height of left subtree minus height of right subtree'],
      ['Single rotation', 'used for the LL and RR cases'],
      ['Double rotation', 'used for the LR and RL cases'],
      ['O(log n)', 'worst-case cost of search, insert and delete'],
    ],
  },

  rb: {
    intro: 'A search tree that stays balanced by following five rules about red and black nodes.',
    sections: [
      {
        id: 'definition',
        title: 'Definition',
        beginner: ['A Red-Black tree is a binary search tree in which every node is painted red or black. Five colouring rules make sure that no path from the root is more than twice as long as any other.'],
        technical: ['A Red-Black tree is a self-balancing binary search tree that stores one extra bit per node, its colour, and satisfies the five Red-Black properties. They imply a height of at most 2 log₂(n + 1).'],
        figure: () => ({ caption: 'A Red-Black tree with its NIL leaves. Every path from the root to a NIL passes the same number of black nodes.', trees: [{ label: '', tree: buildTree('rb', [20, 10, 30, 5, 15]), showNil: true }] }),
      },
      { id: 'purpose', title: 'Purpose', beginner: ['Like an AVL tree, it prevents the slow chain shape. Its rules are more relaxed, so the tree can be a bit taller, but it needs fewer rotations when keys are added or removed.'], technical: ['It guarantees O(log n) dictionary operations in the worst case with O(1) rotations per update, which suits workloads with many insertions and deletions.'] },
      {
        id: 'structure',
        title: 'Structure',
        beginner: ['Each node holds:', '- a key', '- a colour, red or black', '- links to its parent, left child and right child', 'Every empty link is treated as a black leaf called NIL.'],
        technical: ['Node fields: key, colour, left, right, parent. NIL leaves are black and hold no key.', 'The black height bh(x) is the number of black nodes on any path from x down to a NIL, not counting x itself.'],
      },
      {
        id: 'properties',
        title: 'The five properties',
        beginner: ['# Every node is red or black.', '# The root is black.', '# Every NIL leaf is black.', '# A red node never has a red child.', '# From any node, every path down to a NIL passes the same number of black nodes.'],
        technical: [
          '# Every node is either red or black.',
          '# The root is black.',
          '# Every leaf (NIL) is black.',
          '# If a node is red, both of its children are black.',
          '# For each node, all simple paths to descendant leaves contain the same number of black nodes.',
          'A subtree rooted at x has at least 2^bh(x) - 1 internal nodes, and property 4 gives bh(root) ≥ h / 2. So n ≥ 2^(h/2) - 1, which means h ≤ 2 log₂(n + 1).',
        ],
      },
      {
        id: 'how',
        title: 'How it works',
        beginner: ['A change can break a rule. The tree repairs it in two ways:', '- Recolour: change some nodes between red and black.', '- Rotate: move nodes without changing their left-to-right order.', 'Recolouring is tried first when possible because it is cheaper. Rotations finish the job.'],
        technical: ['Each fix-up loop keeps every property except one, at one known position. Recolouring moves that violation two levels up (insertion) or one level up (deletion). Rotation cases end the loop, or lead to a case that does.'],
      },
      {
        id: 'insert',
        title: 'Insertion',
        beginner: [
          'Insert the new node and paint it red. Red is safer, because it does not change the number of black nodes on any path. The only possible problem is a red node with a red parent. Then look at the uncle:',
          '- Uncle is red: make parent and uncle black, and grandparent red. Then check the grandparent.',
          '- Uncle is black and the path bends: rotate the parent to make it straight.',
          '- Uncle is black and the path is straight: recolour parent and grandparent, then rotate the grandparent.',
          'Finally, paint the root black.',
        ],
        technical: ['Insert z red. Only property 2 or 4 can fail. While the parent of z is red:', '- Case 1, uncle red: recolour and move z to the grandparent.', '- Case 2, uncle black, z an inner child: rotate at the parent, which leads to case 3.', '- Case 3, uncle black, z an outer child: recolour, rotate at the grandparent, and stop.', 'At most 2 rotations are performed.'],
        figure: () => beforeAfter('rb', [20, 10, 30, 5], 'insert', 7, 'Inserting 7 under the red node 5. The uncle is a black NIL and the path bends, so two rotations are used.'),
        code: ['insert'],
      },
      {
        id: 'delete',
        title: 'Deletion',
        beginner: [
          ...APPLY_DELETE,
          'If the colour that disappeared was red, we are done. If it was black, one path is now short of a black node. We call that place double black, meaning it owes one black. Look at the sibling:',
          '- Case 1, sibling is red: recolour and rotate to get a black sibling.',
          '- Case 2, sibling and both its children are black: paint the sibling red and move the problem up.',
          '- Case 3, only the near child of the sibling is red: rotate it into the far position.',
          '- Case 4, the far child of the sibling is red: recolour, rotate once, and finish.',
        ],
        technical: [
          'Let y be the node that is removed or moved, and x the node that takes the place of y. If y was originally black, x carries an extra black. While x is not the root and is black, with sibling w:',
          '- Case 1, w red: swap the colours of w and the parent, rotate at the parent towards x. This leads to case 2, 3 or 4.',
          '- Case 2, w black with two black children: w becomes red, and x becomes the parent.',
          '- Case 3, w black, near child red, far child black: swap the colours of w and the near child, rotate at w away from x. This leads to case 4.',
          '- Case 4, w black, far child red: w takes the colour of the parent, the parent and the far child become black, rotate at the parent towards x, and stop.',
          'Finally, x becomes black. At most 3 rotations are performed.',
        ],
        figure: () => beforeAfter('rb', [25, 30, 80, 50], 'delete', 25, 'Deleting the black leaf 25 leaves its side one black node short. Cases 3 and 4 repair it.'),
        code: ['delete'],
      },
      { id: 'search', title: 'Searching', beginner: ['Exactly like any binary search tree. Smaller goes left, larger goes right. The colours are ignored.'], technical: ['Identical to BST search, with at most h ≤ 2 log₂(n + 1) comparisons.'], code: ['search'] },
      { id: 'time', title: 'Time complexity', beginner: ['Searching, inserting and deleting all take about log n steps, even in the worst case.'], technical: ['- Search: O(log n).', '- Insertion: O(log n), with at most 2 rotations.', '- Deletion: O(log n), with at most 3 rotations.', '- Recolouring is O(log n) per update in the worst case, and O(1) amortised.'] },
      { id: 'space', title: 'Space complexity', beginner: ['One node for each key, plus one colour.'], technical: ['O(n) for the nodes, plus 1 bit per node for the colour. All NIL leaves can share a single sentinel node.'] },
      {
        id: 'tradeoffs',
        title: 'Advantages and disadvantages',
        beginner: ['Good:', '- Few rotations, so adding and removing is quick.', '- Never becomes a chain.', 'Not so good:', '- Can be taller than an AVL tree, so searches may take slightly longer.', '- Deletion has many cases to learn.'],
        technical: ['Advantages:', '- O(1) rotations per update, which helps when rotations are expensive, for example with augmented data.', '- Only one bit of balance information.', 'Disadvantages:', '- Weaker height bound than AVL.', '- Deletion is intricate and easy to get wrong.'],
      },
      { id: 'uses', title: 'Real-world applications', beginner: ['- TreeMap and TreeSet in Java', '- map and set in most C++ libraries', '- Task scheduling in Linux'], technical: ['- java.util.TreeMap and TreeSet', '- std::map and std::set in the common C++ standard libraries', '- The Linux kernel rbtree, used by the process scheduler and epoll', '- Balanced buckets in java.util.HashMap when many keys collide'] },
    ],
    terms: [
      ['Black height', 'number of black nodes on any path from a node down to NIL, not counting the node itself'],
      ['Red-red violation', 'a red node with a red child, which breaks property 4'],
      ['Uncle', 'the sibling of the parent. Its colour decides the insertion case'],
      ['Double black', 'a node that carries an extra black after a black node was deleted'],
      ['Height ≤ 2 log₂(n + 1)', 'the bound that gives O(log n) operations'],
    ],
  },
};
