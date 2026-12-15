/**
 * Moves every object towards its layout target. The live positions are kept in
 * a map outside React, so edges can follow nodes without re-rendering.
 */
import { createContext, useContext, useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';

export class MotionStore {
  readonly positions = new Map<string, Vector3>();
  /** How fast objects move; follows the playback speed. */
  rate = 6;
  private until = 0;

  /** Keep rendering for a while. The scene sleeps when nothing moves. */
  wake(ms = 1600): void {
    this.until = Math.max(this.until, performance.now() + ms);
  }
  get awake(): boolean {
    return performance.now() < this.until;
  }
}

export const MotionContext = createContext<MotionStore | null>(null);

export function useMotion(): MotionStore {
  const m = useContext(MotionContext);
  if (!m) throw new Error('useMotion must be used inside TreeCanvas3D');
  return m;
}

/** After an idle spell the first delta is huge; treat it as one normal frame. */
export const safeDelta = (dt: number): number => (dt > 0.25 ? 1 / 60 : dt);

/** Wakes the render loop whenever `signal` changes, and lets it sleep after. */
export function useRenderLoop(motion: MotionStore, signal: unknown, speed: number): void {
  const invalidate = useThree((s) => s.invalidate);
  motion.rate = 4.5 + 2.5 * speed;
  useEffect(() => {
    motion.wake(2200 / Math.min(speed, 1));
    invalidate();
  }, [motion, signal, speed, invalidate]);
  useFrame(() => {
    if (motion.awake) invalidate();
  });
}

export const useMotionStore = (): MotionStore => useMemo(() => new MotionStore(), []);
