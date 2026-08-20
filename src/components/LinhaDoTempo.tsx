import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { X } from 'lucide-react';
import { useSim } from '../sim/store';
import { hhmmss, SIM_START, STATUS_COLOR } from '../data/incidents';

const CORES: Record<string, string> = {
  ocorrencia: '#ff2d3f',
  acionamento: '#2ea6ff',
  chegada: '#26e08a',
  resolvida: '#26e08a',
  missao: '#a86bff',
};

/**
 * LINHA DO TEMPO DA SESSÃO
 *
 * Régua horizontal com todos os marcos do turno. Clicar num marco leva o mapa
 * até a ocorrência correspondente.
 */
export default function LinhaDoTempo() {
  const aberta = useSim((s) => s.linhaTempoAberta);
  const fechar = useSim((s) => s.setLinhaTempo);
  const sessao = useSim((s) => s.sessao);
  const simTime = useSim((s) => s.simTime);
  const incidents = useSim((s) => s.incidents);
  const select = useSim((s) => s.select);
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!aberta || !root.current) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.fromTo(root.current, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55 })
        .fromTo('.lt-regua', { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: 'power3.inOut' }, 0.1)
        .from('[data-marco]', { opacity: 0, scale: 0.4, duration: 0.4, stagger: 0.02 }, 0.25);
    }, root);
    return () => ctx.revert();
  }, [aberta, sessao.length]);

  if (!aberta) return null;

  const inicio = SIM_START;
  const fim = Math.max(simTime, inicio + 60);
  const pos = (t: number) => ((t - inicio) / (fim - inicio)) * 100;

  return (
    <div
      ref={root}
      className="pointer-events-auto absolute right-0 bottom-0 left-0 z-30 border-t border-[var(--hud-line)] bg-[rgba(6,9,13,0.95)] px-3 pt-2.5 pb-3 backdrop-blur-md sm:px-5"
    >
      <div className="mb-2 flex items-center gap-2">
        <span className="hud-label">Linha do tempo da sessão</span>
        <span className="num text-[9px] text-[var(--color-fog)]">{sessao.length} marcos</span>
        <button
          onClick={() => fechar(false)}
          className="ml-auto grid h-6 w-6 place-items-center border border-[var(--hud-line)] text-[var(--color-fog)] transition hover:text-white"
          aria-label="Fechar linha do tempo"
        >
          <X size={12} />
        </button>
      </div>

      <div className="relative h-[54px]">
        <span className="lt-regua absolute top-[26px] right-0 left-0 h-px origin-left bg-[linear-gradient(90deg,rgba(46,166,255,0.5),rgba(140,170,205,0.18))]" />

        {sessao.map((e, i) => {
          const inc = incidents.find((x) => x.id === e.incidentId);
          const cor = CORES[e.tipo] ?? '#9aa9ba';
          const acima = i % 2 === 0;
          return (
            <button
              key={`${e.t}-${i}`}
              data-marco
              onClick={() => e.incidentId && select(e.incidentId)}
              title={`${hhmmss(e.t)} · ${e.texto}`}
              className="group absolute -translate-x-1/2"
              style={{ left: `${Math.min(99, Math.max(1, pos(e.t)))}%`, top: acima ? 4 : 30 }}
            >
              <span
                className="block h-[9px] w-[9px] rotate-45 border transition-transform group-hover:scale-150"
                style={{ borderColor: cor, background: `${cor}44` }}
              />
              <span
                className="num pointer-events-none absolute left-1/2 w-max max-w-[190px] -translate-x-1/2 truncate border border-[var(--hud-line)] bg-[rgba(6,9,13,0.96)] px-1.5 py-1 text-[9px] tracking-[0.1em] text-[var(--color-mist)] opacity-0 transition-opacity group-hover:opacity-100"
                style={{ top: acima ? 16 : -26 }}
              >
                {hhmmss(e.t)} · {e.texto}
              </span>
            </button>
          );
        })}

        {/* agora */}
        <span
          className="absolute top-[18px] h-[18px] w-px bg-[var(--color-nx-amber)]"
          style={{ left: '100%', boxShadow: '0 0 8px #ffab2e' }}
        />
      </div>

      <div className="num mt-1 flex justify-between text-[8.5px] tracking-[0.16em] text-[var(--color-fog)] uppercase">
        <span>{hhmmss(inicio)}</span>
        <span style={{ color: STATUS_COLOR.analise }}>agora {hhmmss(simTime)}</span>
      </div>
    </div>
  );
}
