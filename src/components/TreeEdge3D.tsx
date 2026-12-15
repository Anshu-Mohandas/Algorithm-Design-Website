import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MathUtils, Quaternion, Vector3, type Mesh, type MeshStandardMaterial } from 'three';
import { SCENE } from '@/data/theme';
import { safeDelta, useMotion } from '@/visualization/AnimationController';

const UP = new Vector3(0, 1, 0);

interface Props {
  /** Keys into the motion store. The edge belongs to its child. */
  parent: string;
  child: string;
  accent: string;
  active: boolean;
  faded: boolean;
  thin?: boolean;
}

/**
 * A tube between two moving nodes. When the child gets a new parent during a
 * rotation, the top end slides across instead of jumping.
 */
export function TreeEdge3D({ parent, child, accent, active, faded, thin = false }: Props) {
  const motion = useMotion();
  const mesh = useRef<Mesh>(null);
  const material = useRef<MeshStandardMaterial>(null);
  const state = useRef({ parent, from: new Vector3(), top: new Vector3(), blend: 1, ready: false });
  const scratch = useMemo(() => ({ dir: new Vector3(), q: new Quaternion() }), []);
  const color = useMemo(() => new Color(active ? accent : faded ? '#2a3557' : SCENE.edge), [active, accent, faded]);

  useFrame((_, raw) => {
    const dt = safeDelta(raw);
    const m = mesh.current;
    const a = motion.positions.get(parent);
    const b = motion.positions.get(child);
    if (!m || !a || !b) {
      if (m) m.visible = false;
      return;
    }
    const s = state.current;
    if (!s.ready) {
      s.top.copy(a);
      s.ready = true;
    }
    if (s.parent !== parent) {
      s.parent = parent;
      s.from.copy(s.top);
      s.blend = 0;
    }
    s.blend = Math.min(1, s.blend + (dt * motion.rate) / 5);
    const e = MathUtils.smoothstep(s.blend, 0, 1);
    s.top.lerpVectors(s.from, a, e);

    scratch.dir.subVectors(s.top, b);
    const length = scratch.dir.length();
    m.visible = length > 0.05;
    if (m.visible) {
      m.position.addVectors(s.top, b).multiplyScalar(0.5);
      m.quaternion.copy(scratch.q.setFromUnitVectors(UP, scratch.dir.normalize()));
      const r = thin ? 0.6 : active ? 1.45 : 1;
      m.scale.set(MathUtils.damp(m.scale.x, r, 9, dt), length, MathUtils.damp(m.scale.z, r, 9, dt));
    }
    if (material.current) {
      const k = 1 - Math.exp(-9 * dt);
      material.current.color.lerp(color, k);
      material.current.emissive.lerp(color, k);
    }
  });

  return (
    <mesh ref={mesh} raycast={() => null}>
      <cylinderGeometry args={[0.05, 0.05, 1, 12]} />
      <meshStandardMaterial ref={material} color={SCENE.edge} emissive={SCENE.edge} emissiveIntensity={active ? 0.35 : 0.2} roughness={0.5} />
    </mesh>
  );
}
