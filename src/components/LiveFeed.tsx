import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { Rss } from 'lucide-react';
import { useSim } from '../sim/store';
import { hhmmss } from '../data/incidents';
import { Panel } from './ui';

const CORES = {
  info: '#9aa9ba',
  alerta: '#ff2d3f',
  ok: '#26e08a',
  comm: '#a86bff',
} as const;

export default function LiveFeed({ altura = 'max-h-[260px]' }: { altura?: string }) {
  const feed = useSim((s) => s.feed);
  const lista = useRef<HTMLUListElement>(null);

  useLayoutEffect(() => {
    const el = lista.current;
    if (!el) return;
    const primeiro = el.querySelector('[data-feed]');
    if (!primeiro) return;
    gsap.fromTo(
      primeiro,
      { opacity: 0, x: -18, filter: 'blur(5px)', height: 0 },
      { opacity: 1, x: 0, filter: 'blur(0px)', height: 'auto', duration: 0.5, ease: 'power3.out' },
    );
  }, [feed[0]?.id]);

  return (
    <Panel
      titulo="Feed ao vivo"
      accent="#2ea6ff"
      right={
        <span className="num flex items-center gap-1.5 text-[9px] tracking-[0.16em] text-[var(--color-nx-red)] uppercase">
          <span className="blink inline-block h-[5px] w-[5px] rounded-full bg-[var(--color-nx-red)]" />
          <Rss size={11} /> Simulação
        </span>
      }
      bodyClass="p-0"
    >
      <ul ref={lista} className={`${altura} overflow-y-auto`}>
        {feed.map((f) => (
          <li
            key={f.id}
            data-feed
            className="flex items-start gap-2 border-b border-[var(--hud-line)] px-3 py-1.5 last:border-b-0"
          >
            <span className="num shrink-0 pt-[1px] text-[9.5px] text-[var(--color-fog)] tabular-nums">
              {hhmmss(f.t)}
            </span>
            <span className="mt-[6px] h-[4px] w-[4px] shrink-0 rounded-full" style={{ background: CORES[f.nivel], boxShadow: `0 0 6px ${CORES[f.nivel]}` }} />
            <span className="num text-[10px] leading-relaxed tracking-[0.06em] uppercase" style={{ color: CORES[f.nivel] }}>
              {f.texto}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
