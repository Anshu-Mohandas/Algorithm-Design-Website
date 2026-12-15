import { Pause, Play, RotateCcw, StepBack, StepForward } from 'lucide-react';
import type { Visualizer } from '@/hooks/useVisualizer';

const SPEEDS = [0.5, 1, 1.5, 2, 3];

/** Playback controls. Also bound to Space and the arrow keys by the page. */
export function Transport({ viz }: { viz: Visualizer }) {
  const { trace, index, lastIndex, playing, speed } = viz;
  const off = !trace;
  return (
    <div className="panel flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
      <div className="flex items-center gap-1.5">
        <button type="button" className="btn btn-icon" onClick={() => viz.seek(0)} disabled={off || index === 0} aria-label="Restart" title="Restart">
          <RotateCcw className="size-4" />
        </button>
        <button type="button" className="btn btn-icon" onClick={() => viz.seek(index - 1)} disabled={off || index === 0} aria-label="Previous step" title="Previous step (left arrow)">
          <StepBack className="size-4" />
        </button>
        <button type="button" className="btn btn-primary w-24" onClick={() => viz.play(!playing)} disabled={off} title="Space">
          {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          {playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" className="btn btn-icon" onClick={() => viz.seek(index + 1)} disabled={off || index >= lastIndex} aria-label="Next step" title="Next step (right arrow)">
          <StepForward className="size-4" />
        </button>
      </div>
      <input
        type="range"
        className="min-w-24 flex-1 basis-24"
        min={0}
        max={Math.max(lastIndex, 1)}
        value={index}
        disabled={off || lastIndex === 0}
        onChange={(e) => viz.seek(Number(e.target.value))}
        aria-label="Step"
        aria-valuetext={trace ? `Step ${index + 1} of ${lastIndex + 1}` : 'No operation yet'}
      />
      <label className="flex items-center gap-2 text-sm text-haze">
        Speed
        <select className="field w-auto py-1" value={speed} onChange={(e) => viz.setSpeed(Number(e.target.value))}>
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}x
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
