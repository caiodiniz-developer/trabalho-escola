import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { Cpu, ChevronRight } from 'lucide-react';
import { useSim } from '../sim/store';
import { TERMOS_OBSERVADOS_FICTICIOS } from '../data/transcripts';
import { Bar, Panel } from './ui';

const CORES: Record<string, string> = {
  ALTO: '#ff2d3f',
  MODERADO: '#ffab2e',
  BAIXO: '#26e08a',
  '—': '#6b7a8c',
};

export default function AnalysisPanel() {
  const a = useSim((s) => s.analysis);
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      if (a.processando) {
        gsap.to('.proc-bar', { xPercent: 320, duration: 1.4, repeat: -1, ease: 'none' });
        gsap.to('.proc-dot', { opacity: 0.25, duration: 0.5, stagger: 0.12, repeat: -1, yoyo: true, ease: 'sine.inOut' });
      }
    }, el);
    return () => ctx.revert();
  }, [a.processando]);

  return (
    <div ref={root}>
      <Panel
        titulo="Análise do sistema"
        accent="#ffab2e"
        right={
          <span className="num flex items-center gap-1 text-[9px] tracking-[0.16em] text-[var(--color-fog)] uppercase">
            <Cpu size={11} /> Módulo de análise
          </span>
        }
      >
        {/* barra de processamento */}
        <div className="relative mb-3 h-[3px] overflow-hidden bg-[rgba(255,255,255,0.06)]">
          {a.processando && (
            <span
              className="proc-bar absolute inset-y-0 left-0 w-[28%]"
              style={{ background: 'linear-gradient(90deg,transparent,#ffab2e,transparent)' }}
            />
          )}
        </div>

        <div className="space-y-3">
          <div>
            <div className="mb-1 flex items-baseline justify-between">
              <span className="hud-label">Palavras-chave</span>
              <span className="num text-[13px] font-bold text-[var(--color-nx-amber)]">{a.palavrasChave}%</span>
            </div>
            <Bar valor={a.palavrasChave} cor="#ffab2e" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="hud-label mb-1">Contexto</div>
              <div className="num text-[11px] tracking-[0.1em] text-white uppercase">{a.contexto}</div>
            </div>
            <div>
              <div className="hud-label mb-1">Nível de atenção</div>
              <div
                className="num text-[11px] font-bold tracking-[0.14em] uppercase"
                style={{ color: CORES[a.atencao] ?? '#9aa9ba' }}
              >
                {a.atencao}
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-baseline justify-between">
              <span className="hud-label">Confiança da simulação</span>
              <span className="num text-[13px] font-bold text-[var(--color-nx-blue)]">{a.confianca}%</span>
            </div>
            <Bar valor={a.confianca} cor="#2ea6ff" />
          </div>

          {/* termos observados */}
          <div>
            <div className="hud-label mb-1.5">Indicadores textuais</div>
            <div className="flex flex-wrap gap-1">
              {(a.termos.length ? a.termos : TERMOS_OBSERVADOS_FICTICIOS.slice(0, 2)).map((t, i) => (
                <span
                  key={`${t}-${i}`}
                  className="num border px-1.5 py-[2px] text-[9px] tracking-[0.1em] uppercase"
                  style={{
                    borderColor: a.termos.length ? 'rgba(255,171,46,0.4)' : 'rgba(140,170,205,0.2)',
                    color: a.termos.length ? '#ffab2e' : 'var(--color-fog)',
                    background: a.termos.length ? 'rgba(255,171,46,0.07)' : 'transparent',
                  }}
                >
                  {t}
                </span>
              ))}
            </div>
          </div>

          {/* status */}
          <div
            className="flex items-center gap-2 border px-2.5 py-2"
            style={{
              borderColor: a.processando ? 'rgba(255,171,46,0.35)' : 'rgba(38,224,138,0.35)',
              background: a.processando ? 'rgba(255,171,46,0.06)' : 'rgba(38,224,138,0.06)',
            }}
          >
            <ChevronRight size={13} style={{ color: a.processando ? '#ffab2e' : '#26e08a' }} />
            <span
              className="num text-[10px] leading-tight tracking-[0.12em] uppercase"
              style={{ color: a.processando ? '#ffab2e' : '#26e08a' }}
            >
              {a.status}
            </span>
            {a.processando && (
              <span className="ml-auto flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="proc-dot h-1 w-1 rounded-full bg-[var(--color-nx-amber)]" />
                ))}
              </span>
            )}
          </div>

          <p className="num text-[9px] leading-relaxed tracking-[0.06em] text-[var(--color-fog)]">
            Os percentuais acima são valores narrativos gerados pela própria simulação. Não representam
            qualquer método real de análise, classificação ou identificação.
          </p>
        </div>
      </Panel>
    </div>
  );
}
