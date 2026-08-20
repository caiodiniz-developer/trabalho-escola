import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { AlertOctagon, Eye, Crosshair, X } from 'lucide-react';
import { useSim } from '../sim/store';

export default function AlertOverlay() {
  const alert = useSim((s) => s.alert);
  const dismiss = useSim((s) => s.dismissAlert);
  const select = useSim((s) => s.select);
  const flyTo = useSim((s) => s.flyTo);
  const incidents = useSim((s) => s.incidents);
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !alert) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      // moldura vermelha da tela
      tl.fromTo('.alerta-borda', { opacity: 0 }, { opacity: 0.9, duration: 0.18 }, 0)
        .to('.alerta-borda', { opacity: 0.22, duration: 0.7, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 0.2)
        .to('.alerta-borda', { opacity: 0, duration: 1.2 }, 3.4);

      // flash
      tl.fromTo('.alerta-flash', { opacity: 0.3 }, { opacity: 0, duration: 0.5, ease: 'power2.out' }, 0);

      // painel desliza
      tl.fromTo(
        '.alerta-painel',
        { y: -70, opacity: 0, scaleY: 0.85, filter: 'blur(10px)' },
        { y: 0, opacity: 1, scaleY: 1, filter: 'blur(0px)', duration: 0.75, ease: 'expo.out' },
        0.08,
      );
      tl.fromTo('.alerta-linha', { scaleX: 0 }, { scaleX: 1, duration: 0.6, stagger: 0.08, ease: 'power2.out' }, 0.3);
      tl.from('[data-alerta-item]', { opacity: 0, y: 12, duration: 0.4, stagger: 0.06 }, 0.42);
      tl.fromTo(
        '.alerta-icone',
        { scale: 0.4, rotate: -25 },
        { scale: 1, rotate: 0, duration: 0.7, ease: 'back.out(2.5)' },
        0.25,
      );
      tl.to('.alerta-icone', { scale: 1.12, duration: 0.7, yoyo: true, repeat: -1, ease: 'sine.inOut' }, 1);
      tl.fromTo('.alerta-sweep', { xPercent: -120 }, { xPercent: 320, duration: 1.6, repeat: -1, ease: 'none' }, 0.6);
    }, el);

    const timer = window.setTimeout(() => fechar(), 11000);
    return () => {
      ctx.revert();
      window.clearTimeout(timer);
    };
  }, [alert?.incidentId]);

  const fechar = () => {
    const el = root.current;
    if (!el) return dismiss();
    gsap.to(el, { opacity: 0, y: -24, duration: 0.4, ease: 'power2.in', onComplete: dismiss });
  };

  if (!alert) return null;
  const inc = incidents.find((i) => i.id === alert.incidentId);

  return (
    <div ref={root} className="pointer-events-none fixed inset-0 z-[120]">
      {/* moldura vermelha */}
      <div
        className="alerta-borda pointer-events-none absolute inset-0"
        style={{
          boxShadow: 'inset 0 0 90px rgba(255,45,63,0.16), inset 0 0 0 1px rgba(255,45,63,0.32)',
        }}
      />
      <div className="alerta-flash pointer-events-none absolute inset-0 bg-[rgba(255,45,63,0.22)]" />

      <div className="absolute top-[62px] left-1/2 w-[min(500px,calc(100vw-28px))] -translate-x-1/2">
        <div
          className="alerta-painel pointer-events-auto relative overflow-hidden border bg-[rgba(10,7,9,0.95)] backdrop-blur-xl"
          style={{ borderColor: 'rgba(255,45,63,0.6)', boxShadow: '0 0 60px -12px rgba(255,45,63,0.7)' }}
        >
          <span
            className="alerta-sweep pointer-events-none absolute inset-y-0 left-0 w-[30%]"
            style={{ background: 'linear-gradient(90deg,transparent,rgba(255,45,63,0.14),transparent)' }}
          />

          <div className="alerta-linha h-[3px] w-full origin-left bg-[var(--color-nx-red)]" />

          <div className="relative flex items-start gap-3 px-4 py-3">
            <div className="alerta-icone grid h-11 w-11 shrink-0 place-items-center border border-[rgba(255,45,63,0.5)] bg-[rgba(255,45,63,0.1)]">
              <AlertOctagon size={20} className="text-[var(--color-nx-red)]" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="num flex items-center gap-2 text-[10px] tracking-[0.26em] text-[var(--color-nx-red)] uppercase" data-alerta-item>
                <span className="blink h-[6px] w-[6px] rounded-full bg-[var(--color-nx-red)]" />
                Alerta de prioridade
              </div>
              <h2
                className="mt-1 font-[var(--font-display)] text-[22px] leading-none font-bold tracking-[0.06em] text-white"
                data-alerta-item
              >
                {alert.titulo}
              </h2>
              <div className="num mt-1 text-[16px] font-bold tracking-[0.18em] text-[var(--color-nx-red)] text-glow-red" data-alerta-item>
                {alert.incidentId}
              </div>
            </div>

            <button
              onClick={fechar}
              className="grid h-7 w-7 shrink-0 place-items-center border border-[var(--hud-line)] text-[var(--color-fog)] transition hover:border-[rgba(255,45,63,0.5)] hover:text-white"
              aria-label="Fechar alerta"
            >
              <X size={13} />
            </button>
          </div>

          <div className="alerta-linha grid origin-left grid-cols-3 gap-px border-y border-[rgba(255,45,63,0.25)] bg-[rgba(255,45,63,0.18)]">
            <Info rotulo="Local" valor={alert.local} />
            <Info rotulo="Horário" valor={alert.horario} />
            <Info rotulo="Status" valor={alert.status} cor="#ffab2e" />
          </div>

          <div className="flex flex-wrap gap-2 px-4 py-3" data-alerta-item>
            <button
              onClick={() => {
                select(alert.incidentId);
                fechar();
              }}
              className="num flex flex-1 items-center justify-center gap-1.5 border border-[rgba(255,45,63,0.55)] bg-[rgba(255,45,63,0.12)] px-3 py-2 text-[10px] font-bold tracking-[0.2em] text-[var(--color-nx-red)] uppercase transition hover:bg-[rgba(255,45,63,0.2)]"
            >
              <Eye size={13} /> Ver ocorrência
            </button>
            <button
              onClick={() => {
                if (inc) flyTo(inc.pos, 0.34);
                select(alert.incidentId, { fly: false });
                fechar();
              }}
              className="num flex flex-1 items-center justify-center gap-1.5 border border-[rgba(46,166,255,0.5)] bg-[rgba(46,166,255,0.1)] px-3 py-2 text-[10px] font-bold tracking-[0.2em] text-[var(--color-nx-blue)] uppercase transition hover:bg-[rgba(46,166,255,0.18)]"
            >
              <Crosshair size={13} /> Localizar no mapa
            </button>
          </div>

          <div className="border-t border-[var(--hud-line)] px-4 py-1.5">
            <span className="num text-[9px] tracking-[0.14em] text-[var(--color-fog)] uppercase">
              Ocorrência gerada automaticamente pela simulação
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Info({ rotulo, valor, cor = '#e6ecf3' }: { rotulo: string; valor: string; cor?: string }) {
  return (
    <div className="bg-[rgba(10,7,9,0.95)] px-3 py-2">
      <div className="hud-label">{rotulo}</div>
      <div className="num mt-0.5 truncate text-[12px] font-bold tracking-[0.1em] uppercase" style={{ color: cor }}>
        {valor}
      </div>
    </div>
  );
}
