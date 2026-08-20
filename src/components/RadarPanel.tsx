import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Radar as RadarIcon } from 'lucide-react';
import { useSim } from '../sim/store';
import { STATUS_COLOR } from '../data/incidents';
import { AGENT_STATUS_COLOR } from '../data/agents';
import { Panel } from './ui';

const R = 96; // raio em px do desenho
const CX = 104;
const CY = 104;
const MUNDO = 1000;

const map = (v: number) => (v / MUNDO) * R;

export default function RadarPanel() {
  const msg = useSim((s) => s.radar.msg);
  const msgLevel = useSim((s) => s.radar.msgLevel);
  const lastDetect = useSim((s) => s.radar.lastDetect);
  const sweep = useRef<SVGGElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [angulo, setAngulo] = useState(0);
  const [blips, setBlips] = useState<{ id: string; x: number; y: number; cor: string; tipo: string }[]>([]);

  /* atualiza os pontos a ~6 Hz para manter leve */
  useEffect(() => {
    const timer = window.setInterval(() => {
      const s = useSim.getState();
      setAngulo(Math.round(s.radar.angle));
      const out: { id: string; x: number; y: number; cor: string; tipo: string }[] = [];
      for (const i of s.incidents.slice(0, 14)) {
        out.push({ id: `i${i.id}`, x: CX + map(i.pos.x), y: CY + map(i.pos.z), cor: STATUS_COLOR[i.status], tipo: 'inc' });
      }
      for (const a of s.agents) {
        out.push({ id: `a${a.id}`, x: CX + map(a.pos.x), y: CY + map(a.pos.z), cor: AGENT_STATUS_COLOR[a.status], tipo: 'ag' });
      }
      for (const c of s.comms.slice(0, 8)) {
        out.push({ id: `c${c.id}`, x: CX + map(c.pos.x), y: CY + map(c.pos.z), cor: '#a86bff', tipo: 'cm' });
      }
      setBlips(out);
    }, 160);
    return () => window.clearInterval(timer);
  }, []);

  /* varredura contínua */
  useLayoutEffect(() => {
    const el = sweep.current;
    if (!el) return;
    const tw = gsap.to(el, {
      rotation: 360,
      duration: 5.6,
      repeat: -1,
      ease: 'none',
      transformOrigin: `${CX}px ${CY}px`,
      svgOrigin: `${CX} ${CY}`,
    });
    return () => {
      tw.kill();
    };
  }, []);

  /* pulso quando o radar detecta */
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || msgLevel === 'idle') return;
    const ctx = gsap.context(() => {
      gsap.fromTo('.radar-msg', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' });
      gsap.fromTo('.radar-ping', { scale: 0.2, opacity: 0.9 }, { scale: 1.6, opacity: 0, duration: 1.6, ease: 'power2.out' });
    }, el);
    return () => ctx.revert();
  }, [msgLevel, lastDetect]);

  const corMsg =
    msgLevel === 'detect' ? '#ff2d3f' : msgLevel === 'proc' ? '#ffab2e' : msgLevel === 'ok' ? '#26e08a' : '#6b7a8c';

  return (
    <div ref={root}>
      <Panel
        titulo="Radar de setor"
        accent="#26e08a"
        right={<RadarIcon size={12} className="text-[var(--color-nx-green)]" />}
      >
        <div className="relative mx-auto w-[208px]">
          <svg viewBox="0 0 208 208" className="w-full">
            <defs>
              <radialGradient id="radarBg" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#0d1a16" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#05070a" stopOpacity="0.95" />
              </radialGradient>
              <linearGradient id="sweepGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#26e08a" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#26e08a" stopOpacity="0" />
              </linearGradient>
            </defs>

            <circle cx={CX} cy={CY} r={R} fill="url(#radarBg)" stroke="rgba(38,224,138,0.28)" />
            {[0.25, 0.5, 0.75].map((k) => (
              <circle key={k} cx={CX} cy={CY} r={R * k} fill="none" stroke="rgba(38,224,138,0.14)" strokeDasharray="2 4" />
            ))}
            <line x1={CX - R} y1={CY} x2={CX + R} y2={CY} stroke="rgba(38,224,138,0.14)" />
            <line x1={CX} y1={CY - R} x2={CX} y2={CY + R} stroke="rgba(38,224,138,0.14)" />

            {/* varredura */}
            <g ref={sweep}>
              <path d={`M ${CX} ${CY} L ${CX + R} ${CY} A ${R} ${R} 0 0 0 ${CX + R * Math.cos(-0.9)} ${CY + R * Math.sin(-0.9)} Z`} fill="url(#sweepGrad)" />
              <line x1={CX} y1={CY} x2={CX + R} y2={CY} stroke="#26e08a" strokeWidth="1.2" opacity="0.9" />
            </g>

            {/* pontos */}
            {blips.map((b) => {
              const d = Math.hypot(b.x - CX, b.y - CY);
              if (d > R - 3) return null;
              return (
                <g key={b.id}>
                  {b.tipo === 'inc' && <circle cx={b.x} cy={b.y} r="5.5" fill={b.cor} opacity="0.16" />}
                  {b.tipo === 'ag' ? (
                    <rect
                      x={b.x - 2.2}
                      y={b.y - 2.2}
                      width="4.4"
                      height="4.4"
                      fill={b.cor}
                      transform={`rotate(45 ${b.x} ${b.y})`}
                    />
                  ) : (
                    <circle cx={b.x} cy={b.y} r={b.tipo === 'inc' ? 2.6 : 1.8} fill={b.cor} />
                  )}
                </g>
              );
            })}

            {/* ping de detecção */}
            <circle className="radar-ping" cx={CX} cy={CY} r={R * 0.6} fill="none" stroke={corMsg} strokeWidth="1.5" opacity="0" style={{ transformOrigin: `${CX}px ${CY}px` }} />

            {/* coordenadas fictícias */}
            <text x={CX} y={16} textAnchor="middle" className="num" fill="rgba(140,170,205,0.5)" fontSize="8" letterSpacing="2">
              N
            </text>
            <text x={CX} y={202} textAnchor="middle" className="num" fill="rgba(140,170,205,0.5)" fontSize="8" letterSpacing="2">
              S
            </text>
            <text x={8} y={CY + 3} className="num" fill="rgba(140,170,205,0.5)" fontSize="8" letterSpacing="2">
              O
            </text>
            <text x={194} y={CY + 3} className="num" fill="rgba(140,170,205,0.5)" fontSize="8" letterSpacing="2">
              L
            </text>
          </svg>
        </div>

        <div className="mt-2 space-y-1.5">
          <div
            className="radar-msg num border px-2 py-1.5 text-center text-[10px] tracking-[0.18em] uppercase"
            style={{ borderColor: `${corMsg}55`, color: corMsg, background: `${corMsg}0f` }}
          >
            {msg}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Coord rotulo="Setor" valor="NA-04 [FICTÍCIO]" />
            <Coord rotulo="Varredura" valor={`${angulo}°`} />
          </div>
        </div>
      </Panel>
    </div>
  );
}

function Coord({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="border-l border-[var(--hud-line)] pl-2">
      <div className="hud-label">{rotulo}</div>
      <div className="num text-[10.5px] text-[var(--color-mist)]">{valor}</div>
    </div>
  );
}
