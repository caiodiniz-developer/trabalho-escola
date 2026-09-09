import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import {
  Check,
  AudioWaveform,
  Radar as RadarIcon,
  Binary,
  ShieldCheck,
  Fingerprint,
  ListOrdered,
} from 'lucide-react';
import { useSim } from '../sim/store';
import { TERMOS_OBSERVADOS_FICTICIOS } from '../data/transcripts';

/**
 * VERIFICAÇÃO EM TRÊS ETAPAS
 *
 * Antes de acionar um recurso, a central pede três conferências manuais.
 * Abre em tela cheia, no centro: os exercícios precisam de espaço para o
 * operador arrastar. São exercícios de interface — nenhum representa técnica
 * real de investigação: existem para mostrar que a decisão não é automática.
 *
 * São cinco exercícios no catálogo e cada ocorrência sorteia três. Com uma
 * ocorrência nova a cada dez segundos, repetir sempre os mesmos cansaria.
 */
const CATALOGO = [
  {
    id: 'sintonia',
    icone: AudioWaveform,
    titulo: 'Sintonia do canal',
    dica: 'Alinhe a onda captada com a onda de referência',
    Jogo: Osciloscopio,
  },
  {
    id: 'varredura',
    icone: RadarIcon,
    titulo: 'Varredura do setor',
    dica: 'Clique em cada sinal que a antena acender no radar',
    Jogo: Triangulacao,
  },
  {
    id: 'decodificacao',
    icone: Binary,
    titulo: 'Decodificação',
    dica: 'Abra as linhas e marque as expressões que a análise destacou',
    Jogo: Decodificacao,
  },
  {
    id: 'assinatura',
    icone: Fingerprint,
    titulo: 'Conferência de assinatura',
    dica: 'Ache, entre os quatro canais, o que repete a onda de referência',
    Jogo: Assinatura,
  },
  {
    id: 'sequencia',
    icone: ListOrdered,
    titulo: 'Ordem dos canais',
    dica: 'Repita a ordem em que os canais acenderam',
    Jogo: Sequencia,
  },
];

