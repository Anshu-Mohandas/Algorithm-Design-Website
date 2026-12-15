import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import type { NodeId, Role, Snapshot, Step, TreeNode } from '@/types';
import { inorderIds, nodeLabel } from '@/algorithms/core';
import { TREE_INFO } from '@/data/theme';
import { GAPS, layoutTree, type Layout } from '@/visualization/TreeLayout';
import { CameraControls, type CameraCommand } from '@/visualization/CameraControls';
import { SceneSetup } from '@/visualization/SceneSetup';
import { MotionContext, useMotionStore, useRenderLoop, type MotionStore } from '@/visualization/AnimationController';
import { useFontEpoch } from '@/visualization/labelTexture';
import { NilMarker3D, TreeNode3D } from './TreeNode3D';
import { TreeEdge3D } from './TreeEdge3D';

export interface TreeCanvasProps {
  tree: Snapshot;
  step?: Step | null;
  /** Extra highlights that win over the step's own, e.g. validation problems. */
  overrides?: Readonly<Record<NodeId, Role>> | null;
  selected?: NodeId | null;
  onSelect?: (id: NodeId | null) => void;
  showNil?: boolean;
  speed?: number;
  command?: CameraCommand;
  drift?: boolean;
  interactive?: boolean;
  offsetX?: number;
  grid?: boolean;
}

const START: CameraCommand = { type: 'reset', id: 0 };

interface Ghost {
  node: Readonly<TreeNode>;
  at: [number, number, number];
}

/** Nodes that have just left the tree shrink away instead of vanishing. */
function useGhosts(tree: Snapshot, layout: Layout): Ghost[] {
  const previous = useRef<{ tree: Snapshot; layout: Layout }>({ tree, layout });
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  useEffect(() => {
    const before = previous.current;
    previous.current = { tree, layout };
    if (before.tree === tree) return;
    const gone = Object.values(before.tree.nodes).filter((n) => !tree.nodes[n.id]);
    setGhosts(
      gone.map((node) => {
        const p = before.layout.nodes.get(node.id)!;
        return { node, at: [p.x, p.y, p.z] };
      }),
    );
    if (gone.length === 0) return;
    const timer = setTimeout(() => setGhosts([]), 600);
    return () => clearTimeout(timer);
  }, [tree, layout]);
  return ghosts.filter((g) => !tree.nodes[g.node.id]);
}

function TreeScene(props: TreeCanvasProps & { layout: Layout; motion: MotionStore }) {
  const { tree, step, overrides, selected = null, onSelect, speed = 1, command = START, drift, interactive = true, offsetX, grid, layout, motion } = props;
  const epoch = useFontEpoch();
  const signal = useMemo(() => ({}), [tree, step, overrides, selected, layout, epoch, command]); // eslint-disable-line react-hooks/exhaustive-deps
  useRenderLoop(motion, signal, speed);
  const ghosts = useGhosts(tree, layout);
  const accent = TREE_INFO[tree.kind].accent;
  const visited = useMemo(() => new Set(step?.visited), [step]);

  // Forget positions of nodes that are no longer drawn.
  useEffect(() => {
    const keep = new Set([...layout.nodes.keys()].map(String).concat(layout.nils.map((n) => n.id), ghosts.map((g) => String(g.node.id))));
    for (const k of motion.positions.keys()) if (!keep.has(k)) motion.positions.delete(k);
  }, [layout, ghosts, motion]);

  const at = (id: NodeId): [number, number, number] => {
    const p = layout.nodes.get(id)!;
    return [p.x, p.y, p.z];
  };
  const roleOf = (id: NodeId): Role | undefined => overrides?.[id] ?? step?.roles[id];
  const onPath = (n: Readonly<TreeNode>) => visited.has(nodeLabel(n));
  const nodes = Object.values(tree.nodes);

  return (
    <MotionContext.Provider value={motion}>
      <SceneSetup floorY={layout.bounds.minY - 1.7} accent={accent} grid={grid} />
      <CameraControls bounds={layout.bounds} command={command} drift={drift} interactive={interactive} offsetX={offsetX} />
      {nodes.map((n) => (
        <TreeNode3D
          key={n.id}
          node={n}
          kind={tree.kind}
          target={at(n.id)}
          origin={n.parent !== null ? at(n.parent) : at(n.id)}
          role={roleOf(n.id)}
          selected={selected === n.id}
          visited={onPath(n) && !overrides}
          leaving={false}
          epoch={epoch}
          onSelect={onSelect}
        />
      ))}
      {ghosts.map((g) => (
        <TreeNode3D key={g.node.id} node={g.node} kind={tree.kind} target={g.at} origin={g.at} role="removed" selected={false} visited={false} leaving epoch={epoch} />
      ))}
      {nodes
        .filter((n) => n.parent !== null)
        .map((n) => (
          <TreeEdge3D
            key={n.id}
            parent={String(n.parent)}
            child={String(n.id)}
            accent={accent}
            active={!overrides && onPath(n) && onPath(tree.nodes[n.parent!])}
            faded={roleOf(n.id) === 'pruned'}
          />
        ))}
      {layout.nils.map((n) => (
        <NilMarker3D
          key={n.id}
          id={n.id}
          target={[n.x, n.y, n.z]}
          origin={at(n.parent)}
          epoch={epoch}
          doubled={step?.doubleBlack?.id === null && step.doubleBlack.parent === n.parent && step.doubleBlack.side === n.side}
        />
      ))}
      {layout.nils.map((n) => (
        <TreeEdge3D key={`e-${n.id}`} parent={String(n.parent)} child={n.id} accent={accent} active={false} faded thin />
      ))}
    </MotionContext.Provider>
  );
}

export default function TreeCanvas3D(props: TreeCanvasProps) {
  const { tree, step, showNil = false } = props;
  const motion = useMotionStore();
  const doubleBlack = step?.doubleBlack;
  const layout = useMemo(() => {
    const opts = { ...GAPS[tree.kind], showNil, doubleBlack };
    const { minX, maxX, minY } = layoutTree(tree, opts).bounds;
    // Wide, shallow trees get taller levels, so they fill the view better.
    const stretch = Math.min(2, Math.max(1, (maxX - minX) / Math.max(1, -minY) / 1.7));
    return layoutTree(tree, { ...opts, gapY: opts.gapY * stretch });
  }, [tree, showNil, doubleBlack]);
  const summary = useMemo(() => {
    const ids = inorderIds(tree);
    return ids.length === 0
      ? 'The tree is empty.'
      : `3D view of the tree. Root ${nodeLabel(tree.nodes[tree.root!])}. Left to right: ${ids.map((i) => nodeLabel(tree.nodes[i])).join(', ')}.`;
  }, [tree]);

  return (
    <div role="img" aria-label={summary} className="absolute inset-0">
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        camera={{ fov: 38, near: 0.1, far: 300, position: [2, 1, 16] }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        onPointerMissed={() => props.onSelect?.(null)}
      >
        <TreeScene {...props} layout={layout} motion={motion} />
      </Canvas>
    </div>
  );
}
