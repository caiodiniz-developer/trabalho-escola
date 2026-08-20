import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';

/* ---------------- Painel base do HUD ---------------- */
export function Panel({
  titulo,
  right,
  children,
  className = '',
  bodyClass = '',
  accent = 'rgba(140,170,205,0.28)',
}: {
  titulo?: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClass?: string;
  accent?: string;
}) {
  return (
    <section className={`hud-panel corner-brackets relative ${className}`}>
      {titulo && (
        <header className="flex items-center justify-between gap-2 border-b border-[var(--hud-line)] px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-[9px] w-[2px] shrink-0" style={{ background: accent }} />
            <h2 className="hud-label truncate">{titulo}</h2>
          </div>
          {right}
        </header>
      )}
      <div className={bodyClass || 'p-3'}>{children}</div>
    </section>
  );
}

/* ---------------- Barra de progresso animada ---------------- */
export function Bar({
  valor,
  cor = '#ffab2e',
  altura = 6,
  segmentos = 10,
}: {
  valor: number;
  cor?: string;
  altura?: number;
  segmentos?: number;
}) {
  const cheios = Math.round((valor / 100) * segmentos);
  return (
    <div className="flex gap-[3px]" style={{ height: altura }} aria-hidden>
      {Array.from({ length: segmentos }).map((_, i) => (
        <span
          key={i}
          className="flex-1 transition-all duration-500"
          style={{
            background: i < cheios ? cor : 'rgba(255,255,255,0.07)',
            boxShadow: i < cheios ? `0 0 8px -2px ${cor}` : 'none',
            transitionDelay: `${i * 24}ms`,
          }}
        />
      ))}
    </div>
  );
}

/* ---------------- Número que se anima (GSAP) ---------------- */
export function CountUp({
  valor,
  className = '',
  digitos = 0,
  duracao = 1.1,
}: {
  valor: number;
  className?: string;
  digitos?: number;
  duracao?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const atual = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obj = { v: atual.current };
    const tw = gsap.to(obj, {
      v: valor,
      duration: duracao,
      ease: 'power2.out',
      onUpdate: () => {
        atual.current = obj.v;
        el.textContent = obj.v.toFixed(digitos).padStart(digitos ? 0 : 2, '0');
      },
    });
    return () => {
      tw.kill();
    };
  }, [valor, digitos, duracao]);

  return <span ref={ref} className={`num ${className}`}>00</span>;
}

/* ---------------- Botão do HUD ---------------- */
export function Btn({
  children,
  onClick,
  ativo = false,
  cor = '#9aa9ba',
  className = '',
  title,
  disabled = false,
}: {
  children: ReactNode;
  onClick?: () => void;
  ativo?: boolean;
  cor?: string;
  className?: string;
  title?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`num relative border px-2.5 py-1.5 text-[10px] tracking-[0.16em] uppercase transition-all duration-200 disabled:opacity-35 disabled:cursor-not-allowed ${className}`}
      style={{
        borderColor: ativo ? cor : 'rgba(140,170,205,0.2)',
        color: ativo ? cor : 'var(--color-mist)',
        background: ativo ? `${cor}14` : 'rgba(255,255,255,0.015)',
        boxShadow: ativo ? `0 0 18px -6px ${cor}` : 'none',
      }}
    >
      {children}
    </button>
  );
}

/* ---------------- Entrada animada de itens ---------------- */
export function useStaggerIn(dep: unknown, seletor = '[data-stagger]') {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      gsap.from(seletor, {
        opacity: 0,
        y: 12,
        duration: 0.5,
        stagger: 0.045,
        ease: 'power2.out',
        clearProps: 'opacity,transform',
      });
    }, el);
    return () => ctx.revert();
  }, [dep, seletor]);
  return ref;
}

/* ---------------- Etiqueta de status ---------------- */
export function StatusTag({ cor, texto, pulse = false }: { cor: string; texto: string; pulse?: boolean }) {
  return (
    <span
      className="num inline-flex items-center gap-1.5 border px-1.5 py-[3px] text-[9px] tracking-[0.18em] uppercase"
      style={{ borderColor: `${cor}55`, color: cor, background: `${cor}12` }}
    >
      <span
        className={`inline-block h-[5px] w-[5px] rounded-full ${pulse ? 'blink' : ''}`}
        style={{ background: cor, boxShadow: `0 0 8px ${cor}` }}
      />
      {texto}
    </span>
  );
}

/* ---------------- Linha de dado rotulado ---------------- */
export function Campo({ rotulo, children, cor }: { rotulo: string; children: ReactNode; cor?: string }) {
  return (
    <div className="border-l border-[var(--hud-line)] pl-2.5" data-stagger>
      <div className="hud-label mb-0.5">{rotulo}</div>
      <div className="font-[var(--font-ui)] text-[13px] leading-snug" style={{ color: cor ?? 'var(--color-bone)' }}>
        {children}
      </div>
    </div>
  );
}
