import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import type { TreeKind } from '@/types';
import { buildTree } from '@/algorithms';
import { HeroDemo } from '@/components/HeroDemo';
import { MiniTree } from '@/components/MiniTree';
import { KINDS, TREE_INFO } from '@/data/theme';
import { usePage } from '@/hooks/usePage';
import { useMedia } from '@/hooks/useMedia';

const SAMPLES: Record<TreeKind, ReturnType<typeof buildTree>> = {
  interval: buildTree('interval', [15, 10, 17, 5, 12, 30].map((low, i) => ({ low, high: [20, 30, 19, 20, 15, 40][i] }))),
  avl: buildTree('avl', [30, 20, 40, 10, 25, 50]),
  rb: buildTree('rb', [20, 10, 30, 5, 15, 40]),
};

const STEPS = [
  ['Pick a tree', 'Each one has its own 3D workspace with ready-made examples.'],
  ['Run an operation', 'Insert, delete, search or query with your own values, or load an example.'],
  ['Step through it', 'Play, pause, or go one step at a time, forwards and backwards. Every step says what happened and why.'],
  ['Test yourself', 'Predict the rotation or recolouring in Challenges, then replay the answer in 3D.'],
];

const COMPARE: [string, Record<TreeKind, string>][] = [
  ['Made for', { interval: 'Finding overlapping ranges', avl: 'Fast searching', rb: 'Frequent inserts and deletes' }],
  ['Extra data in a node', { interval: 'Furthest endpoint below it', avl: 'Height and balance factor', rb: 'One colour, red or black' }],
  ['Keeps itself balanced', { interval: 'No, not in this basic form', avl: 'Yes, strictly', rb: 'Yes, more loosely' }],
];

export default function Home() {
  const [kind, setKind] = useState<TreeKind>('avl');
  usePage('', TREE_INFO[kind].accent);
  const wide = useMedia('(min-width: 1024px)');
  const still = useReducedMotion();
  const onKind = useCallback((k: TreeKind) => setKind(k), []);

  return (
    <main>
      <section className="relative overflow-hidden lg:h-[min(46rem,calc(100dvh-3.75rem))]" style={{ background: 'radial-gradient(80% 90% at 72% 20%, #1d2c5e, #0a1022 70%)' }}>
        <div className="relative h-[46dvh] lg:absolute lg:inset-0 lg:h-auto">
          <HeroDemo onKind={onKind} offsetX={wide ? 0.21 : 0} />
        </div>
        <motion.div
          initial={still ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className="pointer-events-none relative mx-auto flex h-full max-w-[1280px] flex-col justify-center px-5 py-10"
        >
          <h1 className="text-6xl leading-[0.95] font-extrabold tracking-tight sm:text-7xl lg:text-[6.2rem]">
            TreeSpace
            <br />
            3D
          </h1>
          <p className="mt-5 font-display text-2xl font-medium text-mist">Explore. Interact. Understand.</p>
          <p className="mt-3 max-w-[30rem] text-lg leading-relaxed text-haze">
            Learn interval trees, AVL trees and Red-Black trees by using them. Run a real algorithm, watch the tree move in 3D, and read why each step happens.
          </p>
          <div className="pointer-events-auto mt-7 flex flex-wrap gap-3">
            <Link to="/avl" className="btn btn-primary min-h-12 px-6 text-base">
              Open a visualiser
            </Link>
            <Link to="/learn" className="btn min-h-12 px-6 text-base">
              Start with the lessons
            </Link>
          </div>
        </motion.div>
      </section>

      <section className="mx-auto max-w-[1280px] px-5 py-16" aria-labelledby="trees">
        <h2 id="trees" className="text-3xl font-bold sm:text-4xl">
          Three trees to explore
        </h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {KINDS.map((k) => {
            const t = TREE_INFO[k];
            return (
              <article key={k} className="flex flex-col overflow-hidden rounded-2xl border border-white/8 bg-ink-900">
                <div className="grid h-60 place-items-center px-5" style={{ background: `radial-gradient(90% 90% at 50% 0%, color-mix(in oklab, ${t.deep} 48%, #0f1730), #0f1730)` }}>
                  <MiniTree tree={SAMPLES[k]} maxUnit={42} />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-2xl font-bold">{t.name}</h3>
                  <p className="mt-2 mb-5 flex-1 leading-relaxed text-haze">{t.line}</p>
                  <div className="flex gap-2">
                    <Link to={t.path} className="btn btn-primary flex-1" style={{ '--accent': t.accent } as React.CSSProperties}>
                      Open in 3D
                    </Link>
                    <Link to={t.learn} className="btn" aria-label={`Read the ${t.name} lesson`}>
                      Lesson
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-y border-white/7 bg-ink-900/60" aria-labelledby="how">
        <div className="mx-auto grid max-w-[1280px] gap-8 px-5 py-16 lg:grid-cols-[1fr_2fr]">
          <h2 id="how" className="text-3xl font-bold sm:text-4xl">
            How to use it
          </h2>
          <ol className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ink-700 font-display text-lg font-bold">{i + 1}</span>
                <div>
                  <h3 className="text-xl font-semibold">{title}</h3>
                  <p className="mt-1 leading-relaxed text-haze">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-5 py-16" aria-labelledby="differ">
        <h2 id="differ" className="text-3xl font-bold sm:text-4xl">
          How they differ
        </h2>
        <div className="mt-7 overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left">
            <thead>
              <tr className="border-b border-white/12">
                <td />
                {KINDS.map((k) => (
                  <th key={k} scope="col" className="px-4 py-3 font-display text-xl" style={{ color: TREE_INFO[k].accent }}>
                    {TREE_INFO[k].name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE.map(([label, row]) => (
                <tr key={label} className="border-b border-white/7">
                  <th scope="row" className="py-4 pr-4 font-semibold text-haze">
                    {label}
                  </th>
                  {KINDS.map((k) => (
                    <td key={k} className="px-4 py-4">
                      {row[k]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Link to="/compare" className="btn mt-7">
          See the full comparison
        </Link>
      </section>
    </main>
  );
}
