/** Shared types. Nothing in this file depends on React or Three.js. */

export type TreeKind = 'interval' | 'avl' | 'rb';
export type Side = 'left' | 'right';
export type RbColor = 'red' | 'black';
export type NodeId = number;

/**
 * One node as the algorithms store it. Children and parent are ids, not object
 * references, so a whole tree can be copied cheaply and kept immutable.
 */
export interface TreeNode {
  id: NodeId;
  /** BST key. For interval trees this is the low endpoint. */
  key: number;
  left: NodeId | null;
  right: NodeId | null;
  parent: NodeId | null;
  /** Interval tree: high endpoint. */
  high?: number;
  /** Interval tree: largest high endpoint in this subtree. */
  max?: number;
  /** AVL: stored height (a leaf has height 1, NIL has height 0). */
  height?: number;
  /** AVL: height(left) - height(right). */
  bf?: number;
  /** Red-Black: node colour. */
  color?: RbColor;
}

/** An immutable picture of a whole tree at one moment. */
export interface Snapshot {
  kind: TreeKind;
  root: NodeId | null;
  nodes: Readonly<Record<NodeId, Readonly<TreeNode>>>;
  /** Ids are never reused, which keeps 3D animations attached to the right node. */
  nextId: number;
}

export interface Interval {
  low: number;
  high: number;
}

/** The part a node plays in the current step. Drives highlight colour and tag. */
export type Role =
  | 'current'
  | 'new'
  | 'found'
  | 'match'
  | 'removed'
  | 'replacement'
  | 'updated'
  | 'unbalanced'
  | 'child'
  | 'grandchild'
  | 'parent'
  | 'uncle'
  | 'grandparent'
  | 'sibling'
  | 'nephew'
  | 'doubleBlack'
  | 'violation'
  | 'pruned';

export type RotationCase = 'LL' | 'RR' | 'LR' | 'RL';

/** A NIL or real node carrying an extra unit of blackness during RB deletion. */
export interface DoubleBlack {
  id: NodeId | null;
  parent: NodeId | null;
  side: Side;
}

export interface Condition {
  text: string;
  holds: boolean;
}

export interface Step {
  tree: Snapshot;
  title: string;
  explain: string;
  roles: Readonly<Record<NodeId, Role>>;
  current: NodeId | null;
  /** Labels of nodes examined so far, in order. */
  visited: readonly string[];
  condition?: Condition;
  changes: readonly string[];
  /** Matches tagged lines in data/pseudocode.ts. */
  tag?: string;
  /** Running output, e.g. a traversal sequence or the overlaps found so far. */
  output?: readonly string[];
  doubleBlack?: DoubleBlack;
  /** Present on rotation steps so the panel can show before and after. */
  rotation?: { before: Snapshot; after: Snapshot; label: string };
}

export type OperationId =
  | 'insert'
  | 'delete'
  | 'search'
  | 'findOverlap'
  | 'findAll'
  | 'showMax'
  | 'inorder'
  | 'preorder'
  | 'postorder';

/** Everything one operation did, start to finish. */
export interface Trace {
  kind: TreeKind;
  op: OperationId;
  label: string;
  steps: readonly Step[];
  result: string;
  ok: boolean;
  final: Snapshot;
  query?: Interval;
  /** Rotation cases applied, in order. */
  rotations: readonly RotationCase[];
  /** Result values, e.g. traversal sequence or the overlapping intervals. */
  output: readonly string[];
}

export interface Check {
  name: string;
  ok: boolean;
  detail: string;
  nodes: readonly NodeId[];
}
