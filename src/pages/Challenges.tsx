import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { MiniTree } from '@/components/MiniTree';
import { NumberLine } from '@/components/NumberLine';
import { TREE_INFO } from '@/data/theme';
import { usePage } from '@/hooks/usePage';
import { CHALLENGE_INFO, isCorrect, makeChallenge, type Challenge, type ChallengeType, type Option } from '@/utils/challenges';

const TYPES = Object.keys(CHALLENGE_INFO) as ChallengeType[];

function optionStyle(o: Option, chosen: boolean, revealed: boolean): string {
  if (!revealed) return chosen ? 'border-accent bg-ink-700' : 'border-ink-700 bg-ink-850 hover:border-ink-600 hover:bg-ink-800';
  if (o.correct) return 'border-good bg-good/12';
  return chosen ? 'border-warn bg-warn/12' : 'border-ink-700 bg-ink-850 opacity-60';
}

function Question({ c, onAnswer, onNext }: { c: Challenge; onAnswer: (right: boolean) => void; onNext: () => void }) {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [revealed, setRevealed] = useState(false);
  const right = isCorrect(c, chosen);
  const toggle = (id: string) => {
    if (revealed) return;
    const next = new Set(c.multi ? chosen : []);
    if (chosen.has(id)) next.delete(id);
    else next.add(id);
    setChosen(next);
  };
  const submit = () => {
    setRevealed(true);
    onAnswer(right);
  };

  return (
    <div className="panel p-5 sm:p-7">
      <h2 className="text-2xl leading-snug font-bold">{c.prompt}</h2>
      <div className="my-6 rounded-xl bg-ink-950/60 p-5">
        <MiniTree tree={c.tree} meta={c.kind !== 'rb'} roles={revealed && c.type !== 'rotation' ? c.roles : undefined} maxUnit={44} />
        {c.query && (
          <div className="mt-4 border-t border-white/7">
            <NumberLine tree={c.tree} roles={revealed ? c.roles : undefined} query={revealed ? c.query : undefined} />
          </div>
        )}
      </div>

      <div role="group" aria-label="Answers" className={c.type === 'result' ? 'grid gap-3 sm:grid-cols-2' : 'flex flex-wrap gap-2.5'}>
        {c.options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={chosen.has(o.id)}
            disabled={revealed}
            onClick={() => toggle(o.id)}
            className={`relative min-h-11 cursor-pointer rounded-xl border-2 px-4 py-2 font-semibold transition-colors disabled:cursor-default ${optionStyle(o, chosen.has(o.id), revealed)}`}
          >
            {o.tree && <MiniTree tree={o.tree} maxUnit={34} />}
            <span className="inline-flex items-center gap-2">
              {revealed && o.correct && <Check className="size-4 text-good" aria-label="Correct answer" />}
              {revealed && !o.correct && chosen.has(o.id) && <X className="size-4 text-warn" aria-label="Not correct" />}
              {o.label}
            </span>
          </button>
        ))}
      </div>

      {!revealed ? (
        <button type="button" className="btn btn-primary mt-6 min-h-11 px-6" disabled={chosen.size === 0} onClick={submit}>
          Check my answer
        </button>
      ) : (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="overflow-hidden" aria-live="polite">
          <h3 className={`mt-6 text-2xl font-bold ${right ? 'text-good' : 'text-note'}`}>{right ? 'Correct' : 'Not quite'}</h3>
          <p className="mt-2 max-w-[46rem] text-lg leading-relaxed">{c.explain}</p>
          {c.final && (
            <div className="mt-4 rounded-xl bg-ink-950/60 p-4">
              <MiniTree tree={c.final} maxUnit={34} />
              <p className="mt-2 text-center text-sm text-haze">The tree after the insertion</p>
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className="btn btn-primary min-h-11 px-6" onClick={onNext}>
              Next question
            </button>
            <Link to={c.link} className="btn min-h-11">
              Watch it in 3D
            </Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}

export default function Challenges() {
  const [type, setType] = useState<ChallengeType>('rotation');
  const [item, setItem] = useState(() => ({ id: 0, c: makeChallenge('rotation') }));
  const [score, setScore] = useState({ right: 0, total: 0 });
  usePage('Challenges', TREE_INFO[item.c.kind].accent);
  const next = (t: ChallengeType) => setItem((i) => ({ id: i.id + 1, c: makeChallenge(t) }));

  return (
    <main className="mx-auto max-w-[920px] px-5 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold sm:text-5xl">Challenges</h1>
          <p className="mt-3 max-w-[36rem] text-lg leading-relaxed text-haze">Predict what the algorithm will do, then check. Questions are generated fresh, so you will not run out.</p>
        </div>
        <p className="text-lg">
          <strong className="font-display text-3xl tabular-nums">{score.right}</strong> of {score.total} correct
        </p>
      </div>
      <div className="my-7 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4" role="group" aria-label="Question type">
        {TYPES.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={type === t}
            onClick={() => {
              setType(t);
              next(t);
            }}
            className={`cursor-pointer rounded-xl border-2 px-4 py-3 text-left transition-colors ${type === t ? 'border-accent bg-ink-800' : 'border-ink-700 hover:bg-ink-850'}`}
          >
            <span className="block font-semibold">{CHALLENGE_INFO[t].name}</span>
            <span className="block text-sm text-haze">{CHALLENGE_INFO[t].hint}</span>
          </button>
        ))}
      </div>
      <Question key={item.id} c={item.c} onAnswer={(ok) => setScore((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1 }))} onNext={() => next(type)} />
    </main>
  );
}
