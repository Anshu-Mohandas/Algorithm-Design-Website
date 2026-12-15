import { Component, lazy, Suspense, useState, type ReactNode } from 'react';
import type { TreeCanvasProps } from './TreeCanvas3D';
import { MiniTree } from './MiniTree';

const TreeCanvas3D = lazy(() => import('./TreeCanvas3D'));

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function hasWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

/** The 3D scene, with a loading state and a 2D drawing if WebGL is missing. */
export function TreeViewport({ quiet = false, ...props }: TreeCanvasProps & { quiet?: boolean }) {
  const [webgl] = useState(hasWebGL);
  const flat = (
    <div className="absolute inset-0 grid place-content-center gap-4 overflow-auto p-6">
      <MiniTree tree={props.tree} roles={props.overrides ?? props.step?.roles} meta showNil={props.showNil} maxUnit={44} />
      {!quiet && <p className="text-center text-sm text-haze">3D needs WebGL, which this browser has turned off. You are seeing the same tree in 2D, and every control still works.</p>}
    </div>
  );
  if (!webgl) return flat;
  return (
    <Boundary fallback={flat}>
      <Suspense fallback={quiet ? null : <p className="absolute inset-0 grid place-content-center text-haze">Loading the 3D scene</p>}>
        <TreeCanvas3D {...props} />
      </Suspense>
    </Boundary>
  );
}
