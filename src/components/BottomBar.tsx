import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { useSim } from '../sim/store';
import { STATUS_COLOR, STATUS_CURTO, hhmmss } from '../data/incidents';

/** Barra compacta com as ocorrências recentes — clicar leva o mapa até ela. */
export default function BottomBar() {
  const incidents = useSim((s) => s.incidents);
  const selectedId = useSim((s) => s.selectedId);
  const select = useSim((s) => s.select);
  const trilho = useRef<HTMLDivElement>(null);
  const total = incidents.length;

  useLayoutEffect(() => {
    const el = trilho.current;
    if (!el) return;
    const primeiro = el.querySelector('[data-chip]');
    if (!primeiro) return;
    gsap.fromTo(
      primeiro,
      { opacity: 0, x: -26, filter: 'blur(8px)' },
      { opacity: 1, x: 0, filter: 'blur(0px)', duration: 0.6, ease: 'expo.out' },
    );
  }, [total]);

  const lista = [...incidents]
    .sort((a, b) => b.criadaEm - a.criadaEm)
    .slice(0, 12);

  return (
    <div className="relative z-30 flex h-[58px] shrink-0 items-center gap-2 border-t sm:h-[62px] sm:gap-3 border-[var(--hud-line)] bg-[rgba(6,9,13,0.94)] px-3 backdrop-blur-md">
      <div className="hidden shrink-0 flex-col justify-center leading-none md:flex">
        <span className="hud-label">Ocorrências</span>
        <span className="hud-label">recentes</span>
      </div>
      <span className="hidden h-8 w-px shrink-0 bg-[var(--hud-line)] md:block" />

      <div ref={trilho} className="flex flex-1 items-center gap-1.5 overflow-x-auto py-1">
        {lista.map((i) => {
          const ativo = i.id === selectedId;
          const cor = STATUS_COLOR[i.status];
          return (
            <button
              key={i.id}
              data-chip
              onClick={() => select(i.id)}
              className="group relative flex shrink-0 items-center gap-2.5 border px-2.5 py-1.5 transition-all duration-300"
              style={{
                borderColor: ativo ? cor : 'rgba(140,170,205,0.16)',
                background: ativo ? `${cor}14` : 'rgba(255,255,255,0.012)',
                boxShadow: ativo ? `0 0 22px -10px ${cor}` : 'none',
              }}
            >
              <span
                className={`h-[8px] w-[8px] shrink-0 rounded-full ${i.status === 'analise' || i.status === 'nova' ? 'blink' : ''}`}
                style={{ background: cor, boxShadow: `0 0 9px ${cor}` }}
              />
              <span className="text-left leading-tight">
                <span className="num block text-[11px] font-bold tracking-[0.12em]" style={{ color: ativo ? '#fff' : cor }}>
                  {i.id}
                </span>
                <span className="num block text-[8.5px] tracking-[0.12em] text-[var(--color-fog)] uppercase">
                  {STATUS_CURTO[i.status]}
                </span>
              </span>
              <span className="num hidden shrink-0 border-l border-[var(--hud-line)] pl-2.5 text-left text-[9px] leading-tight text-[var(--color-fog)] lg:block">
                <span className="block text-[var(--color-mist)]">{i.bairro}</span>
                {hhmmss(i.criadaEm).slice(0, 5)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
