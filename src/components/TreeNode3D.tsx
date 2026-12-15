import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Billboard, RoundedBox } from '@react-three/drei';
import { BackSide, Color, MathUtils, Shape, Vector3, type Group, type MeshPhysicalMaterial } from 'three';
import type { Role, TreeKind, TreeNode } from '@/types';
import { nodeLabel } from '@/algorithms/core';
import { ROLES, SCENE, TREE_INFO } from '@/data/theme';
import { makeLabel, type LabelStyle } from '@/visualization/labelTexture';
import { safeDelta, useMotion } from '@/visualization/AnimationController';

export const NODE_RADIUS = 0.56;
const BOX: [number, number, number] = [1.76, 0.88, 0.44];

/** Flat rounded rectangle used as an outline behind box-shaped nodes. */
function plate(w: number, h: number, r: number): Shape {
  const s = new Shape();
  const [x, y] = [w / 2, h / 2];
  s.moveTo(-x + r, -y)
    .lineTo(x - r, -y)
    .quadraticCurveTo(x, -y, x, -y + r)
    .lineTo(x, y - r)
    .quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y)
    .quadraticCurveTo(-x, y, -x, y - r)
    .lineTo(-x, -y + r)
    .quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}
const THIN_PLATE = plate(BOX[0] + 0.1, BOX[1] + 0.1, 0.27);
const THICK_PLATE = plate(BOX[0] + 0.22, BOX[1] + 0.22, 0.32);
const NIL_PLATE = plate(0.9, 0.6, 0.1);
const NIL_DOUBLE_PLATE = plate(1.06, 0.76, 0.14);

/**
 * Holds text in front of a node on the exact line from camera to node. A plain
 * billboard would look off-centre for nodes near the edge of the view.
 */
function FacingLabel({ at, distance, flat = false, children }: { at: Vector3; distance: number; flat?: boolean; children: ReactNode }) {
  const group = useRef<Group>(null);
  useFrame(({ camera }) => {
    const g = group.current;
    if (!g) return;
    g.position.subVectors(camera.position, at).normalize().multiplyScalar(distance);
    // Flat nodes are parallel to the screen. On a sphere the text must be
    // tangent to the surface, or its corners would sink into it.
    if (flat) g.quaternion.copy(camera.quaternion);
    else g.lookAt(camera.position);
  });
  return <group ref={group}>{children}</group>;
}

