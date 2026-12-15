import { useEffect, useRef, type ComponentRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import type { Layout } from './TreeLayout';
import { safeDelta, useMotion } from './AnimationController';

export type CameraCommand = { type: 'fit' | 'reset'; id: number };

interface Props {
  bounds: Layout['bounds'];
  command: CameraCommand;
  /** Slow automatic swing, used on the homepage. */
  drift?: boolean;
  interactive?: boolean;
  /** Shifts the tree sideways as a fraction of the view width. */
  offsetX?: number;
}

const FRONT = new Vector3(0.16, 0.14, 1).normalize();

/**
 * Keeps the tree framed. As soon as the user moves the camera themselves, it
 * stops following until they press Fit or Reset.
 */
export function CameraControls({ bounds, command, drift = false, interactive = true, offsetX = 0 }: Props) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const motion = useMotion();
  const following = useRef(true);
  const moving = useRef(true);
  const first = useRef(true);
  const direction = useRef(FRONT.clone());
  const goal = useRef({ target: new Vector3(), position: new Vector3() });
  const { minX, maxX, minY, maxY } = bounds;

  useEffect(() => {
    following.current = true;
    if (command.type === 'reset') direction.current.copy(FRONT);
    else if (controls.current) direction.current.copy(camera.position).sub(controls.current.target).normalize();
  }, [command, camera]);

  useEffect(() => {
    if (!following.current) return;
    const w = maxX - minX + 3.4;
    const h = maxY - minY + 3.2;
    const vFov = MathUtils.degToRad(camera.fov);
    const aspect = size.width / Math.max(size.height, 1);
    const usable = 1 - Math.abs(offsetX) * 1.2;
    const distance = Math.max(h / 2 / Math.tan(vFov / 2), w / 2 / (Math.tan(vFov / 2) * aspect * usable), 8);
    const shift = -offsetX * 2 * distance * Math.tan(vFov / 2) * aspect;
    const g = goal.current;
    g.target.set((minX + maxX) / 2 + shift, (minY + maxY) / 2, 0);
    g.position.copy(g.target).addScaledVector(direction.current, distance + 0.8);
    if (first.current) {
      first.current = false;
      camera.position.copy(g.position);
      controls.current?.target.copy(g.target);
      controls.current?.update();
    }
    moving.current = true;
    motion.wake();
    invalidate();
  }, [minX, maxX, minY, maxY, size.width, size.height, command, camera, motion, invalidate, offsetX]);

  useFrame(({ clock }, dt) => {
    const c = controls.current;
    if (!c) return;
    const g = goal.current;
    if (drift) {
      const a = Math.sin(clock.elapsedTime * 0.22) * 0.32;
      const d = g.position.distanceTo(g.target);
      const want = new Vector3(Math.sin(a) * d, d * 0.12, Math.cos(a) * d).add(g.target);
      const k = 1 - Math.exp(-2 * safeDelta(dt));
      camera.position.lerp(want, k);
      c.target.lerp(g.target, k);
      c.update();
      invalidate();
      return;
    }
    if (!moving.current || !following.current) return;
    const k = 1 - Math.exp(-4.5 * safeDelta(dt));
    camera.position.lerp(g.position, k);
    c.target.lerp(g.target, k);
    c.update();
    if (camera.position.distanceToSquared(g.position) < 1e-4) moving.current = false;
    else invalidate();
  });

  return (
    <OrbitControls
      ref={controls}
      enabled={interactive}
      enableDamping
      dampingFactor={0.12}
      minDistance={3}
      maxDistance={90}
      maxPolarAngle={Math.PI * 0.62}
      onStart={() => {
        following.current = false;
        moving.current = false;
      }}
    />
  );
}
