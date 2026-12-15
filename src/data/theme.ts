import type { Role, TreeKind } from '@/types';

export const KINDS: readonly TreeKind[] = ['interval', 'avl', 'rb'];

export const TREE_INFO: Record<TreeKind, { name: string; path: string; learn: string; accent: string; deep: string; line: string }> = {
  interval: {
    name: 'Interval tree',
    path: '/interval',
    learn: '/learn/interval',
    accent: '#38c6f4',
    deep: '#0f69ab',
    line: 'Find every booking, event or range that overlaps another, without checking them all.',
  },
  avl: {
    name: 'AVL tree',
    path: '/avl',
    learn: '/learn/avl',
    accent: '#a98bff',
    deep: '#5a3bd0',
    line: 'Watch a tree measure itself after every change, and rotate the moment it leans too far.',
  },
  rb: {
    name: 'Red-Black tree',
    path: '/red-black',
    learn: '/learn/red-black',
    accent: '#ff5468',
    deep: '#c81e3a',
    line: 'Five colour rules keep the tree balanced. Break one and see exactly how it is repaired.',
  },
};

export const kindFromSlug = (slug: string | undefined): TreeKind | null =>
  slug === 'interval' ? 'interval' : slug === 'avl' ? 'avl' : slug === 'red-black' ? 'rb' : null;

/** Highlight colour and the tag shown beside a node for each role. */
export const ROLES: Record<Role, { color: string; tag: string }> = {
  current: { color: '#ffd166', tag: 'current' },
  new: { color: '#5be49b', tag: 'new' },
  found: { color: '#5be49b', tag: '' },
  match: { color: '#5be49b', tag: '' },
  removed: { color: '#ff8a5c', tag: 'delete' },
  replacement: { color: '#5be49b', tag: 'replacement' },
  updated: { color: '#8fd3ff', tag: 'updated' },
  unbalanced: { color: '#ff8a5c', tag: 'unbalanced' },
  child: { color: '#ffd166', tag: 'child' },
  grandchild: { color: '#8fd3ff', tag: 'grandchild' },
  parent: { color: '#8fd3ff', tag: 'parent' },
  uncle: { color: '#d9a7ff', tag: 'uncle' },
  grandparent: { color: '#ffb37a', tag: 'grandparent' },
  sibling: { color: '#d9a7ff', tag: 'sibling' },
  nephew: { color: '#ffb37a', tag: 'red nephew' },
  doubleBlack: { color: '#ffffff', tag: 'double black' },
  violation: { color: '#ff8a5c', tag: 'problem' },
  pruned: { color: '#4a5678', tag: '' },
};

export const SCENE = {
  edge: '#5d6b94',
  rbRed: '#e0233f',
  rbBlack: '#10141f',
  rbBlackRim: '#8c9abf',
};
