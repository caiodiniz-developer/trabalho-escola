import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { audio } from '../audio/engine';
import { useSim } from '../sim/store';

const MODULOS = [
  'MAPA',
  'CENTRAL DE COMUNICAÇÕES',
  'MÓDULO DE OCORRÊNCIAS',
  'SISTEMA DE DESPACHO',
  'INTELIGÊNCIA',
  'MOTOR 3D',
  'SIMULAÇÃO',
];

const EQUIPE = ['Beatriz L', 'Yasmin B', 'Arthur F', 'Caio D', 'Lucas A', 'Murilo T', 'Vitor P'];

const LARGURA = 30;
const pontilhado = (nome: string) => nome + '.'.repeat(Math.max(3, LARGURA - nome.length));

export default function BootSequence({ onComplete }: { onComplete: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [percent, setPercent] = useState(0);
  const sound = useSim((s) => s.sound);

  /* --------- campo de partículas --------- */
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    let raf = 0;
    const resize = () => {
      cv.width = cv.clientWidth * Math.min(2, devicePixelRatio);
      cv.height = cv.clientHeight * Math.min(2, devicePixelRatio);
    };
    resize();
    window.addEventListener('resize', resize);

    const N = 190;
    const ps = Array.from({ length: N }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00035,
      vy: (Math.random() - 0.5) * 0.00035,
      r: 0.4 + Math.random() * 1.6,
      a: 0.1 + Math.random() * 0.6,
    }));

    const draw = () => {
      raf = requestAnimationFrame(draw);
      const w = cv.width;
      const h = cv.height;
      ctx.clearRect(0, 0, w, h);
      for (const p of ps) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > 1) p.vx *= -1;
        if (p.y < 0 || p.y > 1) p.vy *= -1;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.r * devicePixelRatio, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(150,190,240,${p.a})`;
        ctx.fill();
      }
      // linhas de conexão
      ctx.lineWidth = 0.6 * devicePixelRatio;
      for (let i = 0; i < N; i += 3) {
        for (let j = i + 1; j < Math.min(i + 8, N); j++) {
          const dx = (ps[i].x - ps[j].x) * w;
          const dy = (ps[i].y - ps[j].y) * h;
          const d = Math.hypot(dx, dy);
          if (d < 120 * devicePixelRatio) {
            ctx.strokeStyle = `rgba(90,140,200,${0.14 * (1 - d / (120 * devicePixelRatio))})`;
            ctx.beginPath();
            ctx.moveTo(ps[i].x * w, ps[i].y * h);
            ctx.lineTo(ps[j].x * w, ps[j].y * h);
            ctx.stroke();
          }
        }
      }
    };
    draw();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  /* --------- timeline cinematográfica --------- */
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;

    let atalho = () => {};
    const ctx = gsap.context(() => {
      // a abertura mantém toda a coreografia, só que num passo mais vivo
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.timeScale(1.8);

      // clicar ou apertar qualquer tecla corre o resto da abertura
      const correr = () => tl.timeScale(6);
      window.addEventListener('pointerdown', correr, { once: true });
      window.addEventListener('keydown', correr, { once: true });
      atalho = () => {
        window.removeEventListener('pointerdown', correr);
        window.removeEventListener('keydown', correr);
      };

      // 1. tela preta → partículas
      tl.set('.boot-particles', { opacity: 0 })
        .set('.boot-scanner', { opacity: 0, top: '-2%' })
        .set('.boot-title', { opacity: 0 })
        .set('.boot-sub', { opacity: 0, letterSpacing: '0.9em' })
        .set('.boot-linha', { opacity: 0, x: -14 })
        .set('.boot-ok', { opacity: 0 })
        .set('.boot-init', { opacity: 0 })
        .set('.boot-progress-wrap', { opacity: 0 })
        .set('.boot-frame', { opacity: 0, scale: 1.04 })
        .set('.boot-warn', { opacity: 0 })
        .set('.boot-creditos', { opacity: 0 })
        .set('.boot-nome', { opacity: 0, y: 8 });

      tl.to('.boot-particles', { opacity: 1, duration: 1.5 }, 0.25);

      // 2. scanner atravessa a tela
      tl.to('.boot-scanner', { opacity: 1, duration: 0.25 }, 0.9)
        .to('.boot-scanner', { top: '102%', duration: 1.5, ease: 'power2.inOut' }, 0.9)
        .to('.boot-scanner', { opacity: 0, duration: 0.3 }, 2.2);

      tl.to('.boot-frame', { opacity: 1, scale: 1, duration: 1.2 }, 1.4);

      // 3. NEXUS
      tl.fromTo(
        '.boot-title',
        { opacity: 0, filter: 'blur(14px)', scale: 1.16, letterSpacing: '0.5em' },
        { opacity: 1, filter: 'blur(0px)', scale: 1, letterSpacing: '0.22em', duration: 1.5, ease: 'expo.out' },
        1.7,
      );
      tl.to('.boot-sub', { opacity: 1, letterSpacing: '0.42em', duration: 1.1 }, 2.4);
      tl.to('.boot-warn', { opacity: 1, duration: 0.8 }, 2.9);

      // créditos entram nome a nome
      tl.to('.boot-creditos', { opacity: 1, duration: 0.5 }, 2.6);
      tl.to('.boot-nome', { opacity: 1, y: 0, duration: 0.5, stagger: 0.09, ease: 'power2.out' }, 2.7);

      // 4. INICIALIZANDO SISTEMA
      tl.to('.boot-init', { opacity: 1, duration: 0.4 }, 3.3);

      MODULOS.forEach((_, i) => {
        const at = 3.6 + i * 0.34;
        tl.to(`.boot-linha-${i}`, { opacity: 1, x: 0, duration: 0.3 }, at);
        tl.to(
          `.boot-ok-${i}`,
          {
            opacity: 1,
            duration: 0.18,
            onStart: () => {
              if (useSim.getState().sound) audio.uiTick();
            },
          },
          at + 0.2,
        );
      });

      const fim = 3.6 + MODULOS.length * 0.34;

      // 5. progresso até 100%
      tl.to('.boot-progress-wrap', { opacity: 1, duration: 0.3 }, fim - 0.4);
      const contador = { v: 0 };
      tl.to(
        contador,
        {
          v: 100,
          duration: 1.5,
          ease: 'power1.inOut',
          onUpdate: () => setPercent(Math.round(contador.v)),
        },
        fim - 0.2,
      );
      tl.to('.boot-progress-fill', { width: '100%', duration: 1.5, ease: 'power1.inOut' }, fim - 0.2);

      // 6. transição cinematográfica
      tl.to('.boot-flash', { opacity: 1, duration: 0.1 }, fim + 1.45)
        .to('.boot-flash', { opacity: 0, duration: 0.45 }, fim + 1.55)
        .to(
          '.boot-content',
          { scale: 1.35, opacity: 0, filter: 'blur(18px)', duration: 1.0, ease: 'power3.in' },
          fim + 1.42,
        )
        .to('.boot-particles', { opacity: 0, duration: 0.8 }, fim + 1.5)
        .to('.boot-creditos', { opacity: 0, y: 14, duration: 0.6, ease: 'power2.in' }, fim + 1.42)
        .to(
          el,
          {
            opacity: 0,
            duration: 0.7,
            ease: 'power2.inOut',
            onStart: () => {
              if (useSim.getState().sound) audio.boot();
            },
            onComplete: () => onComplete(),
          },
          fim + 2.0,
        );
    }, el);

    return () => {
      atalho();
      ctx.revert();
    };
  }, [onComplete]);

  return (
    <div
      ref={root}
      className="fixed inset-0 z-[200] overflow-hidden bg-[#04060a] scanlines"
      role="status"
      aria-label="Inicializando simulação NEXUS"
    >
      <canvas ref={canvas} className="boot-particles absolute inset-0 h-full w-full" />
      <div className="noise-layer" />

      {/* linha de varredura */}
      <div
        className="boot-scanner pointer-events-none absolute left-0 h-[2px] w-full"
        style={{
          background: 'linear-gradient(90deg, transparent, rgba(46,166,255,0.9), rgba(255,255,255,0.95), rgba(46,166,255,0.9), transparent)',
          boxShadow: '0 0 30px 6px rgba(46,166,255,0.35)',
        }}
      />

      {/* moldura HUD */}
      <div className="boot-frame pointer-events-none absolute inset-6 border border-[rgba(120,150,190,0.16)] md:inset-10">
        <span className="absolute -top-px -left-px h-5 w-5 border-t border-l border-[rgba(46,166,255,0.6)]" />
        <span className="absolute -top-px -right-px h-5 w-5 border-t border-r border-[rgba(46,166,255,0.6)]" />
        <span className="absolute -bottom-px -left-px h-5 w-5 border-b border-l border-[rgba(46,166,255,0.6)]" />
        <span className="absolute -bottom-px -right-px h-5 w-5 border-b border-r border-[rgba(46,166,255,0.6)]" />
      </div>

      <div className="boot-content relative z-10 flex h-full w-full flex-col items-center justify-center px-6">
        <h1
          className="boot-title glitch font-[var(--font-display)] text-[15vw] leading-none font-bold text-white md:text-[9vw]"
          data-text="NEXUS"
        >
          NEXUS
        </h1>
        <p className="boot-sub num mt-2 text-[10px] text-[var(--color-mist)] uppercase md:text-xs">
          Central de Operações
        </p>
        <p className="boot-warn num mt-3 border border-[rgba(255,45,63,0.35)] bg-[rgba(255,45,63,0.06)] px-3 py-1 text-[9px] tracking-[0.24em] text-[var(--color-nx-red)] uppercase">
          Simulação Acadêmica — Dados 100% Fictícios
        </p>

        <div className="mt-10 w-full max-w-[520px]">
          <p className="boot-init num mb-3 text-[10px] tracking-[0.3em] text-[var(--color-fog)] uppercase">
            Inicializando sistema...
          </p>
          <ul className="num space-y-[6px] text-[11px] md:text-[12px]">
            {MODULOS.map((m, i) => (
              <li key={m} className={`boot-linha boot-linha-${i} flex items-baseline gap-2 text-[var(--color-mist)]`}>
                <span className="truncate whitespace-pre">{pontilhado(m)}</span>
                <span className={`boot-ok boot-ok-${i} text-[var(--color-nx-green)] text-glow-green`}>OK</span>
              </li>
            ))}
          </ul>

          <div className="boot-progress-wrap mt-7">
            <div className="mb-1.5 flex items-baseline justify-between">
              <span className="hud-label">Carga do núcleo</span>
              <span className="num text-lg font-bold text-white">{percent}%</span>
            </div>
            <div className="h-[3px] w-full bg-[rgba(255,255,255,0.07)]">
              <div
                className="boot-progress-fill h-full w-0"
                style={{
                  background: 'linear-gradient(90deg, #2ea6ff, #ffab2e)',
                  boxShadow: '0 0 14px rgba(46,166,255,0.6)',
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* créditos da equipe */}
      <div className="boot-creditos pointer-events-none absolute inset-x-0 bottom-6 z-10 px-6 text-center md:bottom-9">
        <div className="hud-label mb-1.5">Trabalho feito por</div>
        <p className="num mx-auto max-w-[640px] text-[10.5px] leading-relaxed tracking-[0.16em] text-[var(--color-mist)] uppercase md:text-[11.5px] md:tracking-[0.2em]">
          {EQUIPE.map((nome, i) => (
            <span key={nome} className="boot-nome inline-block">
              {nome}
              {i < EQUIPE.length - 1 && <span className="mx-1.5 text-[var(--color-ash)]">·</span>}
            </span>
          ))}
        </p>
      </div>

      <div className="boot-flash pointer-events-none absolute inset-0 bg-white opacity-0" />
    </div>
  );
}