function Text({
  text,
  style,
  epoch,
  position,
  opacity = 1,
  order = 2,
}: {
  text: string;
  style: LabelStyle;
  epoch: number;
  position: [number, number, number];
  opacity?: number;
  order?: number;
}) {
  const label = makeLabel(text, style, epoch);
  return (
    <mesh position={position} scale={[label.width, label.height, 1]} renderOrder={order} raycast={() => null}>
      <planeGeometry />
      <meshBasicMaterial map={label.texture} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** The small line under a node: AVL height and balance, or interval max. */
function metadata(n: Readonly<TreeNode>): string | null {
  if (n.max !== undefined) return `max ${n.max}`;
  if (n.height !== undefined) return `h ${n.height}  bf ${n.bf! > 0 ? '+' : ''}${n.bf}`;
  return null;
}

interface Props {
  node: Readonly<TreeNode>;
  kind: TreeKind;
  target: [number, number, number];
  /** Where a new node first appears: its parent's place. */
  origin: [number, number, number];
  role?: Role;
  selected: boolean;
  visited: boolean;
  leaving: boolean;
  epoch: number;
  onSelect?: (id: number) => void;
}

export function TreeNode3D({ node, kind, target, origin, role, selected, visited, leaving, epoch, onSelect }: Props) {
  const motion = useMotion();
  const group = useRef<Group>(null);
  const body = useRef<MeshPhysicalMaterial>(null);
  const [hover, setHover] = useState(false);
  const isBox = kind === 'interval';
  const theme = TREE_INFO[kind];
  const faded = role === 'pruned';
  const mark = role && !faded ? ROLES[role] : null;

  const base = kind === 'rb' ? (node.color === 'red' ? SCENE.rbRed : SCENE.rbBlack) : theme.deep;
  const color = useMemo(() => new Color(faded ? '#27304d' : base), [base, faded]);
  // Highlights use the outline and tag. The body keeps its own colour, so the
  // white key stays readable and red or black is never in doubt.
  const glow = useMemo(() => new Color(base), [base]);
  const glowLevel = faded ? 0 : mark || hover ? 0.4 : 0.15;

  // Created once. The map entry is what edges read each frame.
  const live = useMemo(() => {
    const key = String(node.id);
    const v = motion.positions.get(key) ?? new Vector3(...origin);
    motion.positions.set(key, v);
    return v;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motion, node.id]);

  useFrame((_, raw) => {
    const dt = safeDelta(raw);
    live.x = MathUtils.damp(live.x, target[0], motion.rate, dt);
    live.y = MathUtils.damp(live.y, target[1], motion.rate, dt);
    live.z = MathUtils.damp(live.z, target[2], motion.rate, dt);
    const g = group.current;
    if (g) {
      g.position.copy(live);
      const want = leaving ? 0 : hover || selected ? 1.08 : 1;
      g.scale.setScalar(Math.max(0.001, MathUtils.damp(g.scale.x, want, 9, dt)));
    }
    const m = body.current;
    if (m) {
      const k = 1 - Math.exp(-9 * dt);
      m.color.lerp(color, k);
      m.emissive.lerp(glow, k);
      m.emissiveIntensity = MathUtils.lerp(m.emissiveIntensity, glowLevel, k);
    }
  });

  // Starting values only. After mounting, useFrame owns position and colour, so
  // these must not change or React would snap the node back.
  const [start] = useState(origin);
  const [startColor] = useState(() => color.clone());

  const pointer = onSelect
    ? {
        onClick: (e: ThreeEvent<MouseEvent>) => {
          if (e.delta > 5) return; // It was a drag, not a click.
          e.stopPropagation();
          onSelect(node.id);
        },
        onPointerOver: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          setHover(true);
          motion.wake();
          document.body.style.cursor = 'pointer';
        },
        onPointerOut: () => {
          setHover(false);
          motion.wake();
          document.body.style.cursor = '';
        },
      }
    : {};

  const label = nodeLabel(node);
  const meta = metadata(node);
  const front = isBox ? BOX[2] / 2 + 0.2 : NODE_RADIUS + 0.04;
  const keySize = isBox ? Math.min(0.42, 2.9 / label.length) : Math.min(0.56, 1.5 / label.length);
  const textOpacity = faded ? 0.4 : 1;
  const rimColor = mark?.color ?? (selected ? '#ffffff' : visited ? theme.accent : kind === 'rb' && node.color === 'black' ? SCENE.rbBlackRim : null);
  const rimScale = mark || selected ? 1.13 : 1.07;
  const material = (
    <meshPhysicalMaterial
      ref={body}
      color={startColor}
      emissive={startColor}
      emissiveIntensity={0}
      roughness={isBox ? 0.5 : 0.28}
      metalness={0.08}
      clearcoat={isBox ? 0.15 : 0.7}
      clearcoatRoughness={0.25}
      envMapIntensity={isBox ? 0.45 : 1}
    />
  );

  return (
    <group ref={group} position={start} scale={0.001}>
      {isBox ? (
        <Billboard>
          <RoundedBox args={BOX} radius={0.21} smoothness={5} {...pointer}>
            {material}
          </RoundedBox>
          {rimColor && (
            <mesh position-z={-0.02} raycast={() => null}>
              <shapeGeometry args={[mark || selected ? THICK_PLATE : THIN_PLATE]} />
              <meshBasicMaterial color={rimColor} toneMapped={false} />
            </mesh>
          )}
        </Billboard>
      ) : (
        <>
          <mesh {...pointer}>
            <sphereGeometry args={[NODE_RADIUS, 48, 32]} />
            {material}
          </mesh>
          {rimColor && (
            <mesh scale={rimScale} raycast={() => null}>
              <sphereGeometry args={[NODE_RADIUS, 48, 32]} />
              <meshBasicMaterial color={rimColor} side={BackSide} toneMapped={false} />
            </mesh>
          )}
        </>
      )}
      <FacingLabel at={live} distance={front} flat={isBox}>
        <Text text={label} epoch={epoch} position={[0, 0, 0]} opacity={textOpacity} style={{ size: keySize, color: '#ffffff', weight: 750 }} order={3} />
        {meta && (
          <Text
            text={meta}
            epoch={epoch}
            position={[0, isBox ? -0.63 : -NODE_RADIUS - 0.16, 0]}
            opacity={textOpacity}
            style={{
              size: 0.23,
              color: role === 'updated' || role === 'unbalanced' ? '#0b1020' : '#dfe6fb',
              background: role === 'updated' || role === 'unbalanced' ? ROLES[role].color : '#1a2342',
              weight: 600,
            }}
            order={4}
          />
        )}
        {mark?.tag && (
          <Text
            text={mark.tag}
            epoch={epoch}
            position={[0, isBox ? 0.68 : NODE_RADIUS + 0.2, 0]}
            style={{ size: 0.25, color: '#0b1020', background: mark.color, weight: 700 }}
            order={5}
          />
        )}
      </FacingLabel>
    </group>
  );
}

/** A NIL leaf: a small black block that is clearly not a data node. */
export function NilMarker3D({
  id,
  target,
  origin,
  doubled,
  epoch,
}: {
  id: string;
  target: [number, number, number];
  origin: [number, number, number];
  doubled: boolean;
  epoch: number;
}) {
  const motion = useMotion();
  const group = useRef<Group>(null);
  const [start] = useState(origin);
  const live = useMemo(() => {
    const v = new Vector3(...origin);
    motion.positions.set(id, v);
    return v;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motion, id]);
  useFrame((_, raw) => {
    const dt = safeDelta(raw);
    live.set(
      MathUtils.damp(live.x, target[0], motion.rate, dt),
      MathUtils.damp(live.y, target[1], motion.rate, dt),
      MathUtils.damp(live.z, target[2], motion.rate, dt),
    );
    group.current?.position.copy(live);
    group.current?.scale.setScalar(MathUtils.damp(group.current.scale.x, 1, 9, dt));
  });
  return (
    <group ref={group} position={start} scale={0.001}>
      <Billboard>
        <mesh position-z={-0.01}>
          <shapeGeometry args={[doubled ? NIL_DOUBLE_PLATE : NIL_PLATE]} />
          <meshBasicMaterial color={doubled ? '#ffffff' : '#5a678f'} toneMapped={false} />
        </mesh>
        <RoundedBox args={[0.82, 0.52, 0.2]} radius={0.06}>
          <meshBasicMaterial color="#04060c" />
        </RoundedBox>
      </Billboard>
      <FacingLabel at={live} distance={0.25} flat>
        <Text text="NIL" epoch={epoch} position={[0, 0, 0]} style={{ size: 0.27, color: doubled ? '#ffffff' : '#b9c5e8', weight: 700 }} order={3} />
        {doubled && (
          <Text
            text="double black"
            epoch={epoch}
            position={[0, -0.54, 0]}
            style={{ size: 0.25, color: '#0b1020', background: '#ffffff', weight: 700 }}
            order={5}
          />
        )}
      </FacingLabel>
    </group>
  );
}
