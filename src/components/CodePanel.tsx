import type { CodeLine } from '@/data/pseudocode';

export function CodePanel({ lines, tag, title }: { lines: readonly CodeLine[]; tag?: string; title?: string }) {
  return (
    <section className="panel overflow-hidden" aria-label={title ?? 'Pseudocode'}>
      {title && <h3 className="px-4 pt-3 pb-2 text-base font-semibold">{title}</h3>}
      <div role="list" className="bg-ink-950/60 py-2 font-mono text-[0.8rem] leading-relaxed">
        {lines.map((l, i) => {
          const text = l.text.trimStart();
          const indent = l.text.length - text.length;
          const on = tag !== undefined && l.tags?.includes(tag);
          return (
            <div key={i} role="listitem" className={`pr-3 transition-colors ${on ? 'bg-note/20 text-note' : 'text-[#c9d4f2]'}`} style={{ paddingLeft: `${indent + 4}ch`, textIndent: '-2ch' }} aria-current={on ? 'step' : undefined}>
              {text}
            </div>
          );
        })}
      </div>
    </section>
  );
}
