import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { Send } from 'lucide-react';
import { useSim } from '../sim/store';

/**
 * Confirmação cinematográfica do acionamento FICTÍCIO.
 * Aparece por instantes e se fecha sozinha, sem tirar o usuário do mapa.
 */
export default function DispatchModal() {
  const dispatch = useSim((s) => s.dispatch);
  const agente = useSim((s) => s.agents.find((a) => a.id === s.dispatch.agentId));
  const root = useRef<HTMLDivElement>(null);
  const visivel = dispatch.phase === 'confirmado';

  useLayoutEffect(() => {
    if (!visivel || !root.current) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.fromTo('.disp-bg', { opacity: 0 }, { opacity: 1, duration: 0.35 })
        .fromTo(
          '.disp-card',
          { opacity: 0, y: 26, scale: 0.94, filter: 'blur(14px)' },
          { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.7 },
          0.05,
        )
        .fromTo('.disp-linha', { scaleX: 0 }, { scaleX: 1, duration: 0.6, stagger: 0.08 }, 0.2)
        .from('[data-disp]', { opacity: 0, y: 14, duration: 0.4, stagger: 0.08 }, 0.3)
        .fromTo('.disp-icone', { scale: 0.3, rotate: -30 }, { scale: 1, rotate: 0, duration: 0.8, ease: 'back.out(3)' }, 0.2)
        .fromTo('.disp-barra', { scaleX: 0 }, { scaleX: 1, duration: 1.9, ease: 'none' }, 0.35)
        // saída
        .to('.disp-card', { opacity: 0, y: -18, filter: 'blur(10px)', duration: 0.45, ease: 'power2.in' }, 2.05)
        .to('.disp-bg', { opacity: 0, duration: 0.4 }, 2.1);
    }, root);
    return () => ctx.revert();
  }, [visivel]);

  if (!visivel) return null;

  return (
    <div ref={root} className="pointer-events-none fixed inset-0 z-[125] grid place-items-center">
      <div className="disp-bg absolute inset-0 bg-[rgba(3,5,8,0.6)] backdrop-blur-[3px]" />

      <div
        className="disp-card relative w-[min(430px,calc(100vw-32px))] overflow-hidden border bg-[rgba(7,11,15,0.97)]"
        style={{ borderColor: 'rgba(38,224,138,0.5)', boxShadow: '0 0 70px -16px rgba(38,224,138,0.55)' }}
      >
        <div className="disp-linha h-[3px] w-full origin-left bg-gradient-to-r from-[var(--color-nx-green)] to-transparent" />

        <div className="px-5 py-5 text-center">
          <div className="disp-icone mx-auto grid h-14 w-14 place-items-center border border-[rgba(38,224,138,0.5)] bg-[rgba(38,224,138,0.1)]">
            <Send size={22} className="text-[var(--color-nx-green)]" />
          </div>

          <h2
            className="mt-3.5 font-[var(--font-display)] text-[26px] leading-none font-bold tracking-[0.2em] text-white"
            data-disp
          >
            ACIONAMENTO SIMULADO
          </h2>
          <p className="num mt-2 text-[10px] tracking-[0.24em] text-[var(--color-mist)] uppercase" data-disp>
            Solicitação enviada
          </p>

          <div className="disp-linha my-4 h-px w-full origin-left bg-[var(--hud-line)]" />

          <div className="num text-[30px] leading-none font-bold tracking-[0.18em] text-white" data-disp>
            AGENTE {agente?.id ?? '—'}
          </div>

          <div className="mt-3.5" data-disp>
            <div className="hud-label mb-1">Status</div>
            <div className="num text-[13px] font-bold tracking-[0.2em] text-[var(--color-nx-blue)] uppercase text-glow-blue">
              Deslocamento iniciado
            </div>
          </div>

          <div className="mt-4 h-[3px] w-full bg-[rgba(255,255,255,0.07)]">
            <div
              className="disp-barra h-full w-full origin-left"
              style={{ background: 'linear-gradient(90deg,#26e08a,#2ea6ff)', boxShadow: '0 0 12px rgba(38,224,138,0.6)' }}
            />
          </div>
        </div>

        <div className="border-t border-[var(--hud-line)] px-5 py-2">
          <span className="num text-[8.5px] tracking-[0.16em] text-[var(--color-fog)] uppercase">
            Nenhum agente real é acionado
          </span>
        </div>
      </div>
    </div>
  );
}
