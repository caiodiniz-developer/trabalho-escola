import { useLayoutEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { X } from 'lucide-react';

/**
 * Gaveta lateral animada — mantém a interface principal limpa,
 * trazendo os módulos secundários só quando são pedidos.
 */
export default function Drawer({
  aberto,
  titulo,
  onFechar,
  children,
  largura = 372,
  lado = 'esquerda',
  z = 40,
}: {
  aberto: boolean;
  titulo: string;
  onFechar: () => void;
  children: ReactNode;
  largura?: number;
  lado?: 'esquerda' | 'direita';
  z?: number;
}) {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!aberto || !root.current) return;
    const sinal = lado === 'esquerda' ? -1 : 1;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.fromTo(
        '.drawer-corpo',
        { x: sinal * 40, opacity: 0, filter: 'blur(10px)' },
        { x: 0, opacity: 1, filter: 'blur(0px)', duration: 0.65 },
      )
        .fromTo('.drawer-regua', { scaleY: 0 }, { scaleY: 1, duration: 0.5, ease: 'power3.out' }, 0.05)
        .from('.drawer-conteudo > *', { opacity: 0, y: 18, duration: 0.45, stagger: 0.07 }, 0.18);
    }, root);
    return () => ctx.revert();
  }, [aberto, lado]);

  if (!aberto) return null;

  return (
    <div
      ref={root}
      className="pointer-events-none absolute inset-y-0"
      style={lado === 'esquerda' ? { left: 0, zIndex: z } : { right: 0, zIndex: z }}
    >
      <div
        className="drawer-corpo pointer-events-auto flex h-full flex-col border-[var(--hud-line)] bg-[rgba(6,9,13,0.94)] backdrop-blur-xl"
        style={{
          width: `min(${largura}px, 88vw)`,
          borderRightWidth: lado === 'esquerda' ? 1 : 0,
          borderLeftWidth: lado === 'direita' ? 1 : 0,
          boxShadow: `${lado === 'esquerda' ? '' : '-'}22px 0 60px -30px rgba(0,0,0,0.9)`,
        }}
      >
        <span
          className="drawer-regua absolute inset-y-0 w-[2px] origin-top bg-gradient-to-b from-[var(--color-nx-blue)] via-[rgba(46,166,255,0.25)] to-transparent"
          style={lado === 'esquerda' ? { right: 0 } : { left: 0 }}
        />
        <header className="flex shrink-0 items-center justify-between border-b border-[var(--hud-line)] px-4 py-3">
          <h2 className="num text-[11px] tracking-[0.26em] text-white uppercase">{titulo}</h2>
          <button
            onClick={onFechar}
            className="grid h-7 w-7 place-items-center border border-[var(--hud-line)] text-[var(--color-fog)] transition hover:border-[rgba(255,45,63,0.5)] hover:text-white"
            aria-label="Fechar painel"
          >
            <X size={13} />
          </button>
        </header>
        <div className="drawer-conteudo flex-1 space-y-2.5 overflow-y-auto p-2.5">{children}</div>
      </div>
    </div>
  );
}
