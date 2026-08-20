import { useLayoutEffect, useRef } from 'react';
import {
  Radar,
  Activity,
  Radio,
  Network,
  Rss,
  Volume2,
  VolumeX,
  ShieldAlert,
  FileText,
  History,
  HelpCircle,
} from 'lucide-react';
import gsap from 'gsap';
import { useSim } from '../sim/store';
import type { DrawerKey } from '../types';

type Icone = typeof Radar;

const MODULOS: { key: Exclude<DrawerKey, null | 'detalhes'>; icone: Icone; label: string; cor: string }[] = [
  { key: 'radar', icone: Radar, label: 'Radar', cor: '#26e08a' },
  { key: 'comunicacoes', icone: Radio, label: 'Comunicações', cor: '#a86bff' },
  { key: 'sistema', icone: Activity, label: 'Sistema', cor: '#ffab2e' },
  { key: 'rede', icone: Network, label: 'Rede', cor: '#2ea6ff' },
  { key: 'feed', icone: Rss, label: 'Feed', cor: '#9aa9ba' },
];

export default function SideRail({ onAbrirAviso }: { onAbrirAviso: () => void }) {
  const drawer = useSim((s) => s.drawer);
  const setDrawer = useSim((s) => s.setDrawer);
  const sound = useSim((s) => s.sound);
  const toggleSound = useSim((s) => s.toggleSound);
  const playing = useSim((s) => !!s.playback?.playing);
  const alertas = useSim((s) => s.incidents.filter((i) => i.status === 'analise' || i.status === 'nova').length);
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-rail]', { x: -26, opacity: 0, duration: 0.55, stagger: 0.05, ease: 'expo.out', delay: 0.4 });
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <nav
      ref={root}
      className="relative z-50 flex w-[58px] shrink-0 flex-col items-center border-r border-[var(--hud-line)] bg-[rgba(6,9,13,0.92)] backdrop-blur-md"
    >
      {/* a lista rola quando a tela é baixa — nenhum ícone fica cortado */}
      <div className="rail-lista flex min-h-0 w-full flex-1 flex-col items-center gap-1 overflow-x-hidden overflow-y-auto py-2.5">
        <Secao titulo="Módulos" />
        {MODULOS.map(({ key, icone, label, cor }) => (
          <BotaoRail
            key={key}
            icone={icone}
            titulo={label}
            cor={cor}
            ativo={drawer === key}
            badge={key === 'comunicacoes' && playing ? '•' : key === 'radar' && alertas ? String(alertas) : null}
            onClick={() => setDrawer(drawer === key ? null : key)}
          />
        ))}

        <Secao titulo="Registros" />
        <BotaoRail
          icone={FileText}
          titulo="Relatório da sessão"
          atalho="R"
          cor="#9aa9ba"
          onClick={() => useSim.getState().setRelatorio(true)}
        />
        <BotaoRail
          icone={History}
          titulo="Linha do tempo"
          atalho="L"
          cor="#9aa9ba"
          onClick={() => useSim.getState().setLinhaTempo(!useSim.getState().linhaTempoAberta)}
        />
        <BotaoRail icone={HelpCircle} titulo="Atalhos" atalho="?" cor="#9aa9ba" onClick={() => useSim.getState().setAjuda(true)} />

        <Secao titulo="Sistema" />
        <BotaoRail
          icone={sound ? Volume2 : VolumeX}
          titulo={sound ? 'Som ligado' : 'Som desligado'}
          cor="#26e08a"
          ativo={sound}
          onClick={toggleSound}
        />
      </div>

      {/* fica sempre visível, fora da área que rola */}
      <div className="w-full shrink-0 border-t border-[var(--hud-line)] px-[9px] py-2">
        <BotaoRail icone={ShieldAlert} titulo="Sobre a simulação" cor="#ff2d3f" onClick={onAbrirAviso} />
      </div>
    </nav>
  );
}

function Secao({ titulo }: { titulo: string }) {
  return (
    <div data-rail className="group/sec relative my-1 flex h-3 w-full items-center justify-center" title={titulo}>
      <span className="h-px w-5 bg-[var(--hud-line)]" />
      <span className="num pointer-events-none absolute left-[calc(100%+6px)] z-50 border border-[var(--hud-line)] bg-[rgba(8,11,16,0.96)] px-2 py-1 text-[8px] tracking-[0.2em] whitespace-nowrap text-[var(--color-fog)] uppercase opacity-0 transition-opacity duration-150 group-hover/sec:opacity-100">
        {titulo}
      </span>
    </div>
  );
}

function BotaoRail({
  icone: Icone,
  titulo,
  atalho,
  cor,
  ativo = false,
  badge = null,
  onClick,
}: {
  icone: Icone;
  titulo: string;
  atalho?: string;
  cor: string;
  ativo?: boolean;
  badge?: string | null;
  onClick: () => void;
}) {
  return (
    <button
      data-rail
      onClick={onClick}
      aria-label={titulo}
      className="group relative grid h-9 w-9 shrink-0 place-items-center border transition-all duration-200"
      style={{
        borderColor: ativo ? cor : 'transparent',
        background: ativo ? `${cor}16` : 'transparent',
        color: ativo ? cor : 'var(--color-fog)',
        boxShadow: ativo ? `0 0 18px -6px ${cor}` : 'none',
      }}
    >
      {/* traço na borda esquerda marca o módulo aberto */}
      <span
        className="absolute top-1/2 -left-[1px] h-4 w-[2px] -translate-y-1/2 transition-all duration-200"
        style={{ background: ativo ? cor : 'transparent', boxShadow: ativo ? `0 0 8px ${cor}` : 'none' }}
      />
      <Icone size={16} className="transition-transform duration-200 group-hover:scale-110" />
      {badge && (
        <span
          className="num absolute top-[3px] right-[3px] min-w-[11px] text-[8px] leading-[11px] font-bold"
          style={{ color: cor }}
        >
          {badge}
        </span>
      )}

      <span className="pointer-events-none absolute left-[calc(100%+8px)] z-50 flex items-center gap-1.5 border border-[var(--hud-line)] bg-[rgba(8,11,16,0.97)] px-2 py-1 whitespace-nowrap opacity-0 transition-opacity duration-150 group-hover:opacity-100">
        <span className="num text-[9px] tracking-[0.16em] text-[var(--color-mist)] uppercase">{titulo}</span>
        {atalho && (
          <span className="num border border-[var(--hud-line)] px-1 text-[8px] leading-[13px] text-[var(--color-fog)]">
            {atalho}
          </span>
        )}
      </span>
    </button>
  );
}
