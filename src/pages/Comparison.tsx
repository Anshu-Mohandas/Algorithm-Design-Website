import { Link } from 'react-router-dom';
import type { TreeKind } from '@/types';
import { buildTree, size, treeHeight } from '@/algorithms';
import { HeightChart } from '@/components/HeightChart';
import { MiniTree } from '@/components/MiniTree';
import { KINDS, TREE_INFO } from '@/data/theme';
import { usePage } from '@/hooks/usePage';

const ROWS: [string, Record<TreeKind, string>][] = [
  ['Main purpose', { interval: 'Interval overlap queries', avl: 'Balanced searching', rb: 'Balanced searching' }],
  ['Structure', { interval: 'Augmented BST, keyed on low', avl: 'Self-balancing BST', rb: 'Self-balancing BST' }],
  ['Key metadata', { interval: 'Maximum endpoint', avl: 'Height and balance factor', rb: 'Node colour' }],
  ['Height limit', { interval: 'n in the worst case', avl: 'About 1.44 log₂ n', rb: '2 log₂(n + 1)' }],
  ['Search', { interval: 'O(h) for one match', avl: 'O(log n)', rb: 'O(log n)' }],
  ['Find all overlaps', { interval: 'O(min(n, (k + 1) · h))', avl: 'Not supported', rb: 'Not supported' }],
  ['Insertion', { interval: 'O(h): BST insert, then update max', avl: 'O(log n), at most 1 fix', rb: 'O(log n), at most 2 rotations' }],
  ['Deletion', { interval: 'O(h): BST delete, then update max', avl: 'O(log n), up to O(log n) fixes', rb: 'O(log n), at most 3 rotations' }],
  ['Space', { interval: 'O(n)', avl: 'O(n)', rb: 'O(n)' }],
];

const CHOOSE: Record<TreeKind, string> = {
  interval: 'Choose it when your data are ranges and you ask what overlaps. For guaranteed speed, add the same max value to a balanced tree.',
  avl: 'Choose it when you search much more often than you change the data. It is the shortest of the three.',
  rb: 'Choose it when inserts and deletes are frequent. It does less restructuring for each change.',
};

const SEVEN = [1, 2, 3, 4, 5, 6, 7];
const SAME: Record<TreeKind, ReturnType<typeof buildTree>> = {
  interval: buildTree('interval', SEVEN.map((k) => ({ low: k, high: k + 2 }))),
  avl: buildTree('avl', SEVEN),
  rb: buildTree('rb', SEVEN),
};

export default function Comparison() {
  usePage('Compare the trees');
  return (
    <main className="mx-auto max-w-[1180px] px-5 py-12">
      <h1 className="text-4xl font-extrabold sm:text-5xl">Compare the trees</h1>
      <p className="mt-3 max-w-[42rem] text-lg leading-relaxed text-haze">All three are binary search trees. They differ in the extra information each node carries, and in what they promise about height.</p>

      <div className="mt-9 overflow-x-auto rounded-2xl border border-white/8 bg-ink-900">
        <table className="w-full min-w-[52rem] text-left">
          <thead>
            <tr className="border-b border-white/12 bg-ink-850">
              <th scope="col" className="px-5 py-4 font-semibold text-haze">
                Feature
              </th>
              {KINDS.map((k) => (
                <th key={k} scope="col" className="px-5 py-4 font-display text-xl" style={{ color: TREE_INFO[k].accent }}>
                  {TREE_INFO[k].name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([label, row]) => (
              <tr key={label} className="border-b border-white/6 last:border-0 hover:bg-white/3">
                <th scope="row" className="px-5 py-3.5 font-semibold whitespace-nowrap text-haze">
                  {label}
                </th>
                {KINDS.map((k) => (
                  <td key={k} className="px-5 py-3.5">
                    {row[k]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 max-w-[46rem] leading-relaxed text-haze">
        Here n is the number of nodes, h is the height and k is the number of overlaps reported. The interval tree on this site is a plain BST with max added. It does not rebalance, so its costs depend on h and are only logarithmic when the tree happens to be bushy.
      </p>

      <section className="mt-14" aria-labelledby="same">
        <h2 id="same" className="text-3xl font-bold">
          The same seven keys, in sorted order
        </h2>
        <p className="mt-2 max-w-[42rem] text-lg leading-relaxed text-haze">Inserting 1 to 7 in order is the hardest case for a plain search tree.</p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {KINDS.map((k) => (
            <article key={k} className="flex flex-col rounded-2xl border border-white/8 bg-ink-900 p-5">
              <h3 className="text-xl font-bold" style={{ color: TREE_INFO[k].accent }}>
                {TREE_INFO[k].name}
              </h3>
              <p className="text-haze">
                {size(SAME[k])} nodes, height {treeHeight(SAME[k])}
              </p>
              <div className="my-5 grid h-64 place-items-center [&>svg]:max-h-64">
                <MiniTree tree={SAME[k]} maxUnit={36} />
              </div>
              <p className="flex-1 leading-relaxed">{CHOOSE[k]}</p>
              <Link to={`${TREE_INFO[k].path}?build=${SEVEN.map((n) => (k === 'interval' ? `${n}_${n + 2}` : n)).join(',')}`} className="btn mt-5">
                Open this tree in 3D
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-14" aria-labelledby="height">
        <h2 id="height" className="text-3xl font-bold">
          How height grows
        </h2>
        <p className="mt-2 mb-5 max-w-[42rem] text-lg leading-relaxed text-haze">Height is the longest path a search can take, so lower is faster.</p>
        <div className="panel p-5">
          <HeightChart />
        </div>
      </section>
    </main>
  );
}
