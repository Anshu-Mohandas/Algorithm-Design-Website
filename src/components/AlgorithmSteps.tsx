import { Check as CheckIcon, X } from 'lucide-react';
import type { Check, Step, Trace } from '@/types';
import { nodeLabel } from '@/algorithms/core';
import { MiniTree } from './MiniTree';

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-2 py-1.5 text-[0.95rem]">
      <dt className="text-haze">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

/** Right column: what the algorithm is doing at this exact step. */
export function AlgorithmSteps({ trace, step, index }: { trace: Trace; step: Step; index: number }) {
  const last = index === trace.steps.length - 1;
  const current = step.current !== null ? step.tree.nodes[step.current] : null;
  return (
    <section className="panel p-4" aria-label="Algorithm steps">
      <div className="flex items-baseline justify-between gap-3 text-sm text-haze">
        <span className="truncate">{trace.label}</span>
        <span className="shrink-0 tabular-nums">
          Step {index + 1} of {trace.steps.length}
        </span>
      </div>
      <div aria-live="polite">
        <h3 className="mt-2 text-xl leading-tight font-semibold">{step.title}</h3>
        <p className="mt-2 leading-relaxed">{step.explain}</p>
      </div>

      {step.condition && (
        <div className={`mt-3 flex items-start gap-2 rounded-lg px-3 py-2 ${step.condition.holds ? 'bg-good/12' : 'bg-warn/12'}`}>
          {step.condition.holds ? <CheckIcon className="mt-0.5 size-4 shrink-0 text-good" aria-hidden /> : <X className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />}
          <span className="font-mono text-sm leading-snug">
            {step.condition.text}
            <span className={step.condition.holds ? 'text-good' : 'text-warn'}> is {step.condition.holds ? 'true' : 'false'}</span>
          </span>
        </div>
      )}

      {step.rotation && (
        <figure className="mt-3 rounded-lg bg-ink-950/70 p-3">
          <figcaption className="mb-2 text-sm font-semibold">{step.rotation.label}</figcaption>
          <div className="grid grid-cols-2 gap-3 text-center text-sm text-haze">
            <div>
              <MiniTree tree={step.rotation.before} roles={step.roles} maxUnit={26} />
              Before
            </div>
            <div>
              <MiniTree tree={step.rotation.after} roles={step.roles} maxUnit={26} />
              After
            </div>
          </div>
        </figure>
      )}

      <dl className="mt-3 divide-y divide-white/7 border-t border-white/7">
        <Row label="Looking at">{current ? nodeLabel(current) : 'no node'}</Row>
        <Row label="Visited">{step.visited.length ? step.visited.join(', ') : 'nothing yet'}</Row>
        <Row label="Changes">
          {step.changes.length ? (
            <ul className="space-y-0.5">
              {step.changes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          ) : (
            'none in this step'
          )}
        </Row>
        {step.output && <Row label="Output">{step.output.length ? step.output.join(', ') : 'nothing yet'}</Row>}
      </dl>

      {last && (
        <p className={`mt-3 rounded-lg px-3 py-2 font-semibold ${trace.ok ? 'bg-good/15 text-good' : 'bg-note/15 text-note'}`}>{trace.result}</p>
      )}
    </section>
  );
}

/** Results of the property checks for the tree on screen. */
export function ChecksPanel({ checks, midway, onClose }: { checks: readonly Check[]; midway: boolean; onClose: () => void }) {
  const bad = checks.filter((c) => !c.ok).length;
  return (
    <section className="panel p-4" aria-label="Property checks" aria-live="polite">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-xl font-semibold">{bad === 0 ? 'All properties hold' : `${bad} ${bad === 1 ? 'property is' : 'properties are'} broken right now`}</h3>
        <button type="button" className="btn btn-icon -mt-1 -mr-1 size-8 min-h-0" onClick={onClose} aria-label="Close checks">
          <X className="size-4" />
        </button>
      </div>
      {bad > 0 && midway && <p className="mt-1 text-haze">That is expected here. You are in the middle of an operation, and the remaining steps repair it. The problem nodes are marked in the scene.</p>}
      <ul className="mt-3 space-y-2.5">
        {checks.map((c) => (
          <li key={c.name} className="flex gap-2.5">
            {c.ok ? <CheckIcon className="mt-0.5 size-4 shrink-0 text-good" aria-label="Holds" /> : <X className="mt-0.5 size-4 shrink-0 text-warn" aria-label="Broken" />}
            <div>
              <p className="leading-snug font-semibold">{c.name}</p>
              <p className={`text-sm leading-snug ${c.ok ? 'text-haze' : 'text-warn'}`}>{c.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
