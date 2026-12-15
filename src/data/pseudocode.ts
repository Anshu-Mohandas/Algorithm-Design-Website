/**
 * Pseudocode shown beside the animation. A step's `tag` highlights the lines
 * that carry the same tag, so code and scene never drift apart.
 */
import type { OperationId, TreeKind } from '@/types';

export interface CodeLine {
  text: string;
  tags?: readonly string[];
}

const L = (text: string, ...tags: string[]): CodeLine => ({ text, tags });

const search = (key: string): CodeLine[] => [
  L(`search(node, ${key})`),
  L('  while node ≠ NIL'),
  L(`    if ${key} = node.key: return node`, 'equal'),
  L(`    if ${key} < node.key: node = node.left`, 'goLeft'),
  L('    else: node = node.right', 'goRight'),
  L('  return "not found"', 'nil'),
];

const descent = (name: string): CodeLine[] => [
  L(name),
  L('  walk down from the root:'),
  L('    if key < node.key: go left', 'goLeft'),
  L('    if key > node.key: go right', 'goRight'),
  L('    if key = node.key: stop, already stored', 'equal'),
];

const cut: CodeLine[] = [
  L('delete(key)'),
  L('  walk down from the root:'),
  L('    if key < node.key: go left', 'goLeft'),
  L('    if key > node.key: go right', 'goRight'),
  L('    if key = node.key: z = node, stop', 'equal'),
  L('  if z was not found: return', 'missing'),
  L('  if z has 0 or 1 child: lift the child into z', 'zeroOne'),
  L('  else: y = smallest node in z.right', 'successor'),
  L('        move y into the place of z', 'replace'),
];

const rotations: CodeLine[] = [
  L('    if BF = +2 and BF(left) ≥ 0: rotate right (LL)', 'LL'),
  L('    if BF = +2 and BF(left) < 0: rotate left child left, then rotate right (LR)', 'LR'),
  L('    if BF = -2 and BF(right) ≤ 0: rotate left (RR)', 'RR'),
  L('    if BF = -2 and BF(right) > 0: rotate right child right, then rotate left (RL)', 'RL'),
  L('    if height did not change: stop', 'stop'),
];

const traversal = (name: string, lines: string[]): CodeLine[] => [
  L(`${name}(node)`),
  L('  if node = NIL: return', 'nil'),
  ...lines.map((x) => (x === 'visit' ? L('  visit(node)', 'visit') : L(`  ${name}(node.${x})`))),
];

const TRAVERSE: Pick<Record<OperationId, CodeLine[]>, 'inorder' | 'preorder' | 'postorder'> = {
  inorder: traversal('inorder', ['left', 'visit', 'right']),
  preorder: traversal('preorder', ['visit', 'left', 'right']),
  postorder: traversal('postorder', ['left', 'right', 'visit']),
};

export const PSEUDOCODE: Record<TreeKind, Partial<Record<OperationId, readonly CodeLine[]>>> = {
  avl: {
    insert: [
      ...descent('insert(key)'),
      L('  attach a new leaf: height 1, BF 0', 'attach'),
      L('  for each node from its parent up to the root:'),
      L('    height = 1 + max(h(left), h(right))', 'update'),
      L('    BF = h(left) - h(right)', 'update'),
      ...rotations,
    ],
    delete: [
      ...cut,
      L('  for each node from the cut up to the root:'),
      L('    height = 1 + max(h(left), h(right))', 'update'),
      L('    BF = h(left) - h(right)', 'update'),
      ...rotations,
    ],
    search: search('key'),
    ...TRAVERSE,
  },
  rb: {
    insert: [
      ...descent('insert(key)'),
      L('  attach z as a new RED leaf', 'attach'),
      L('  while z.parent is RED:', 'loop'),
      L('    if uncle is RED:', 'case1'),
      L('      parent, uncle = BLACK; grandparent = RED', 'case1'),
      L('      z = grandparent, and repeat', 'case1'),
      L('    else:'),
      L('      if the path bends: rotate parent outward', 'case2'),
      L('      parent = BLACK; grandparent = RED', 'case3'),
      L('      rotate grandparent the other way; stop', 'case3'),
      L('  root = BLACK', 'root'),
    ],
    delete: [
      ...cut,
      L('        y takes the colour of z', 'replace'),
      L('  if the lost colour was BLACK, x is double black:', 'fixup'),
      L('  while x ≠ root and x is BLACK: (w = sibling)', 'fixup'),
      L('    1: w RED: swap colours of w and parent, rotate', 'case1'),
      L('    2: both children of w BLACK: w = RED, x = parent', 'case2'),
      L('    3: only near child RED: swap its colour with w, rotate w', 'case3'),
      L('    4: far child RED: w takes parent colour, parent and far child = BLACK, rotate; stop', 'case4'),
      L('  x = BLACK', 'done'),
    ],
    search: search('key'),
    ...TRAVERSE,
  },
  interval: {
    insert: [
      L('insert([low, high])'),
      L('  walk down from the root, comparing low:'),
      L('    if low < node.low: go left', 'goLeft'),
      L('    else: go right (ties use high)', 'goRight'),
      L('    if it is the same interval: stop', 'equal'),
      L('  attach a new leaf: max = high', 'attach'),
      L('  for each node from its parent up to the root:'),
      L('    max = largest of node.high, left.max, right.max', 'max'),
    ],
    delete: [
      ...cut.map((l) => ({ ...l, text: l.text.replace('delete(key)', 'delete([low, high])').replace('if key = node.key', 'if it is the same interval').replaceAll('key', 'low') })),
      L('  for each node from the cut up to the root:'),
      L('    max = largest of node.high, left.max, right.max', 'max'),
    ],
    search: [
      L('search(node, [low, high])'),
      L('  while node ≠ NIL'),
      L('    if it is the same interval: return node', 'equal'),
      L('    if low < node.low: node = node.left', 'goLeft'),
      L('    else: node = node.right (ties use high)', 'goRight'),
      L('  return "not found"', 'nil'),
    ],
    findOverlap: [
      L('findOverlap(node, q)'),
      L('  while node ≠ NIL'),
      L('    if node.low ≤ q.high and q.low ≤ node.high:', 'check'),
      L('      return node', 'check'),
      L('    if left exists and left.max ≥ q.low:', 'goLeft'),
      L('      node = node.left', 'goLeft'),
      L('    else: node = node.right', 'goRight'),
      L('  return "no overlap"', 'nil'),
    ],
    findAll: [
      L('findAll(node, q)'),
      L('  if left exists and left.max ≥ q.low:', 'left'),
      L('    findAll(node.left, q)', 'left'),
      L('  if node.low ≤ q.high and q.low ≤ node.high:', 'check'),
      L('    report node', 'check'),
      L('  if right exists and node.low ≤ q.high and right.max ≥ q.low:', 'right'),
      L('    findAll(node.right, q)', 'right'),
      L('  return', 'nil'),
    ],
    showMax: [
      L('computeMax(node)'),
      L('  if node = NIL: return', 'nil'),
      L('  computeMax(node.left)'),
      L('  computeMax(node.right)'),
      L('  max = largest of node.high, left.max, right.max', 'max'),
    ],
    ...TRAVERSE,
  },
};
