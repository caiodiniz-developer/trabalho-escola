import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { X, Keyboard } from 'lucide-react';
import { useSim } from '../sim/store';

const GRUPOS = [
  {
    titulo: 'Central',
    itens: [
      ['?', 'abre e fecha esta ajuda'],
      ['Esc', 'sai da missão → do modo mapa → da gaveta → da seleção'],
      ['R', 'relatório da sessão'],
      ['T', 'alterna turno (noite / manhã)'],
      ['H', 'liga e desliga a chuva'],
      ['L', 'linha do tempo da sessão'],
    ],
  },
  {
    titulo: 'Mapa',
    itens: [
      ['arrastar', 'move o mapa'],
      ['Shift + arrastar', 'orbita a câmera'],
      ['roda do mouse', 'zoom'],
      ['⛶', 'expande o mapa para a tela inteira'],
    ],
  },
  {
    titulo: 'Missão 3D',
    itens: [
      ['W A S D', 'conduzir'],
      ['Espaço', 'freio de mão'],
      ['C', 'troca a câmera (perseguição · capô · aérea)'],
      ['L', 'liga e desliga a sinalização'],
      ['Esc', 'abandona a missão'],
    ],
  },
];

/** Cartão de atalhos — útil quando outra pessoa da equipe apresenta. */
export default function AjudaAtalhos() {
  const aberta = useSim((s) => s.ajudaAberta);
  const fechar = useSim((s) => s.setAjuda);
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!aberta || !root.current) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.fromTo('.aj-bg', { opacity: 0 }, { opacity: 1, duration: 0.3 })
        .fromTo(
          '.aj-card',
          { opacity: 0, y: 22, scale: 0.97, filter: 'blur(10px)' },
          { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.6 },
          0.04,
        )
        .from('[data-aj]', { opacity: 0, y: 12, duration: 0.4, stagger: 0.05 }, 0.2);
    }, root);
    return () => ctx.revert();
  }, [aberta]);

  if (!aberta) return null;

  return (
    <div ref={root} className="fixed inset-0 z-[150] grid place-items-center p-3 sm:p-5">
      <div className="aj-bg absolute inset-0 bg-[rgba(3,5,8,0.86)] backdrop-blur-sm" onClick={() => fechar(false)} />

      <div className="aj-card hud-panel corner-brackets relative max-h-[90svh] w-full max-w-[660px] overflow-y-auto">
        <div className="h-[3px] w-full bg-gradient-to-r from-[var(--color-nx-blue)] to-transparent" />

        <header className="flex items-center justify-between gap-3 border-b border-[var(--hud-line)] px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <Keyboard size={17} className="text-[var(--color-nx-blue)]" />
            <h2 className="font-[var(--font-display)] text-[21px] leading-none font-bold tracking-[0.18em] text-white">
              ATALHOS
            </h2>
          </div>
          <button
            onClick={() => fechar(false)}
            className="grid h-7 w-7 place-items-center border border-[var(--hud-line)] text-[var(--color-fog)] transition hover:text-white"
            aria-label="Fechar ajuda"
          >
            <X size={14} />
          </button>
        </header>

        <div className="grid gap-4 px-4 py-4 sm:grid-cols-3 sm:px-5">
          {GRUPOS.map((g) => (
            <div key={g.titulo} data-aj>
              <div className="hud-label mb-2">{g.titulo}</div>
              <ul className="space-y-1.5">
                {g.itens.map(([tecla, desc]) => (
                  <li key={tecla} className="leading-tight">
                    <span className="num inline-block border border-[var(--hud-line)] bg-[rgba(255,255,255,0.03)] px-1.5 py-[2px] text-[9.5px] font-bold tracking-[0.1em] text-white">
                      {tecla}
                    </span>
                    <span className="mt-1 block text-[11px] text-[var(--color-mist)]">{desc}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-[var(--hud-line)] px-4 py-2.5 sm:px-5">
          <span className="num text-[8.5px] tracking-[0.16em] text-[var(--color-fog)] uppercase">
            Pressione ? a qualquer momento para reabrir
          </span>
        </div>
      </div>
    </div>
  );
}