/** Sorteio estável: a mesma ocorrência sempre cai nos mesmos três exercícios. */
function sortearEtapas(semente: string) {
  let h = 2166136261;
  for (let i = 0; i < semente.length; i++) {
    h ^= semente.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const resto = [...CATALOGO];
  const escolhidos: typeof CATALOGO = [];
  while (escolhidos.length < 3 && resto.length) {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    const i = Math.abs(h) % resto.length;
    escolhidos.push(resto.splice(i, 1)[0]);
  }
  return escolhidos;
}

export default function VerificacaoPanel() {
  const fluxo = useSim((s) => s.fluxo);
  const concluir = useSim((s) => s.concluirMinijogo);
  const atual = Math.min(fluxo.minijogoAtual, 2);
  const etapas = useMemo(() => sortearEtapas(fluxo.incidentId ?? 'nx'), [fluxo.incidentId]);
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!root.current) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.fromTo('.verif-veu', { opacity: 0 }, { opacity: 1, duration: 0.35, ease: 'power2.out' })
        .fromTo(
          '.verif-card',
          { opacity: 0, y: 26, scale: 0.97, filter: 'blur(12px)' },
          { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.6 },
          0.05,
        );
    }, root);
    return () => ctx.revert();
  }, []);

  // cada troca de etapa recompõe só o corpo
  useLayoutEffect(() => {
    if (!root.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.verif-corpo',
        { opacity: 0, y: 16, filter: 'blur(8px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.55, ease: 'expo.out' },
      );
    }, root);
    return () => ctx.revert();
  }, [atual]);

  const etapa = etapas[atual];
  const Icone = etapa.icone;
  const Jogo = etapa.Jogo;

  return createPortal(
    <div ref={root} className="fixed inset-0 z-[140] grid place-items-center p-3 sm:p-6">
      <div className="verif-veu absolute inset-0 bg-[rgba(3,5,8,0.82)] backdrop-blur-[3px]" />

      <div className="verif-card hud-panel corner-brackets relative flex max-h-[92vh] w-full max-w-[760px] flex-col overflow-hidden">
        <div className="h-[3px] w-full bg-gradient-to-r from-[var(--color-nx-blue)] via-[var(--color-nx-green)] to-transparent" />

        <header className="flex items-center gap-3 border-b border-[var(--hud-line)] px-4 py-3 sm:px-5 sm:py-4">
          <div className="grid h-9 w-9 shrink-0 place-items-center border border-[rgba(46,166,255,0.45)] bg-[rgba(46,166,255,0.08)]">
            <ShieldCheck size={17} className="text-[var(--color-nx-blue)]" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="num text-[9px] tracking-[0.3em] text-[var(--color-nx-blue)] uppercase">
              Verificação obrigatória
            </div>
            <h2 className="font-[var(--font-display)] text-[19px] leading-tight font-bold tracking-[0.1em] text-white sm:text-[24px]">
              ETAPA {atual + 1} DE 3
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {fluxo.minijogosOk.map((ok, i) => (
              <span
                key={i}
                className="grid h-6 w-6 place-items-center rounded-full border transition-all duration-500"
                style={{
                  borderColor: ok ? '#26e08a' : i === atual ? '#2ea6ff' : 'rgba(140,170,205,0.28)',
                  background: ok ? 'rgba(38,224,138,0.18)' : 'transparent',
                  boxShadow: i === atual && !ok ? '0 0 16px -3px #2ea6ff' : 'none',
                }}
              >
                {ok ? (
                  <Check size={12} className="text-[var(--color-nx-green)]" />
                ) : (
                  <span className="num text-[10px] text-[var(--color-fog)]">{i + 1}</span>
                )}
              </span>
            ))}
          </div>
        </header>

        <div className="verif-corpo min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          <div className="mb-4 flex items-start gap-2.5">
            <Icone size={19} className="mt-[2px] shrink-0 text-[var(--color-nx-blue)]" />
            <div className="min-w-0">
              <div className="num text-[14px] font-bold tracking-[0.16em] text-white uppercase sm:text-[15px]">
                {etapa.titulo}
              </div>
              <div className="num mt-1 text-[10.5px] leading-relaxed tracking-[0.08em] text-[var(--color-fog)] uppercase">
                {etapa.dica}
              </div>
            </div>
          </div>

          <Jogo key={etapa.id} onOk={() => concluir(atual)} />
        </div>

        <footer className="num shrink-0 border-t border-[var(--hud-line)] px-4 py-2.5 text-[9px] leading-relaxed tracking-[0.16em] text-[var(--color-fog)] uppercase sm:px-5">
          Conferência de interface — não representa técnica real de investigação
        </footer>
      </div>
    </div>,
    document.body,
  );
}
/* ------------------------------------------------------------------ */
/* 1 — OSCILOSCÓPIO: alinhar frequência e fase da onda captada          */
/* ------------------------------------------------------------------ */
function Osciloscopio({ onOk }: { onOk: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [freq, setFreq] = useState(1.0);
  const [fase, setFase] = useState(0.0);
  const [trava, setTrava] = useState(0);
  const feito = useRef(false);
  const travaRef = useRef(0);

  // alvo sorteado uma vez
  const alvo = useMemo(() => ({ f: 1.7 + Math.random() * 1.2, p: Math.random() * Math.PI * 2 }), []);
  const freqRef = useRef(freq);
  const faseRef = useRef(fase);
  freqRef.current = freq;
  faseRef.current = fase;

  useEffect(() => {
    let raf = 0;
    let anterior = performance.now();
    const desenhar = (t: number) => {
      raf = requestAnimationFrame(desenhar);
      // clamp generoso: em máquina lenta o quadro demora e a trava precisa subir mesmo assim
      const dt = Math.min(0.25, (t - anterior) / 1000);
      anterior = t;

      const dFreq = Math.abs(freqRef.current - alvo.f);
      const dFase = Math.abs(((faseRef.current - alvo.p + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const alinhado = dFreq < 0.13 && dFase < 0.45;

      if (!feito.current) {
        travaRef.current = Math.max(0, Math.min(100, travaRef.current + (alinhado ? 52 : -34) * dt));
        setTrava(travaRef.current);
        if (travaRef.current >= 100) {
          feito.current = true;
          onOk();
        }
      }

      const c = cv.current;
      if (!c) return;
      const g = c.getContext('2d');
      if (!g) return;
      const W = c.width;
      const H = c.height;
      g.clearRect(0, 0, W, H);

      // grade do osciloscópio
      g.strokeStyle = 'rgba(120,150,190,0.10)';
      g.lineWidth = 1;
      for (let x = 0; x <= W; x += W / 10) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, H);
        g.stroke();
      }
      for (let y = 0; y <= H; y += H / 4) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(W, y);
        g.stroke();
      }

      const onda = (f: number, p: number, cor: string, largura: number, amp: number) => {
        g.strokeStyle = cor;
        g.lineWidth = largura;
        g.beginPath();
        for (let x = 0; x <= W; x += 2) {
          const u = (x / W) * Math.PI * 4;
          const y = H / 2 + Math.sin(u * f + p) * amp;
          if (x === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      };

      // referência (fantasma) e onda captada
      onda(alvo.f, alvo.p, 'rgba(140,170,205,0.42)', 2.2, H * 0.3);
      onda(freqRef.current, faseRef.current, alinhado ? '#26e08a' : '#2ea6ff', 3.6, H * 0.3);

      if (alinhado) {
        g.fillStyle = 'rgba(38,224,138,0.10)';
        g.fillRect(0, 0, W, H);
      }
    };
    raf = requestAnimationFrame(desenhar);
    return () => cancelAnimationFrame(raf);
  }, [alvo, onOk]);

  const dFreq = Math.abs(freq - alvo.f);
  const dFase = Math.abs(((fase - alvo.p + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const alinhado = dFreq < 0.13 && dFase < 0.45;

  return (
    <div>
      <canvas
        ref={cv}
        width={960}
        height={260}
        className="h-[150px] w-full border border-[var(--hud-line)] sm:h-[190px]"
        style={{ background: 'rgba(0,0,0,0.4)' }}
      />

      <div className="mt-2.5 grid gap-2">
        <Controle rotulo="Frequência" valor={freq} min={0.4} max={3.4} passo={0.01} onChange={setFreq} ok={dFreq < 0.13} />
        <Controle
          rotulo="Fase"
          valor={fase}
          min={0}
          max={6.28}
          passo={0.01}
          onChange={setFase}
          ok={dFase < 0.45}
        />
      </div>

      <Barra valor={trava} cor={alinhado ? '#26e08a' : '#2ea6ff'} rotulo={alinhado ? 'travando sinal' : 'sinal fora de fase'} />
    </div>
  );
}

function Controle({
  rotulo,
  valor,
  min,
  max,
  passo,
  onChange,
  ok,
}: {
  rotulo: string;
  valor: number;
  min: number;
  max: number;
  passo: number;
  onChange: (v: number) => void;
  ok: boolean;
}) {
  return (
    <label className="flex items-center gap-2.5">
      <span className="num w-[84px] shrink-0 text-[10px] tracking-[0.18em] uppercase" style={{ color: ok ? '#26e08a' : 'var(--color-fog)' }}>
        {rotulo}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={passo}
        value={valor}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        aria-label={rotulo}
        className="h-7 flex-1 cursor-ew-resize appearance-none bg-transparent"
        style={{ accentColor: ok ? '#26e08a' : '#2ea6ff' }}
      />
      <span className="num w-[34px] shrink-0 text-right text-[9.5px] tabular-nums" style={{ color: ok ? '#26e08a' : 'var(--color-mist)' }}>
        {valor.toFixed(2)}
      </span>
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* 2 — VARREDURA: a antena revela os sinais, o operador só confirma     */
/* ------------------------------------------------------------------ */
const RAIO_RADAR = 52;

type Sinal = { id: number; ang: number; x: number; y: number; canal: string };

function Triangulacao({ onOk }: { onOk: () => void }) {
  // três sinais espalhados pelo radar, bem separados um do outro
  const sinais = useMemo<Sinal[]>(() => {
    const base = Math.random() * Math.PI * 2;
    return [0, 1, 2].map((i) => {
      const ang = base + (i * Math.PI * 2) / 3 + (Math.random() - 0.5) * 0.7;
      const raio = 22 + Math.random() * 22;
      return {
        id: i,
        ang,
        x: 100 + Math.cos(ang) * raio,
        y: 62 + Math.sin(ang) * raio,
        canal: 'CANAL ' + String(4 + i * 3).padStart(2, '0'),
      };
    });
  }, []);

  const [varredura, setVarredura] = useState(-Math.PI / 2);
  const [vistos, setVistos] = useState<number[]>([]);
  const [fixados, setFixados] = useState<number[]>([]);
  const vistosRef = useRef<number[]>([]);
  const feito = useRef(false);

  // a antena gira sozinha e vai acendendo cada sinal que encontra
  useEffect(() => {
    let raf = 0;
    let anterior = performance.now();
    let ang = -Math.PI / 2;
    const passo = (t: number) => {
      raf = requestAnimationFrame(passo);
      const dt = Math.min(0.25, (t - anterior) / 1000);
      anterior = t;
      ang += dt * 2.6;
      setVarredura(ang);
      for (const s of sinais) {
        if (vistosRef.current.includes(s.id)) continue;
        // distância angular entre a agulha e o sinal
        const d = Math.abs(((ang - s.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (d > Math.PI - 0.2) {
          vistosRef.current = [...vistosRef.current, s.id];
          setVistos(vistosRef.current);
        }
      }
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [sinais]);

  const fixar = (id: number) => {
    if (feito.current || !vistosRef.current.includes(id)) return;
    setFixados((f) => {
      if (f.includes(id)) return f;
      const novos = [...f, id];
      if (novos.length === 3) {
        feito.current = true;
        window.setTimeout(onOk, 700);
      }
      return novos;
    });
  };

  const completo = fixados.length === 3;
  const cauda = 0.85; // abertura do rastro da varredura
  const ponta = { x: 100 + Math.cos(varredura) * RAIO_RADAR, y: 62 + Math.sin(varredura) * RAIO_RADAR };
  const inicio = { x: 100 + Math.cos(varredura - cauda) * RAIO_RADAR, y: 62 + Math.sin(varredura - cauda) * RAIO_RADAR };

  return (
    <div>
      <svg
        viewBox="0 0 200 124"
        className="mx-auto block max-h-[42vh] w-full touch-none border border-[var(--hud-line)] select-none"
        style={{ background: 'rgba(0,0,0,0.42)' }}
      >
        <defs>
          <radialGradient id="verif-rastro">
            <stop offset="0%" stopColor="rgba(38,224,138,0.34)" />
            <stop offset="100%" stopColor="rgba(38,224,138,0)" />
          </radialGradient>
        </defs>

        {/* anéis de alcance */}
        {[1, 2, 3].map((k) => (
          <circle
            key={k}
            cx="100"
            cy="62"
            r={(RAIO_RADAR / 3) * k}
            fill="none"
            stroke="rgba(120,150,190,0.16)"
            strokeWidth="0.6"
          />
        ))}
        <line x1={100 - RAIO_RADAR} y1="62" x2={100 + RAIO_RADAR} y2="62" stroke="rgba(120,150,190,0.12)" strokeWidth="0.6" />
        <line x1="100" y1={62 - RAIO_RADAR} x2="100" y2={62 + RAIO_RADAR} stroke="rgba(120,150,190,0.12)" strokeWidth="0.6" />

        {/* rastro e agulha da varredura */}
        <path
          d={`M 100 62 L ${inicio.x} ${inicio.y} A ${RAIO_RADAR} ${RAIO_RADAR} 0 0 1 ${ponta.x} ${ponta.y} Z`}
          fill="url(#verif-rastro)"
        />
        <line x1="100" y1="62" x2={ponta.x} y2={ponta.y} stroke="rgba(38,224,138,0.85)" strokeWidth="0.9" />

        {/* sinais: aparecem quando a varredura passa e esperam o clique */}
        {sinais.map((s) => {
          const visto = vistos.includes(s.id);
          const fixo = fixados.includes(s.id);
          if (!visto) return null;
          return (
            <g key={s.id} onPointerDown={() => fixar(s.id)} style={{ cursor: fixo ? 'default' : 'pointer' }}>
              {/* área de toque generosa */}
              <circle cx={s.x} cy={s.y} r="16" fill="transparent" />
              {!fixo && (
                <circle cx={s.x} cy={s.y} r="11" fill="none" stroke="#ffab2e" strokeWidth="0.8">
                  <animate attributeName="r" values="7;14;7" dur="1.4s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.9;0.1;0.9" dur="1.4s" repeatCount="indefinite" />
                </circle>
              )}
              <circle
                cx={s.x}
                cy={s.y}
                r={fixo ? 6 : 5}
                fill={fixo ? 'rgba(38,224,138,0.22)' : 'rgba(255,171,46,0.2)'}
                stroke={fixo ? '#26e08a' : '#ffab2e'}
                strokeWidth="1.2"
              />
              <circle cx={s.x} cy={s.y} r="1.8" fill={fixo ? '#26e08a' : '#ffab2e'} />
              <text
                x={s.x}
                y={s.y - 11}
                textAnchor="middle"
                className="num"
                fontSize="4.6"
                letterSpacing="0.5"
                fill={fixo ? '#26e08a' : '#ffab2e'}
              >
                {s.canal}
              </text>
            </g>
          );
        })}

        {/* com os três fixados, o cruzamento aponta a posição fictícia */}
        {completo && (
          <g>
            {sinais.map((s) => (
              <line key={s.id} x1={s.x} y1={s.y} x2="100" y2="62" stroke="rgba(38,224,138,0.45)" strokeWidth="0.7" />
            ))}
            <circle cx="100" cy="62" r="8" fill="rgba(255,45,63,0.22)" />
            <circle cx="100" cy="62" r="3" fill="#ff2d3f" />
          </g>
        )}
      </svg>

      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {sinais.map((s) => {
          const visto = vistos.includes(s.id);
          const fixo = fixados.includes(s.id);
          return (
            <button
              key={s.id}
              onClick={() => fixar(s.id)}
              disabled={!visto || fixo}
              className="border px-1.5 py-1 text-left transition-colors"
              style={{
                borderColor: fixo ? 'rgba(38,224,138,0.45)' : visto ? 'rgba(255,171,46,0.45)' : 'var(--hud-line)',
                background: fixo ? 'rgba(38,224,138,0.08)' : visto ? 'rgba(255,171,46,0.06)' : 'transparent',
              }}
            >
              <div className="num text-[8px] tracking-[0.16em] text-[var(--color-fog)] uppercase">{s.canal}</div>
              <div
                className="num text-[10px] tracking-[0.1em] uppercase"
                style={{ color: fixo ? '#26e08a' : visto ? '#ffab2e' : 'var(--color-fog)' }}
              >
                {fixo ? 'fixado' : visto ? 'clique para fixar' : 'procurando...'}
              </div>
            </button>
          );
        })}
      </div>

      <Barra
        valor={(fixados.length / 3) * 100}
        cor={completo ? '#26e08a' : '#ffab2e'}
        rotulo={
          completo
            ? 'posição fictícia triangulada'
            : `${fixados.length} de 3 sinais fixados — clique em cada ponto que acender`
        }
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3 — DECODIFICAÇÃO: revelar as linhas e marcar as que a análise citou */
/* ------------------------------------------------------------------ */
const RUIDO = '#@%&$*?/\<>{}[]=+~^';

function Decodificacao({ onOk }: { onOk: () => void }) {
  const termos = useSim((s) => s.analysis.termos);
  const [revelados, setRevelados] = useState<string[]>([]);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [errado, setErrado] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const feito = useRef(false);

  const { corretos, opcoes } = useMemo(() => {
    const base = (termos.length ? termos : ['linguagem evasiva', 'referência indireta']).slice(0, 3);
    const iscas = TERMOS_OBSERVADOS_FICTICIOS.filter((t) => !base.includes(t)).slice(0, 3);
    const todas = [...base, ...iscas].sort((a, b) => a.length - b.length || a.localeCompare(b));
    return { corretos: base, opcoes: todas };
  }, [termos]);

  // ruído animado nas linhas que ainda não foram abertas
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 90);
    return () => window.clearInterval(id);
  }, []);

  const cifrar = (texto: string, semente: number) =>
    texto
      .split('')
      .map((ch, i) => (ch === ' ' ? ' ' : RUIDO[(i * 7 + semente * 3 + ch.charCodeAt(0)) % RUIDO.length]))
      .join('');

  const clicar = (t: string) => {
    if (feito.current) return;

    // 1º toque abre a linha; só depois ela pode ser marcada
    if (!revelados.includes(t)) {
      setRevelados((r) => [...r, t]);
      return;
    }
    if (marcados.includes(t)) {
      setMarcados((m) => m.filter((x) => x !== t));
      return;
    }
    if (!corretos.includes(t)) {
      setErrado(t);
      window.setTimeout(() => setErrado(null), 480);
      return;
    }
    const novos = [...marcados, t];
    setMarcados(novos);
    if (novos.length >= corretos.length) {
      feito.current = true;
      window.setTimeout(onOk, 420);
    }
  };

  const faltaAbrir = opcoes.filter((t) => !revelados.includes(t)).length;

  return (
    <div>
      <div className="num mb-1.5 text-[8.5px] leading-relaxed tracking-[0.14em] text-[var(--color-fog)] uppercase">
        {faltaAbrir > 0
          ? `Toque para abrir cada linha — ${faltaAbrir} ainda cifradas`
          : 'Agora marque as expressões que aparecem no resultado da análise'}
      </div>

      <div className="space-y-1 border border-[var(--hud-line)] bg-[rgba(0,0,0,0.35)] p-2">
        {opcoes.map((t, i) => {
          const aberto = revelados.includes(t);
          const ok = marcados.includes(t);
          const ruim = errado === t;
          return (
            <button
              key={t}
              onClick={() => clicar(t)}
              className="num flex w-full items-center gap-2.5 px-2 py-2 text-left text-[12px] tracking-[0.08em] transition-colors"
              style={{
                background: ok ? 'rgba(38,224,138,0.12)' : ruim ? 'rgba(255,45,63,0.14)' : 'transparent',
                color: ok ? '#5ff0ad' : ruim ? '#ff5d6b' : aberto ? 'var(--color-mist)' : 'rgba(46,166,255,0.65)',
              }}
            >
              <span
                className="grid h-4 w-4 shrink-0 place-items-center border text-[10px]"
                style={{ borderColor: ok ? '#26e08a' : ruim ? '#ff2d3f' : 'rgba(140,170,205,0.3)' }}
              >
                {ok ? '✓' : ''}
              </span>
              <span className="truncate uppercase">{aberto ? t : cifrar(t, tick + i)}</span>
            </button>
          );
        })}
      </div>

      <Barra
        valor={faltaAbrir > 0 ? ((opcoes.length - faltaAbrir) / opcoes.length) * 60 : 60 + (marcados.length / Math.max(1, corretos.length)) * 40}
        cor={faltaAbrir > 0 ? '#2ea6ff' : '#26e08a'}
        rotulo={faltaAbrir > 0 ? `${opcoes.length - faltaAbrir} de ${opcoes.length} linhas abertas` : `${marcados.length} de ${corretos.length} expressões marcadas`}
      />
    </div>
  );
}



/* ------------------------------------------------------------------ */
/* 4 — ASSINATURA: achar, entre quatro, a onda igual à de referência    */
/* ------------------------------------------------------------------ */

/** Desenha uma onda a partir de três harmônicos — sempre o mesmo traço. */
function tracarOnda(h: number[], largura: number, altura: number) {
  const pts: string[] = [];
  for (let x = 0; x <= largura; x += 3) {
    const u = (x / largura) * Math.PI * 4;
    const y =
      altura / 2 -
      (Math.sin(u * h[0]) * 0.5 + Math.sin(u * h[1] + 1.1) * 0.3 + Math.sin(u * h[2] + 2.2) * 0.2) * altura * 0.34;
    pts.push(`${x === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

function Assinatura({ onOk }: { onOk: () => void }) {
  const [errado, setErrado] = useState<number | null>(null);
  const [certo, setCerto] = useState<number | null>(null);
  const feito = useRef(false);

  const { opcoes, correta } = useMemo(() => {
    const base = [1 + Math.random() * 1.6, 2 + Math.random() * 2, 3 + Math.random() * 2.4];
    const correta = Math.floor(Math.random() * 4);
    const opcoes = [0, 1, 2, 3].map((i) =>
      i === correta
        ? base
        : // as iscas mudam bastante, para dar para ver a diferença de longe
          base.map((v, k) => v + (k === 0 ? 0.9 + Math.random() * 0.8 : (Math.random() - 0.5) * 2.4)),
    );
    return { opcoes, correta };
  }, []);

  const escolher = (i: number) => {
    if (feito.current) return;
    if (i !== correta) {
      setErrado(i);
      window.setTimeout(() => setErrado(null), 480);
      return;
    }
    feito.current = true;
    setCerto(i);
    window.setTimeout(onOk, 620);
  };

  return (
    <div>
      <div className="num mb-1.5 text-[8.5px] tracking-[0.2em] text-[var(--color-nx-blue)] uppercase">
        Assinatura de referência
      </div>
      <svg
        viewBox="0 0 300 56"
        className="w-full border border-[rgba(46,166,255,0.4)]"
        style={{ background: 'rgba(46,166,255,0.06)' }}
      >
        <path d={tracarOnda(opcoes[correta], 300, 56)} fill="none" stroke="#2ea6ff" strokeWidth="1.6" />
      </svg>

      <div className="num mt-3 mb-1.5 text-[8.5px] tracking-[0.2em] text-[var(--color-fog)] uppercase">
        Canais captados — clique no que bate com a referência
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {opcoes.map((h, i) => {
          const ok = certo === i;
          const ruim = errado === i;
          const cor = ok ? '#26e08a' : ruim ? '#ff2d3f' : '#9aa9ba';
          return (
            <button
              key={i}
              onClick={() => escolher(i)}
              className="border p-1.5 transition-colors"
              style={{
                borderColor: ok ? '#26e08a' : ruim ? '#ff2d3f' : 'var(--hud-line)',
                background: ok ? 'rgba(38,224,138,0.08)' : ruim ? 'rgba(255,45,63,0.08)' : 'rgba(0,0,0,0.3)',
              }}
            >
              <div className="num mb-1 text-left text-[8px] tracking-[0.18em] uppercase" style={{ color: cor }}>
                Canal {String(11 + i * 4).padStart(2, '0')}
                {ok ? ' · confere' : ruim ? ' · não bate' : ''}
              </div>
              <svg viewBox="0 0 300 56" className="w-full">
                <path d={tracarOnda(h, 300, 56)} fill="none" stroke={cor} strokeWidth="1.6" />
              </svg>
            </button>
          );
        })}
      </div>

      <Barra
        valor={certo != null ? 100 : 0}
        cor="#26e08a"
        rotulo={certo != null ? 'assinatura confirmada' : 'compare o desenho das quatro ondas'}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5 — SEQUÊNCIA: repetir a ordem em que os canais acenderam            */
/* ------------------------------------------------------------------ */
const CANAIS_SEQ = [
  { nome: 'ALFA', cor: '#2ea6ff' },
  { nome: 'BRAVO', cor: '#26e08a' },
  { nome: 'CHARLIE', cor: '#ffab2e' },
  { nome: 'DELTA', cor: '#a86bff' },
];

function Sequencia({ onOk }: { onOk: () => void }) {
  const ordem = useMemo(() => Array.from({ length: 4 }, () => Math.floor(Math.random() * 4)), []);
  const [aceso, setAceso] = useState(-1);
  const [tocando, setTocando] = useState(true);
  const [digitado, setDigitado] = useState<number[]>([]);
  const [erro, setErro] = useState(false);
  const feito = useRef(false);
  const timers = useRef<number[]>([]);

  const tocar = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setTocando(true);
    setDigitado([]);
    setAceso(-1);
    ordem.forEach((c, i) => {
      timers.current.push(window.setTimeout(() => setAceso(c), 500 + i * 760));
      timers.current.push(window.setTimeout(() => setAceso(-1), 500 + i * 760 + 480));
    });
    timers.current.push(window.setTimeout(() => setTocando(false), 500 + ordem.length * 760));
  };

  useEffect(() => {
    tocar();
    return () => timers.current.forEach((t) => window.clearTimeout(t));
    // a sequência é sorteada uma vez e não muda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const apertar = (c: number) => {
    if (tocando || feito.current) return;
    const novos = [...digitado, c];
    if (ordem[novos.length - 1] !== c) {
      // errou: pisca e repete a sequência, sem punição nenhuma
      setErro(true);
      window.setTimeout(() => {
        setErro(false);
        tocar();
      }, 700);
      return;
    }
    setDigitado(novos);
    if (novos.length === ordem.length) {
      feito.current = true;
      window.setTimeout(onOk, 600);
    }
  };

  return (
    <div>
      <div className="num mb-2 text-[9px] tracking-[0.18em] uppercase" style={{ color: tocando ? '#ffab2e' : 'var(--color-fog)' }}>
        {tocando ? 'ouvindo a chamada — observe a ordem' : erro ? 'ordem incorreta — repetindo' : 'agora repita a ordem'}
      </div>

      <div className="grid grid-cols-4 gap-2">
        {CANAIS_SEQ.map((c, i) => {
          const ligado = aceso === i;
          return (
            <button
              key={c.nome}
              onClick={() => apertar(i)}
              disabled={tocando}
              className="grid h-[84px] place-items-center border transition-all duration-150 disabled:cursor-default sm:h-[104px]"
              style={{
                borderColor: ligado ? c.cor : 'var(--hud-line)',
                background: ligado ? `${c.cor}2e` : 'rgba(0,0,0,0.3)',
                boxShadow: ligado ? `0 0 26px -4px ${c.cor}` : 'none',
              }}
            >
              <span
                className="num text-[10px] tracking-[0.16em] uppercase transition-colors"
                style={{ color: ligado ? c.cor : 'var(--color-fog)' }}
              >
                {c.nome}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <div className="flex flex-1 gap-1.5">
          {ordem.map((_, i) => (
            <span
              key={i}
              className="h-[3px] flex-1 transition-colors duration-200"
              style={{ background: i < digitado.length ? '#26e08a' : 'rgba(255,255,255,0.12)' }}
            />
          ))}
        </div>
        <button
          onClick={tocar}
          disabled={tocando}
          className="num border border-[var(--hud-line)] px-2 py-1 text-[8.5px] tracking-[0.18em] text-[var(--color-fog)] uppercase transition hover:text-white disabled:opacity-40"
        >
          Ouvir de novo
        </button>
      </div>

      <Barra
        valor={(digitado.length / ordem.length) * 100}
        cor={erro ? '#ff2d3f' : '#26e08a'}
        rotulo={`${digitado.length} de ${ordem.length} canais na ordem`}
      />
    </div>
  );
}
/* ------------------------------------------------------------------ */
function Barra({ valor, cor, rotulo }: { valor: number; cor: string; rotulo: string }) {
  return (
    <div className="mt-2.5">
      <div className="h-[3px] w-full overflow-hidden bg-[rgba(255,255,255,0.08)]">
        <div
          className="h-full transition-[width] duration-150"
          style={{ width: `${Math.round(valor)}%`, background: cor, boxShadow: `0 0 10px ${cor}` }}
        />
      </div>
      <div className="num mt-1 text-[8.5px] tracking-[0.22em] text-[var(--color-fog)] uppercase">{rotulo}</div>
    </div>
  );
}
