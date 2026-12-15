import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import type { OperationId, TreeKind } from '@/types';
import { CodePanel } from '@/components/CodePanel';
import { MiniTree } from '@/components/MiniTree';
import { LESSONS, type Lesson } from '@/data/lessons';
import { PSEUDOCODE } from '@/data/pseudocode';
import { KINDS, kindFromSlug, TREE_INFO } from '@/data/theme';
import { buildTree } from '@/algorithms';
import { usePage } from '@/hooks/usePage';
import NotFound from './NotFound';

type Level = 'beginner' | 'technical';
const CODE_TITLE: Partial<Record<OperationId, string>> = {
  insert: 'Insert',
  delete: 'Delete',
  search: 'Search',
  findOverlap: 'Find one overlap',
  findAll: 'Find all overlaps',
};

/** Group consecutive "- " lines into bullets and "# " lines into numbered lists. */
function Prose({ lines }: { lines: readonly string[] }) {
  const blocks: { mark: string; items: string[] }[] = [];
  for (const line of lines) {
    const mark = /^[-#] /.test(line) ? line[0] : '';
    const last = blocks[blocks.length - 1];
    const text = mark ? line.slice(2) : line;
    if (mark && last?.mark === mark) last.items.push(text);
    else blocks.push({ mark, items: [text] });
  }
  return (
    <div className="max-w-[42rem] space-y-3 text-[1.075rem] leading-relaxed">
      {blocks.map((b, i) => {
        if (!b.mark) return <p key={i}>{b.items[0]}</p>;
        const List = b.mark === '#' ? 'ol' : 'ul';
        return (
          <List key={i} className={`space-y-1.5 pl-6 marker:text-accent ${b.mark === '#' ? 'list-decimal marker:font-semibold' : 'list-disc'}`}>
            {b.items.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </List>
        );
      })}
    </div>
  );
}

function Section({ kind, lesson, level }: { kind: TreeKind; lesson: Lesson; level: Level }) {
  const figure = useMemo(() => lesson.figure?.(), [lesson]);
  return (
    <section id={lesson.id} className="scroll-mt-32 border-t border-white/7 py-9">
      <h2 className="mb-4 text-2xl font-bold sm:text-3xl">{lesson.title}</h2>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={level} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          <Prose lines={lesson[level]} />
        </motion.div>
      </AnimatePresence>
      {figure && (
        <figure className="panel mt-6 p-5">
          <div className={`grid items-end gap-6 ${figure.trees.length > 1 ? 'sm:grid-cols-2' : ''}`}>
            {figure.trees.map((t) => (
              <div key={t.label} className="text-center">
                <MiniTree tree={t.tree} roles={t.roles} showNil={t.showNil} meta={t.meta} maxUnit={44} />
                {t.label && <p className="mt-3 text-sm text-haze">{t.label}</p>}
              </div>
            ))}
          </div>
          <figcaption className="mt-4 text-haze">{figure.caption}</figcaption>
        </figure>
      )}
      {lesson.code && (
        <div className="mt-6 space-y-3">
          {lesson.code.map((op) => (
            <CodePanel key={op} title={`${CODE_TITLE[op]}, in pseudocode`} lines={PSEUDOCODE[kind][op]!} />
          ))}
        </div>
      )}
    </section>
  );
}

export function LearnIndex() {
  usePage('Learn');
  const samples = useMemo(
    () => ({
      interval: buildTree('interval', [
        { low: 15, high: 20 },
        { low: 10, high: 30 },
        { low: 17, high: 19 },
      ]),
      avl: buildTree('avl', [20, 10, 30, 5, 15]),
      rb: buildTree('rb', [20, 10, 30, 5]),
    }),
    [],
  );
  return (
    <main className="mx-auto max-w-[1080px] px-5 py-12">
      <h1 className="text-4xl font-extrabold sm:text-5xl">Learn the three trees</h1>
      <p className="mt-3 max-w-[40rem] text-lg leading-relaxed text-haze">
        Each lesson has a beginner version in plain words and a technical version with the exact definitions and bounds. New to balanced trees? Start with AVL.
      </p>
      <ul className="mt-9 space-y-4">
        {KINDS.map((k) => (
          <li key={k}>
            <Link
              to={TREE_INFO[k].learn}
              className="group grid items-center gap-5 rounded-2xl border border-white/8 bg-ink-900 p-5 transition-colors hover:bg-ink-850 sm:grid-cols-[15rem_1fr]"
            >
              <MiniTree tree={samples[k]} maxUnit={40} />
              <div>
                <h2 className="text-2xl font-bold group-hover:underline" style={{ color: TREE_INFO[k].accent }}>
                  {TREE_INFO[k].name}
                </h2>
                <p className="mt-1.5 text-lg leading-relaxed text-haze">{LESSONS[k].intro}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}

function LessonPage({ kind }: { kind: TreeKind }) {
  const info = TREE_INFO[kind];
  usePage(`Learn: ${info.name}`, info.accent);
  const [level, setLevel] = useState<Level>('beginner');
  const { intro, sections, terms } = LESSONS[kind];
  return (
    <main className="mx-auto grid max-w-[1180px] gap-x-12 px-5 py-10 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <nav className="hidden lg:block" aria-label="Sections">
        <ul className="sticky top-24 space-y-0.5">
          {[...sections, { id: 'terms', title: 'Key terms' }].map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="block rounded-lg px-3 py-1.5 text-haze hover:bg-ink-800 hover:text-white"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(s.id)?.scrollIntoView();
                }}
              >
                {s.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <article className="min-w-0">
        <h1 className="text-4xl font-extrabold sm:text-5xl">{info.name}</h1>
        <p className="mt-3 max-w-[40rem] text-xl leading-relaxed text-haze">{intro}</p>
        <div className="sticky top-15 z-20 -mx-5 mt-6 flex flex-wrap items-center justify-between gap-3 bg-ink-950/90 px-5 py-3 backdrop-blur">
          <div className="seg" role="group" aria-label="Explanation level">
            <button type="button" aria-pressed={level === 'beginner'} onClick={() => setLevel('beginner')}>
              Beginner<span className="hidden sm:inline"> explanation</span>
            </button>
            <button type="button" aria-pressed={level === 'technical'} onClick={() => setLevel('technical')}>
              Technical<span className="hidden sm:inline"> explanation</span>
            </button>
          </div>
          <Link to={info.path} className="btn btn-primary">
            Try it in 3D
          </Link>
        </div>
        {sections.map((s) => (
          <Section key={s.id} kind={kind} lesson={s} level={level} />
        ))}
        <section id="terms" className="scroll-mt-32 border-t border-white/7 py-9">
          <h2 className="mb-4 text-2xl font-bold sm:text-3xl">Key terms to use in an answer</h2>
          <dl className="max-w-[44rem] space-y-3 text-[1.075rem] leading-relaxed">
            {terms.map(([term, meaning]) => (
              <div key={term}>
                <dt className="font-semibold text-accent">{term}</dt>
                <dd className="text-mist">{meaning[0].toUpperCase() + meaning.slice(1)}.</dd>
              </div>
            ))}
          </dl>
        </section>
      </article>
    </main>
  );
}

export default function Learning() {
  const kind = kindFromSlug(useParams().tree);
  return kind ? <LessonPage key={kind} kind={kind} /> : <NotFound />;
}
