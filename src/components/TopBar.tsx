import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { Activity, Gauge, Play, Square, Moon, Sun, CloudRain } from 'lucide-react';
import { useSim } from '../sim/store';
import { hhmmss } from '../data/incidents';
import { CIDADE } from '../data/locations';

const DATA_SIM = '08 AGO 2026';

export default function TopBar({ onAbrirAviso }: { onAbrirAviso: () => void }) {
  const simTime = useSim((s) => s.simTime);
  const speed = useSim((s) => s.speed);
  const setSpeed = useSim((s) => s.setSpeed);
  const demo = useSim((s) => s.demo);
  const setDemo = useSim((s) => s.setDemo);
  const iniciarDemonstracao = useSim((s) => s.iniciarDemonstracao);
  const turno = useSim((s) => s.turno);
  const setTurno = useSim((s) => s.setTurno);
  const chuva = useSim((s) => s.chuva);
  const toggleChuva = useSim((s) => s.toggleChuva);
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-top]', { y: -20, opacity: 0, duration: 0.7, stagger: 0.07, ease: 'expo.out', delay: 0.2 });
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <header
      ref={root}
      className="relative z-50 flex h-[52px] shrink-0 items-center gap-2.5 border-b sm:gap-4 border-[var(--hud-line)] bg-[rgba(6,9,13,0.94)] px-3 backdrop-blur-md sm:px-4"
    >
      <div className="flex items-center gap-2.5" data-top>
        <div className="relative grid h-7 w-7 place-items-center border border-[rgba(46,166,255,0.4)] bg-[rgba(46,166,255,0.07)]">
          <Activity size={13} className="text-[var(--color-nx-blue)]" />
          <span className="pulse-ring absolute inset-0 border border-[rgba(46,166,255,0.5)]" />
        </div>
        <h1 className="font-[var(--font-display)] text-[17px] leading-none font-bold tracking-[0.22em] sm:text-[19px] sm:tracking-[0.3em] text-white">
          NEXUS
        </h1>
      </div>

      <span className="hidden h-6 w-px bg-[var(--hud-line)] sm:block" />

      <span
        className="num hidden items-center gap-1.5 text-[9.5px] tracking-[0.2em] text-[var(--color-nx-green)] uppercase sm:flex"
        data-top
      >
        <span className="blink inline-block h-[6px] w-[6px] rounded-full bg-[var(--color-nx-green)] shadow-[0_0_10px_#26e08a]" />
        Sistema Online
      </span>

      <button
        onClick={onAbrirAviso}
        data-top
        className="num hidden border border-[rgba(255,45,63,0.4)] bg-[rgba(255,45,63,0.07)] px-2 py-1 text-[9.5px] tracking-[0.2em] text-[var(--color-nx-red)] uppercase transition hover:bg-[rgba(255,45,63,0.15)] md:block"
      >
        Simulação Ativa
      </button>

      <span className="num hidden text-[9.5px] tracking-[0.2em] text-[var(--color-fog)] uppercase lg:block" data-top>
        {CIDADE}
      </span>

      <div className="ml-auto flex items-center gap-3 md:gap-4">
        {/* modo apresentação */}
        <button
          data-top
          onClick={() => (demo ? setDemo(false) : iniciarDemonstracao())}
          title={demo ? 'Sair do modo demonstração' : 'Roda a narrativa completa para a apresentação'}
          className="num flex items-center gap-1.5 border px-2.5 py-1.5 text-[9.5px] tracking-[0.18em] uppercase transition"
          style={{
            borderColor: demo ? 'rgba(38,224,138,0.6)' : 'rgba(140,170,205,0.24)',
            background: demo ? 'rgba(38,224,138,0.12)' : 'transparent',
            color: demo ? '#26e08a' : 'var(--color-mist)',
            boxShadow: demo ? '0 0 22px -8px #26e08a' : 'none',
          }}
        >
          {demo ? <Square size={11} /> : <Play size={11} />}
          <span className="hidden sm:inline">{demo ? 'Demonstração ativa' : 'Iniciar demonstração'}</span>
        </button>

        <button
          data-top
          onClick={() => setTurno(turno === 'noite' ? 'manha' : 'noite')}
          title="Alterna o turno (T)"
          className="num grid h-7 w-7 place-items-center border transition"
          style={{
            borderColor: turno === 'manha' ? 'rgba(255,171,46,0.5)' : 'rgba(140,170,205,0.24)',
            color: turno === 'manha' ? '#ffab2e' : 'var(--color-mist)',
            background: turno === 'manha' ? 'rgba(255,171,46,0.1)' : 'transparent',
          }}
        >
          {turno === 'manha' ? <Sun size={13} /> : <Moon size={13} />}
        </button>

        <button
          data-top
          onClick={toggleChuva}
          title="Chuva simulada (H)"
          className="num grid h-7 w-7 place-items-center border transition"
          style={{
            borderColor: chuva ? 'rgba(46,166,255,0.5)' : 'rgba(140,170,205,0.24)',
            color: chuva ? '#2ea6ff' : 'var(--color-mist)',
            background: chuva ? 'rgba(46,166,255,0.1)' : 'transparent',
          }}
        >
          <CloudRain size={13} />
        </button>

        <div className="hidden items-center gap-1 sm:flex" data-top>
          <Gauge size={12} className="mr-0.5 text-[var(--color-ash)]" />
          {[1, 2, 4].map((v) => (
            <button
              key={v}
              onClick={() => setSpeed(v)}
              className="num border px-1.5 py-[2px] text-[9px] transition"
              style={{
                borderColor: speed === v ? 'rgba(255,171,46,0.55)' : 'rgba(140,170,205,0.16)',
                color: speed === v ? '#ffab2e' : 'var(--color-fog)',
                background: speed === v ? 'rgba(255,171,46,0.1)' : 'transparent',
              }}
            >
              {v}x
            </button>
          ))}
        </div>

        <div className="text-right leading-none" data-top>
          <div className="num text-[16px] font-bold tracking-[0.06em] text-white tabular-nums sm:text-[20px] sm:tracking-[0.08em]">{hhmmss(simTime)}</div>
          <div className="hud-label mt-[3px]">{DATA_SIM}</div>
        </div>
      </div>
    </header>
  );
}
