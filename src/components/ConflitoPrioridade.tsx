import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { GitFork, X } from 'lucide-react';
import { useSim } from '../sim/store';
import { PRIORIDADE_COLOR, hhmmss } from '../data/incidents';

/**
 * CONFLITO DE PRIORIDADE
 *
 * Quando duas ocorrências de alta prioridade disputam o último recurso livre,
 * a central pede que o operador escolha. É uma decisão, não um clique.
 */
export default function ConflitoPrioridade() {
  const conflito = useSim((s) => s.conflito);
  const incidents = useSim((s) => s.incidents);
  const resolver = useSim((s) => s.resolverConflito);
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!conflito || !root.current) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.fromTo('.cf-bg', { opacity: 0 }, { opacity: 1, duration: 0.3 })
        .fromTo(
          '.cf-card',
          { opacity: 0, y: 24, scale: 0.96, filter: 'blur(12px)' },
          { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.65 },
          0.05,
        )
        .fromTo('.cf-opcao', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.1 }, 0.28);
    }, root);
    return () => ctx.revert();
  }, [conflito?.principal]);

  if (!conflito) return null;
  const a = incidents.find((i) => i.id === conflito.principal);
  const b = incidents.find((i) => i.id === conflito.concorrente);
  if (!a || !b) return null;

  return (
    <div ref={root} className="fixed inset-0 z-[135] grid place-items-center p-4">
      <div className="cf-bg absolute inset-0 bg-[rgba(3,5,8,0.78)] backdrop-blur-[3px]" />

      <div
        className="cf-card relative w-full max-w-[560px] overflow-hidden border bg-[rgba(9,7,10,0.97)]"
        style={{ borderColor: 'rgba(255,171,46,0.5)', boxShadow: '0 0 60px -14px rgba(255,171,46,0.5)' }}
      >
        <div className="h-[3px] w-full bg-gradient-to-r from-[var(--color-nx-amber)] to-transparent" />

        <div className="flex items-start gap-3 px-4 pt-4 pb-3 sm:px-5">
          <div className="grid h-10 w-10 shrink-0 place-items-center border border-[rgba(255,171,46,0.45)] bg-[rgba(255,171,46,0.08)]">
            <GitFork size={17} className="text-[var(--color-nx-amber)]" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="num text-[10px] tracking-[0.26em] text-[var(--color-nx-amber)] uppercase">
              Conflito de prioridade
            </div>
            <h2 className="mt-1 font-[var(--font-display)] text-[20px] leading-tight font-bold text-white sm:text-[23px]">
              DOIS EVENTOS, UM RECURSO
            </h2>
            <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--color-mist)]">
              Só resta um recurso livre. Escolha qual ocorrência a central atende primeiro.
            </p>
          </div>
          <button
            onClick={() => resolver(null)}
            className="grid h-7 w-7 shrink-0 place-items-center border border-[var(--hud-line)] text-[var(--color-fog)] transition hover:text-white"
            aria-label="Adiar decisão"
          >
            <X size={13} />
          </button>
        </div>

        <div className="grid gap-2 px-4 pb-4 sm:grid-cols-2 sm:px-5">
          {[a, b].map((inc) => (
            <button
              key={inc.id}
              onClick={() => resolver(inc.id)}
              className="cf-opcao group border px-3 py-3 text-left transition"
              style={{
                borderColor: `${PRIORIDADE_COLOR[inc.prioridade]}55`,
                background: `${PRIORIDADE_COLOR[inc.prioridade]}0d`,
              }}
            >
              <div className="num text-[15px] font-bold tracking-[0.14em]" style={{ color: PRIORIDADE_COLOR[inc.prioridade] }}>
                {inc.id}
              </div>
              <div className="mt-1 text-[14px] leading-tight font-semibold text-white">{inc.bairro}</div>
              <div className="num mt-1.5 flex items-center gap-2 text-[10px] text-[var(--color-fog)]">
                <span>{hhmmss(inc.criadaEm)}</span>
                <span className="text-[var(--color-ash)]">·</span>
                <span>{inc.prioridade}</span>
              </div>
              <div className="num mt-2.5 border-t border-[var(--hud-line)] pt-2 text-[9.5px] tracking-[0.18em] uppercase transition group-hover:text-white" style={{ color: PRIORIDADE_COLOR[inc.prioridade] }}>
                Atender primeiro →
              </div>
            </button>
          ))}
        </div>

        <div className="border-t border-[var(--hud-line)] px-4 py-2 sm:px-5">
          <span className="num text-[8.5px] tracking-[0.16em] text-[var(--color-fog)] uppercase">
            Decisão registrada apenas na narrativa desta simulação
          </span>
        </div>
      </div>
    </div>
  );
}
