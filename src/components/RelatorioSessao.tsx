import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { X, Play, Pause, FileText } from 'lucide-react';
import { useSim } from '../sim/store';
import { hhmmss, SIM_START } from '../data/incidents';
import { MISSOES } from '../data/missions';
import { WORLD } from '../sim/city';
import { CITY } from '../sim/store';

/**
 * RELATÓRIO DA SESSÃO
 *
 * Fecha a apresentação com números: quantas ocorrências, quantas resolvidas,
 * tempo de turno e o replay do que aconteceu no mapa fictício.
 */
export default function RelatorioSessao() {
  const aberto = useSim((s) => s.relatorioAberto);
  const fechar = useSim((s) => s.setRelatorio);
  const incidents = useSim((s) => s.incidents);
  const simTime = useSim((s) => s.simTime);
  const sessao = useSim((s) => s.sessao);
  const replay = useSim((s) => s.replay);
  const recordes = useSim((s) => s.recordes);
  const root = useRef<HTMLDivElement>(null);

  const dados = useMemo(() => {
    const resolvidas = incidents.filter((i) => i.status === 'resolvida').length;
    const ativas = incidents.filter((i) => i.status !== 'resolvida').length;
    const missoes = sessao.filter((e) => e.tipo === 'missao').length;
    const acionamentos = sessao.filter((e) => e.tipo === 'acionamento').length;
    return { resolvidas, ativas, missoes, acionamentos, total: incidents.length };
  }, [incidents, sessao]);

  useLayoutEffect(() => {
    if (!aberto || !root.current) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.fromTo('.rel-bg', { opacity: 0 }, { opacity: 1, duration: 0.35 })
        .fromTo(
          '.rel-card',
          { opacity: 0, y: 28, scale: 0.97, filter: 'blur(12px)' },
          { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.7 },
          0.05,
        )
        .fromTo('.rel-regua', { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: 'power3.inOut' }, 0.25)
        .from('[data-rel]', { opacity: 0, y: 16, duration: 0.5, stagger: 0.07 }, 0.3);
    }, root);
    return () => ctx.revert();
  }, [aberto]);

  if (!aberto) return null;
  const duracao = Math.max(0, simTime - SIM_START);

  return (
    <div ref={root} className="fixed inset-0 z-[150] grid place-items-center p-3 sm:p-5">
      <div className="rel-bg absolute inset-0 bg-[rgba(3,5,8,0.88)] backdrop-blur-sm" onClick={() => fechar(false)} />

      <div className="rel-card hud-panel corner-brackets relative flex max-h-[92svh] w-full max-w-[820px] flex-col overflow-hidden">
        <div className="rel-regua h-[3px] w-full origin-left bg-gradient-to-r from-[var(--color-nx-green)] via-[var(--color-nx-blue)] to-transparent" />

        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--hud-line)] px-4 py-3.5 sm:px-5">
          <div>
            <div className="hud-label mb-1">Encerramento</div>
            <h2 className="font-[var(--font-display)] text-[24px] leading-none font-bold tracking-[0.16em] text-white sm:text-[30px]">
              RELATÓRIO DA SESSÃO
            </h2>
          </div>
          <button
            onClick={() => fechar(false)}
            className="grid h-7 w-7 shrink-0 place-items-center border border-[var(--hud-line)] text-[var(--color-fog)] transition hover:text-white"
            aria-label="Fechar relatório"
          >
            <X size={14} />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
          {/* números */}
          <div data-rel className="grid grid-cols-2 gap-px bg-[var(--hud-line)] sm:grid-cols-5">
            <Numero rotulo="Ocorrências" valor={dados.total} cor="#ff2d3f" />
            <Numero rotulo="Resolvidas" valor={dados.resolvidas} cor="#26e08a" />
            <Numero rotulo="Em aberto" valor={dados.ativas} cor="#ffab2e" />
            <Numero rotulo="Acionamentos" valor={dados.acionamentos} cor="#2ea6ff" />
            <Numero rotulo="Missões" valor={dados.missoes} cor="#a86bff" />
          </div>

          <div data-rel className="grid gap-3 sm:grid-cols-2">
            <div className="border border-[var(--hud-line)] px-3 py-2.5">
              <div className="hud-label mb-1">Duração do turno</div>
              <div className="num text-[20px] font-bold text-white tabular-nums">
                {String(Math.floor(duracao / 60)).padStart(2, '0')}m {String(Math.floor(duracao % 60)).padStart(2, '0')}s
              </div>
              <div className="num mt-0.5 text-[10px] text-[var(--color-fog)]">
                {hhmmss(SIM_START)} → {hhmmss(simTime)}
              </div>
            </div>
            <div className="border border-[var(--hud-line)] px-3 py-2.5">
              <div className="hud-label mb-1.5">Melhores tempos</div>
              <ul className="space-y-0.5">
                {Object.entries(recordes).map(([tipo, seg]) => (
                  <li key={tipo} className="num flex items-baseline justify-between text-[10.5px]">
                    <span className="tracking-[0.14em] text-[var(--color-mist)] uppercase">
                      {MISSOES[tipo as keyof typeof MISSOES]?.nome ?? tipo}
                    </span>
                    <span className="tabular-nums" style={{ color: seg == null ? 'var(--color-ash)' : '#26e08a' }}>
                      {seg == null ? '—' : `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* replay */}
          <div data-rel>
            <div className="hud-label mb-2">Replay do turno</div>
            <Replay quadros={replay} />
          </div>

          {/* marcos */}
          <div data-rel>
            <div className="hud-label mb-2">Marcos da sessão</div>
            <ul className="max-h-[168px] space-y-1 overflow-y-auto border border-[var(--hud-line)] p-2.5">
              {sessao.length === 0 && (
                <li className="num py-2 text-center text-[10px] tracking-[0.16em] text-[var(--color-fog)] uppercase">
                  Nenhum marco registrado ainda
                </li>
              )}
              {[...sessao].reverse().map((e, i) => (
                <li key={`${e.t}-${i}`} className="num flex items-baseline gap-2 text-[10.5px]">
                  <span className="shrink-0 text-[var(--color-fog)] tabular-nums">{hhmmss(e.t)}</span>
                  <span className="h-[4px] w-[4px] shrink-0 translate-y-[-2px] rounded-full" style={{ background: CORES[e.tipo] }} />
                  <span className="text-[var(--color-mist)]">{e.texto}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="shrink-0 border-t border-[var(--hud-line)] px-4 py-2.5 sm:px-5">
          <span className="num flex items-center gap-1.5 text-[8.5px] tracking-[0.16em] text-[var(--color-fog)] uppercase">
            <FileText size={11} />
            Relatório gerado a partir da simulação desta sessão
          </span>
        </div>
      </div>
    </div>
  );
}

const CORES: Record<string, string> = {
  ocorrencia: '#ff2d3f',
  acionamento: '#2ea6ff',
  chegada: '#26e08a',
  resolvida: '#26e08a',
  missao: '#a86bff',
};

function Numero({ rotulo, valor, cor }: { rotulo: string; valor: number; cor: string }) {
  return (
    <div className="relative bg-[rgba(9,12,17,0.95)] px-3 py-2.5">
      <div className="hud-label mb-1 leading-tight">{rotulo}</div>
      <div className="num text-[26px] leading-none font-bold text-white tabular-nums">
        {String(valor).padStart(2, '0')}
      </div>
      <span className="absolute bottom-0 left-0 h-[2px] w-full opacity-60" style={{ background: `linear-gradient(90deg, ${cor}, transparent)` }} />
    </div>
  );
}

/** Reproduz as posições gravadas durante a sessão sobre um mapa simplificado. */
function Replay({ quadros }: { quadros: { t: number; agentes: { x: number; z: number; cor: string }[]; ocorrencias: { x: number; z: number; cor: string }[] }[] }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [tocando, setTocando] = useState(true);
  const idx = useRef(0);

  useLayoutEffect(() => {
    let raf = 0;
    let ultimo = 0;
    const desenhar = (t: number) => {
      raf = requestAnimationFrame(desenhar);
      const c = cv.current;
      if (!c || !quadros.length) return;
      if (tocando && t - ultimo > 70) {
        ultimo = t;
        idx.current = (idx.current + 1) % quadros.length;
      }
      const g = c.getContext('2d');
      if (!g) return;
      const S = c.width;
      const k = S / (WORLD * 2);
      const px = (v: number) => (v + WORLD) * k;

      g.clearRect(0, 0, S, c.height);
      g.fillStyle = 'rgba(8,12,18,0.9)';
      g.fillRect(0, 0, S, c.height);

      g.strokeStyle = 'rgba(120,150,190,0.18)';
      g.lineWidth = 1;
      for (const r of CITY.roads) {
        if (r.kind === 'rua') continue;
        g.beginPath();
        if (r.horizontal) {
          g.moveTo(0, px(r.a.z) * (c.height / S));
          g.lineTo(S, px(r.a.z) * (c.height / S));
        } else {
          g.moveTo(px(r.a.x), 0);
          g.lineTo(px(r.a.x), c.height);
        }
        g.stroke();
      }

      const q = quadros[idx.current];
      if (!q) return;
      const escalaY = c.height / S;
      for (const o of q.ocorrencias) {
        g.fillStyle = o.cor;
        g.beginPath();
        g.arc(px(o.x), px(o.z) * escalaY, 3.2, 0, Math.PI * 2);
        g.fill();
      }
      for (const a of q.agentes) {
        g.fillStyle = a.cor;
        g.fillRect(px(a.x) - 2, px(a.z) * escalaY - 2, 4, 4);
      }
    };
    raf = requestAnimationFrame(desenhar);
    return () => cancelAnimationFrame(raf);
  }, [quadros, tocando]);

  return (
    <div className="relative">
      <canvas
        ref={cv}
        width={720}
        height={300}
        className="w-full border border-[var(--hud-line)]"
        style={{ background: 'rgba(8,12,18,0.9)' }}
      />
      <button
        onClick={() => setTocando((v) => !v)}
        className="num absolute bottom-2 left-2 flex items-center gap-1.5 border border-[var(--hud-line)] bg-[rgba(8,11,16,0.8)] px-2 py-1 text-[9px] tracking-[0.16em] text-[var(--color-mist)] uppercase backdrop-blur-md"
      >
        {tocando ? <Pause size={10} /> : <Play size={10} />}
        {tocando ? 'Pausar' : 'Reproduzir'}
      </button>
      <span className="num absolute right-2 bottom-2 text-[9px] tracking-[0.16em] text-[var(--color-fog)] uppercase">
        {quadros.length} quadros
      </span>
    </div>
  );
}
