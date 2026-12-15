import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Grid } from '@react-three/drei';
import { MathUtils, PMREMGenerator, type Group } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { safeDelta } from './AnimationController';

/** Soft studio reflections, generated in the browser rather than downloaded. */
function StudioReflections() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const target = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.42;
    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

/** Lights plus a reference grid that stays just below the deepest level. */
export function SceneSetup({ floorY, accent, grid = true }: { floorY: number; accent: string; grid?: boolean }) {
  const floor = useRef<Group>(null);
  useFrame((_, dt) => {
    if (floor.current) floor.current.position.y = MathUtils.damp(floor.current.position.y, floorY, 5, safeDelta(dt));
  });
  return (
    <>
      <StudioReflections />
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#cfdcff', '#0b1226', 0.7]} />
      <directionalLight position={[6, 10, 12]} intensity={2.1} />
      <pointLight position={[-14, 4, -10]} intensity={150} color={accent} />
      <pointLight position={[14, -6, -8]} intensity={70} color={accent} />
      {grid && (
        <group ref={floor} position-y={floorY}>
          <Grid
            infiniteGrid
            cellSize={1}
            sectionSize={5}
            cellThickness={0.5}
            sectionThickness={0.9}
            cellColor="#22305a"
            sectionColor="#34467c"
            fadeDistance={46}
            fadeStrength={2.2}
          />
        </group>
      )}
    </>
  );
}
