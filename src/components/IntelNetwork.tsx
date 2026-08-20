import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { Network } from 'lucide-react';
import { useSim } from '../sim/store';
import { Panel } from './ui';

const NOS = [
  { id: 'comunicacao', label: 'COMUNICAÇÃO', cor: '#a86bff' },
  { id: 'analise', label: 'ANÁLISE', cor: '#ffab2e' },
  { id: 'ocorrencia', label: 'OCORRÊNCIA', cor: '#ff2d3f' },
  { id: 'localizacao', label: 'LOCALIZAÇÃO', cor: '#2ea6ff' },
  { id: 'recurso', label: 'RECURSO', cor: '#2ea6ff' },
  { id: 'atendimento', label: 'ATENDIMENTO', cor: '#26e08a' },
];

const ALTURA = 42;
const X = 26;

export default function IntelNetwork() {
  const intelStep = useSim((s) => s.intelStep);
  const intelPulse = useSim((s) => s.intelPulse);
  const root = useRef<HTMLDivElement>(null);

  /* luz percorre a rede a cada novo evento */
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || intelStep < 0) return;
    const ctx = gsap.context(() => {
      const alvoY = 20 + intelStep * ALTURA;
      gsap.fromTo(
        '.intel-luz',
        { attr: { cy: 20 }, opacity: 0 },
        { attr: { cy: alvoY }, opacity: 1, duration: 0.9, ease: 'power2.inOut' },
      );
      gsap.to('.intel-luz', { opacity: 0, duration: 0.5, delay: 0.9 });
      gsap.fromTo(
        `.intel-no-${intelStep}`,
        { scale: 0.6, opacity: 0.4 },
        { scale: 1, opacity: 1, duration: 0.7, ease: 'back.out(3)', transformOrigin: 'center' },
      );
      gsap.fromTo(
        `.intel-halo-${intelStep}`,
        { attr: { r: 5 }, opacity: 0.9 },
        { attr: { r: 17 }, opacity: 0, duration: 1.3, ease: 'power2.out' },
      );
    }, el);
    return () => ctx.revert();
  }, [intelStep, intelPulse]);

  return (
    <div ref={root}>
      <Panel
        titulo="Rede de inteligência"
        accent="#a86bff"
        right={<Network size={12} className="text-[var(--color-nx-violet)]" />}
      >
        <div className="flex gap-2">
          <svg viewBox={`0 0 52 ${20 + NOS.length * ALTURA}`} width="52" className="shrink-0">
            <defs>
              <linearGradient id="intelLinha" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(168,107,255,0.55)" />
                <stop offset="100%" stopColor="rgba(38,224,138,0.4)" />
              </linearGradient>
            </defs>

            {/* trilha */}
            <line
              x1={X}
              y1={20}
              x2={X}
              y2={20 + (NOS.length - 1) * ALTURA}
              stroke="url(#intelLinha)"
              strokeWidth="1.5"
              strokeDasharray="3 4"
            />

            {NOS.map((n, i) => {
              const y = 20 + i * ALTURA;
              const ativo = i <= intelStep;
              return (
                <g key={n.id}>
                  <circle className={`intel-halo-${i}`} cx={X} cy={y} r="5" fill="none" stroke={n.cor} strokeWidth="1.2" opacity="0" />
                  <circle
                    className={`intel-no-${i}`}
                    cx={X}
                    cy={y}
                    r="6.5"
                    fill={ativo ? n.cor : '#0d121a'}
                    stroke={ativo ? n.cor : 'rgba(140,170,205,0.3)'}
                    strokeWidth="1.4"
                    opacity={ativo ? 1 : 0.5}
                    style={ativo ? { filter: `drop-shadow(0 0 6px ${n.cor})` } : undefined}
                  />
                  {i === intelStep && <circle cx={X} cy={y} r="2.4" fill="#fff" />}
                </g>
              );
            })}

            <circle className="intel-luz" cx={X} cy={20} r="3.4" fill="#ffffff" opacity="0" style={{ filter: 'drop-shadow(0 0 8px #fff)' }} />
          </svg>

          <ul className="flex-1 space-y-0" style={{ marginTop: 6 }}>
            {NOS.map((n, i) => {
              const ativo = i <= intelStep;
              const atual = i === intelStep;
              return (
                <li key={n.id} style={{ height: ALTURA }} className="flex flex-col justify-center">
                  <span
                    className="num text-[10.5px] font-bold tracking-[0.18em] transition-colors duration-500"
                    style={{ color: atual ? '#fff' : ativo ? n.cor : 'var(--color-fog)' }}
                  >
                    {n.label}
                  </span>
                  <span className="num text-[8.5px] tracking-[0.12em] text-[var(--color-fog)] uppercase">
                    {ativo ? (atual ? 'processando nó' : 'concluído') : 'aguardando'}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="num mt-1 text-[9px] leading-relaxed tracking-[0.06em] text-[var(--color-fog)]">
          Grafo narrativo do fluxo interno da simulação — nenhum dado externo alimenta estes nós.
        </p>
      </Panel>
    </div>
  );
}
