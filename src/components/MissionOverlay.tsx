import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { ChaseGame } from '../game/ChaseGame';
import type { EstadoMissao } from '../game/ChaseGame';
import { CITY, useSim } from '../sim/store';
import { WORLD } from '../sim/city';
import { MISSOES } from '../data/missions';

const VAZIO: EstadoMissao = {
  distancia: 0,
  velocidade: 0,
  progresso: 0,
  tempo: 0,
  concluida: false,
  alvoTela: null,
  jogador: { x: 0, z: 0, dir: 0 },
  alvoMundo: { x: 0, z: 0 },
  retencao: 0,
  pontos: [],
  rotuloAlvo: 'ALVO',
  aceleracao: 0,
  marcha: 1,
  giro: 0,
  derrapando: false,
  turbo: 1,
  turboAtivo: false,
  pausado: false,
  freioMao: false,
  sinalizacao: true,
  modoCamera: 0,
  vidas: 3,
  colisaoToken: 0,
  falhou: false,
};

/**
 * MISSÃO 01 — INTERCEPTAÇÃO SIMULADA.
 * HUD mínimo: título que se dissolve, objetivo, distância, minimapa e marcador do alvo.
 */
export default function MissionOverlay() {
  const missao = useSim((s) => s.missao);
  const incidents = useSim((s) => s.incidents);
  const concluir = useSim((s) => s.concluirMissao);
  const encerrar = useSim((s) => s.encerrarMissao);
  const sound = useSim((s) => s.sound);

  const root = useRef<HTMLDivElement>(null);
  const palco = useRef<HTMLDivElement>(null);
  const jogo = useRef<ChaseGame | null>(null);
  const estado = useRef<EstadoMissao>(VAZIO);

  const [briefing, setBriefing] = useState(true);
  const [carregando, setCarregando] = useState(false);
  const [pausado, setPausado] = useState(false);
  const [distancia, setDistancia] = useState(0);
  const [aviso, setAviso] = useState<{ texto: string; restantes: number; token: number } | null>(null);
  const [vidas, setVidas] = useState(3);
  const inc = incidents.find((i) => i.id === missao.incidentId);
  const def = MISSOES[missao.tipo] ?? MISSOES.interceptacao;

  /* ---------- transição de entrada ---------- */
  useLayoutEffect(() => {
    if (!missao.ativa || !root.current) return;
    setBriefing(true);
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.fromTo('.mis-veu', { opacity: 0 }, { opacity: 1, duration: 0.55 }, 0)
        .fromTo(
          '.mis-titulo',
          { opacity: 0, letterSpacing: '0.9em', filter: 'blur(16px)', y: 14 },
          { opacity: 1, letterSpacing: '0.28em', filter: 'blur(0px)', y: 0, duration: 1.25 },
          0.35,
        )
        .fromTo('.mis-regua', { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: 'power3.inOut' }, 0.75)
        .fromTo('.mis-sub', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.7 }, 0.95)
        .fromTo('.mis-obj', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.7 }, 1.25)
        .fromTo('.mis-teclas', { opacity: 0 }, { opacity: 1, duration: 0.6 }, 1.55)
        .fromTo('.mis-btn', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6 }, 1.75);
    }, root);
    return () => ctx.revert();
  }, [missao.ativa]);

  /* ---------- inicia o jogo ---------- */
  const comecar = async () => {
    const el = palco.current;
    if (!el || jogo.current || !inc) return;
    setCarregando(true);

    // os .glb já costumam estar em cache (baixados no ocioso da central);
    // se algo falhar, a cena cai no carro e nos prédios desenhados em código
    const { carregarModelo } = await import('../game/modelos');
    const [carro, predio] = await Promise.all([
      carregarModelo('carro').catch(() => undefined),
      carregarModelo('predio').catch(() => undefined),
    ]);
    setCarregando(false);
    if (!palco.current || jogo.current) return;

    const g = new ChaseGame();
    g.mount(el, CITY, inc.pos, {
      onEstado: (e) => {
        estado.current = e;
      },
      onConcluir: () => {
        const s = useSim.getState();
        s.registrarRecorde(s.missao.tipo, estado.current.tempo);
        s.concluirMissao(true);
      },
      onColisao: (v) => {
        setAviso({ texto: v > 0 ? 'COLISÃO SIMULADA' : 'VEÍCULO INUTILIZADO', restantes: v, token: Math.random() });
        if (useSim.getState().sound) void import('../audio/engine').then(({ audio }) => audio.alert());
      },
      onFalhar: () => {
        window.setTimeout(() => useSim.getState().concluirMissao(false), 1400);
      },
    }, missao.tipo, {
      turno: useSim.getState().turno,
      chuva: useSim.getState().chuva,
      modeloCarro: carro,
      modeloPredio: predio,
    });
    jogo.current = g;
    useSim.getState().atualizarMissao({ fase: 'jogando' });
    if (useSim.getState().sound) void import('../audio/engine').then(({ audio }) => audio.motorLigar());

    // o briefing se dissolve enquanto a cena entra
    const tl = gsap.timeline({ onComplete: () => setBriefing(false) });
    tl.to('.mis-briefing', { opacity: 0, filter: 'blur(14px)', y: -18, duration: 0.7, ease: 'power2.in' })
      .to('.mis-veu', { opacity: 0, duration: 0.7 }, 0)
      .fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.9, ease: 'power2.out' }, 0.1);
    // a abertura conta a cena do policial entrando no carro
    g.intro(4.4);
  };

  /* ---------- laço do HUD (fora do React para não re-renderizar) ---------- */
  const refDist = useRef<HTMLSpanElement>(null);
  const refMarcador = useRef<HTMLDivElement>(null);
  const refRotulo = useRef<HTMLDivElement>(null);
  const refMini = useRef<HTMLCanvasElement>(null);
  const refVinheta = useRef<HTMLDivElement>(null);
  const refRotuloAlvo = useRef<HTMLSpanElement>(null);
  const refRetencao = useRef<HTMLDivElement>(null);
  const refVel = useRef<HTMLSpanElement>(null);
  const refArco = useRef<SVGCircleElement>(null);
  const refMarcha = useRef<HTMLSpanElement>(null);
  const refGiroArco = useRef<SVGCircleElement>(null);
  const refAgulha = useRef<SVGLineElement>(null);
  const refMarchaCaixa = useRef<HTMLDivElement>(null);
  const refDerrapa = useRef<HTMLDivElement>(null);
  const refTurbo = useRef<HTMLDivElement>(null);
  const refTurboAro = useRef<HTMLDivElement>(null);
  const som = useRef<typeof import('../audio/engine').audio | null>(null);
  const sireneLigada = useRef(false);
  const pausadoRef = useRef(false);
  useEffect(() => {
    void import('../audio/engine').then((m) => {
      som.current = m.audio;
    });
  }, []);
  const radioDito = useRef<number>(0);
  const vidasRef = useRef(3);
  const ultimoBip = useRef(0);

  useEffect(() => {
    if (!missao.ativa || briefing) return;
    let raf = 0;
    let ultimoMini = 0;

    const quadro = (t: number) => {
      raf = requestAnimationFrame(quadro);
      const e = estado.current;

      if (refDist.current) refDist.current.textContent = String(Math.round(e.distancia));
      setDistanciaThrottled(e.distancia, setDistancia);

      // marcador do alvo: discreto de longe, evidente de perto
      const mk = refMarcador.current;
      if (mk) {
        if (e.alvoTela?.visivel) {
          mk.style.opacity = String(0.42 + e.progresso * 0.58);
          mk.style.transform = `translate3d(${e.alvoTela.x.toFixed(1)}px, ${e.alvoTela.y.toFixed(1)}px, 0)`;
        } else {
          mk.style.opacity = '0';
        }
      }
      if (refRotulo.current) refRotulo.current.style.opacity = String(Math.min(1, 0.25 + e.progresso * 1.4));
      if (refRotuloAlvo.current && refRotuloAlvo.current.textContent !== e.rotuloAlvo) refRotuloAlvo.current.textContent = e.rotuloAlvo;
      if (refRetencao.current) {
        refRetencao.current.style.opacity = e.retencao > 0.02 ? '1' : '0';
        const barra = refRetencao.current.firstElementChild as HTMLElement | null;
        if (barra) barra.style.width = Math.round(e.retencao * 100) + '%';
      }

      // falas da central ao longo da missão fictícia
      if (sound && !e.concluida) {
        const marcos = [7, 22, 40];
        while (radioDito.current < marcos.length && e.tempo > marcos[radioDito.current]) {
          const linha = def.radio[radioDito.current];
          radioDito.current++;
          if (linha) void import('../audio/engine').then(({ audio }) => audio.narrar(linha));
        }
      }

      if (e.vidas !== vidasRef.current) {
        vidasRef.current = e.vidas;
        setVidas(e.vidas);
      }
      // o painel fala em km/h: a unidade interna vira algo que o jogador entende
      const kmh = Math.round(e.velocidade * 2.1);
      if (refVel.current) refVel.current.textContent = String(kmh);
      const alta = e.giro > 0.9;
      if (refMarcha.current) {
        refMarcha.current.textContent = e.velocidade < -1 ? 'R' : String(e.marcha);
        refMarcha.current.style.color = alta ? '#ff2d3f' : '#ffffff';
      }
      if (refMarchaCaixa.current) {
        refMarchaCaixa.current.style.borderColor = alta ? 'rgba(255,45,63,0.7)' : 'rgba(140,170,205,0.3)';
      }
      if (e.pausado !== pausadoRef.current) {
        pausadoRef.current = e.pausado;
        setPausado(e.pausado);
        if (sound) {
          if (e.pausado) som.current?.sireneDesligar();
          else if (e.sinalizacao) som.current?.sireneLigar();
        }
      }
      if (refDerrapa.current) refDerrapa.current.style.opacity = e.derrapando ? '1' : '0';
      if (refTurbo.current) {
        refTurbo.current.style.height = Math.round(e.turbo * 100) + '%';
        refTurbo.current.style.background = e.turboAtivo ? '#ff2d3f' : e.turbo > 0.25 ? '#2ea6ff' : '#ffab2e';
      }
      if (refTurboAro.current) {
        refTurboAro.current.style.borderColor = e.turboAtivo ? 'rgba(255,45,63,0.8)' : 'rgba(140,170,205,0.3)';
        refTurboAro.current.style.boxShadow = e.turboAtivo ? '0 0 18px -4px #ff2d3f' : 'none';
      }
      if (refAgulha.current) {
        const ang = -220 + Math.min(1, e.aceleracao) * 262;
        refAgulha.current.style.transform = `rotate(${ang}deg)`;
      }
      const cor = e.freioMao || e.derrapando ? '#ffab2e' : alta ? '#ff2d3f' : '#2ea6ff';
      if (refArco.current) {
        const c = 2 * Math.PI * 23;
        refArco.current.style.strokeDasharray = c + '';
        refArco.current.style.strokeDashoffset = String(c * (1 - e.aceleracao * 0.745));
        refArco.current.style.stroke = cor;
      }
      if (refGiroArco.current) {
        const c = 2 * Math.PI * 29;
        refGiroArco.current.style.strokeDasharray = c + '';
        refGiroArco.current.style.strokeDashoffset = String(c * (1 - e.giro * 0.745));
        refGiroArco.current.style.stroke = alta ? '#ff2d3f' : cor;
      }
      if (sound) {
        som.current?.motorAtualizar(e.giro, e.marcha, e.aceleracao, e.derrapando);
        // a sirene acompanha a barra de sinalização, ligada no L
        if (e.sinalizacao !== sireneLigada.current) {
          sireneLigada.current = e.sinalizacao;
          if (e.sinalizacao) som.current?.sireneLigar();
          else som.current?.sireneDesligar();
        }
      }

      // vinheta reforça a sensação de velocidade sem poluir a tela
      if (refVinheta.current) {
        const v = Math.min(1, e.velocidade / 172);
        refVinheta.current.style.opacity = String(0.18 + v * 0.42 + (e.turboAtivo ? 0.16 : 0));
      }

      // minimapa a ~12 fps
      if (t - ultimoMini > 80) {
        ultimoMini = t;
        desenharMinimapa(refMini.current, e);
      }

      if (sound && !e.concluida) {
        const intervalo = 1500 - e.progresso * 1150;
        if (t - ultimoBip.current > intervalo && e.progresso > 0.25) {
          ultimoBip.current = t;
          void import('../audio/engine').then(({ audio }) => audio.aproximacao(e.progresso));
        }
      }
    };
    raf = requestAnimationFrame(quadro);
    return () => cancelAnimationFrame(raf);
  }, [missao.ativa, briefing, sound]);

  /* o título dá lugar ao objetivo permanente, discreto, ao fim da abertura */
  useLayoutEffect(() => {
    if (briefing || !missao.ativa) return;
    const tw = gsap.fromTo('.hud-objetivo', { opacity: 0 }, { opacity: 1, duration: 0.7, delay: 1.9 });
    return () => {
      tw.kill();
    };
  }, [briefing, missao.ativa]);

  useEffect(() => {
    return () => {
      jogo.current?.dispose();
      jogo.current = null;
      void import('../audio/engine').then(({ audio }) => {
        audio.motorParar();
        audio.sireneDesligar();
      });
    };
  }, []);

  useEffect(() => {
    if (!missao.ativa) {
      jogo.current?.dispose();
      jogo.current = null;
    }
  }, [missao.ativa]);

  useEffect(() => {
    if (!missao.ativa) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') concluir(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [missao.ativa, concluir]);

  if (!missao.ativa) return null;
  const concluida = missao.fase === 'concluida';
  const abortada = missao.fase === 'abortada';
  const jogando = !briefing && !concluida && !abortada;

  return (
    <div ref={root} className="fixed inset-0 z-[160] overflow-hidden bg-[#070a12]">
      <div ref={palco} className="absolute inset-0" />

      {/* ---------------- briefing ---------------- */}
      {briefing && (
        <>
          <div className="mis-veu absolute inset-0 bg-[#04060a]" />
          <div className="mis-briefing absolute inset-0 grid place-items-center px-6 text-center">
            <div>
              <div className="mis-sub num text-[10px] tracking-[0.42em] text-[rgba(255,45,63,0.75)] uppercase">
                Simulação acadêmica
              </div>
              <h1 className="mis-titulo mt-4 font-[var(--font-display)] text-[14vw] leading-[0.9] font-bold text-white md:text-[92px]">
                MISSÃO {def.numero}
              </h1>
              <div className="mis-regua mx-auto mt-4 h-px w-[min(380px,72vw)] origin-center bg-[linear-gradient(90deg,transparent,rgba(46,166,255,0.85),transparent)]" />
              <h2 className="mis-sub num mt-4 text-[13px] tracking-[0.46em] text-[var(--color-nx-blue)] uppercase md:text-[16px]">
                {def.nome}
              </h2>

              <p className="mis-obj mx-auto mt-9 max-w-[430px] text-[13.5px] leading-relaxed text-[var(--color-mist)]">
                {def.briefing}
              </p>
              <p className="mis-obj num mx-auto mt-2 max-w-[430px] text-[9px] leading-relaxed tracking-[0.14em] text-[rgba(120,140,165,0.7)] uppercase">
                
              </p>

              <div className="mis-teclas mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
                <Tecla t="W A S D" d="conduzir" />
                <Tecla t="ESPAÇO" d="freio de mão" />
                <Tecla t="SHIFT" d="turbo" />
                <Tecla t="P" d="pausa" />
                <Tecla t="C" d="câmera" />
                <Tecla t="L" d="sinalização" />
                <Tecla t="ESC" d="sair" />
              </div>

              <button
                onClick={() => void comecar()}
                disabled={carregando}
                className="mis-btn num group mt-9 border-b border-[rgba(46,166,255,0.5)] px-2 pb-2 text-[13px] font-bold tracking-[0.34em] text-white uppercase transition-colors hover:text-[var(--color-nx-blue)] disabled:opacity-50"
              >
                {carregando ? (
                  'Carregando cenário...'
                ) : (
                  <>
                    Iniciar<span className="ml-3 inline-block transition-transform group-hover:translate-x-1">→</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </>
      )}

      {/* ---------------- HUD ---------------- */}
      {jogando && (
        <>
          {/* objetivo, discreto no topo */}
          <div className="hud-objetivo pointer-events-none absolute top-6 left-1/2 -translate-x-1/2 text-center opacity-0">
            <div className="num text-[8.5px] tracking-[0.42em] text-[rgba(140,165,195,0.5)] uppercase">Objetivo</div>
            <div className="num mt-1 text-[11px] tracking-[0.3em] text-[rgba(226,236,247,0.85)] uppercase">
              {def.objetivo}
            </div>
          </div>

          {/* integridade do veículo */}
          <div className="pointer-events-none absolute top-6 left-8">
            <div className="num text-[8.5px] tracking-[0.42em] text-[rgba(140,165,195,0.5)] uppercase">Integridade</div>
            <div className="mt-1.5 flex gap-1.5">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="block h-[5px] w-[26px] transition-all duration-300"
                  style={{
                    background: i < vidas ? (vidas === 1 ? '#ff2d3f' : vidas === 2 ? '#ffab2e' : '#26e08a') : 'rgba(255,255,255,0.12)',
                    boxShadow: i < vidas ? `0 0 10px ${vidas === 1 ? '#ff2d3f' : vidas === 2 ? '#ffab2e' : '#26e08a'}` : 'none',
                  }}
                />
              ))}
            </div>
          </div>

          {aviso && <AvisoColisao aviso={aviso} />}

          {pausado && (
            <div className="pointer-events-auto absolute inset-0 z-20 grid place-items-center bg-[rgba(4,6,10,0.72)] backdrop-blur-[2px]">
              <div className="text-center">
                <div className="num text-[10px] tracking-[0.42em] text-[rgba(140,165,195,0.6)] uppercase">
                  Missão {def.numero}
                </div>
                <h2 className="mt-3 font-[var(--font-display)] text-[54px] leading-none font-bold tracking-[0.18em] text-white">
                  PAUSADO
                </h2>
                <div className="mt-8 flex flex-col items-center gap-3">
                  <button
                    onClick={() => jogo.current?.alternarPausa(false)}
                    className="num border-b border-[rgba(46,166,255,0.6)] px-3 pb-1.5 text-[13px] font-bold tracking-[0.3em] text-white uppercase transition-colors hover:text-[var(--color-nx-blue)]"
                  >
                    Continuar
                  </button>
                  <button
                    onClick={() => {
                      jogo.current?.alternarPausa(false);
                      concluir(false);
                    }}
                    className="num border-b border-[rgba(255,45,63,0.5)] px-3 pb-1.5 text-[11px] tracking-[0.28em] text-[var(--color-fog)] uppercase transition-colors hover:text-[var(--color-nx-red)]"
                  >
                    Abandonar missão
                  </button>
                </div>
                <div className="num mt-9 text-[9px] tracking-[0.24em] text-[rgba(140,165,195,0.45)] uppercase">
                  P para voltar ao jogo
                </div>
              </div>
            </div>
          )}

          {/* distância */}
          <div className="pointer-events-none absolute bottom-7 left-8">
            <div className="num text-[8.5px] tracking-[0.42em] text-[rgba(140,165,195,0.5)] uppercase">Distância</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span
                ref={refDist}
                className="num text-[42px] leading-none font-light text-white tabular-nums"
                style={{ textShadow: '0 2px 24px rgba(0,0,0,0.7)' }}
              >
                0
              </span>
              <span className="num text-[13px] tracking-[0.2em] text-[rgba(140,165,195,0.7)]">M</span>
            </div>
            <div ref={refRetencao} className="mt-2.5 opacity-0 transition-opacity duration-300">
              <div className="h-[3px] w-0 bg-[linear-gradient(90deg,rgba(255,171,46,0.6),#ffab2e)] transition-[width] duration-150" />
              <div className="num mt-1 text-[8px] tracking-[0.28em] text-[rgba(255,171,46,0.85)] uppercase">Mantendo posição</div>
            </div>
            <div className="mt-2 h-px w-[164px] bg-[rgba(255,255,255,0.12)]">
              <div
                className="h-px transition-[width] duration-200"
                style={{
                  width: `${Math.round(Math.max(0, Math.min(1, 1 - distancia / 3600)) * 100)}%`,
                  background: 'linear-gradient(90deg, rgba(46,166,255,0.5), #2ea6ff)',
                }}
              />
            </div>
          </div>

          {/* painel do veículo: mostrador, marcha e conta-giros */}
          <div className="pointer-events-none absolute right-7 bottom-[128px] flex items-end gap-2.5 md:bottom-[160px]">
            {/* turbo */}
            <div className="mb-2 flex flex-col items-center gap-1">
              <div className="num text-[7px] tracking-[0.3em] text-[rgba(140,165,195,0.5)] uppercase">Turbo</div>
              <div
                ref={refTurboAro}
                className="flex h-[34px] w-[14px] items-end border border-[rgba(140,170,205,0.3)] bg-[rgba(6,9,14,0.65)] p-[2px] transition-colors duration-150"
              >
                <div ref={refTurbo} className="w-full bg-[#2ea6ff] transition-[background] duration-150" style={{ height: '100%' }} />
              </div>
              <div className="num text-[7px] tracking-[0.22em] text-[rgba(140,165,195,0.45)] uppercase">Shift</div>
            </div>

            {/* marcha engatada */}
            <div className="mb-2 flex flex-col items-center gap-1">
              <div className="num text-[7px] tracking-[0.3em] text-[rgba(140,165,195,0.5)] uppercase">Marcha</div>
              <div
                ref={refMarchaCaixa}
                className="grid h-[34px] w-[30px] place-items-center border border-[rgba(140,170,205,0.3)] bg-[rgba(6,9,14,0.65)] transition-colors duration-150"
              >
                <span ref={refMarcha} className="num text-[18px] leading-none font-bold text-white tabular-nums">
                  1
                </span>
              </div>
              <div
                ref={refDerrapa}
                className="num text-[7px] tracking-[0.24em] text-[#ffab2e] uppercase opacity-0 transition-opacity duration-150"
              >
                Derrapando
              </div>
            </div>
            <div className="relative h-[112px] w-[112px] md:h-[128px] md:w-[128px]">
              {/* conta-giros: anel externo, com a zona vermelha marcada */}
              <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-[218deg]">
                <circle
                  cx="32"
                  cy="32"
                  r="29"
                  fill="none"
                  stroke="rgba(255,255,255,0.09)"
                  strokeWidth="2.4"
                  strokeDasharray="136 182"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="29"
                  fill="none"
                  stroke="rgba(255,45,63,0.5)"
                  strokeWidth="2.4"
                  strokeDasharray="17 300"
                  strokeDashoffset="-119"
                />
                <circle
                  ref={refGiroArco}
                  cx="32"
                  cy="32"
                  r="29"
                  fill="none"
                  stroke="#2ea6ff"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>

              {/* velocímetro: anel interno + marcações */}
              <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-[218deg]">
                <circle
                  cx="32"
                  cy="32"
                  r="23"
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="1.6"
                  strokeDasharray="108 145"
                />
                <circle
                  ref={refArco}
                  cx="32"
                  cy="32"
                  r="23"
                  fill="none"
                  stroke="#2ea6ff"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>

              {/* agulha */}
              <svg viewBox="0 0 64 64" className="absolute inset-0">
                <line
                  ref={refAgulha}
                  x1="32"
                  y1="32"
                  x2="32"
                  y2="12"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  style={{ transformOrigin: '32px 32px', transform: 'rotate(-220deg)' }}
                />
                <circle cx="32" cy="32" r="2.6" fill="rgba(255,255,255,0.9)" />
              </svg>

              {/* leitura digital no centro */}
              <div className="absolute inset-0 grid place-items-center">
                <div className="mt-3 text-center">
                  <span
                    ref={refVel}
                    className="num text-[28px] leading-none font-light text-white tabular-nums md:text-[32px]"
                    style={{ textShadow: '0 2px 18px rgba(0,0,0,0.8)' }}
                  >
                    0
                  </span>
                  <div className="num mt-0.5 text-[7.5px] tracking-[0.32em] text-[rgba(140,165,195,0.6)] uppercase">
                    km/h
                  </div>
                </div>
              </div>
            </div>

          </div>

          <div className="pointer-events-none absolute right-8 bottom-7">
            <canvas
              ref={refMini}
              width={168}
              height={168}
              className="h-[84px] w-[84px] rounded-full md:h-[112px] md:w-[112px]"
              style={{
                border: '1px solid rgba(140,170,205,0.22)',
                background: 'rgba(6,9,14,0.55)',
                backdropFilter: 'blur(6px)',
              }}
            />
          </div>

          {/* marcador do alvo */}
          <div ref={refMarcador} className="pointer-events-none absolute top-0 left-0 opacity-0 will-change-transform">
            <div className="relative -translate-x-1/2 -translate-y-full">
              <div ref={refRotulo} className="mb-1.5 text-center">
                <span ref={refRotuloAlvo} className="num text-[9px] tracking-[0.3em] text-[rgba(255,90,102,0.95)] uppercase">Alvo</span>
              </div>
              <span className="mx-auto block h-[26px] w-px bg-[linear-gradient(180deg,rgba(255,45,63,0.9),rgba(255,45,63,0.05))]" />
              <span className="absolute bottom-[-4px] left-1/2 h-[7px] w-[7px] -translate-x-1/2 rotate-45 border border-[rgba(255,120,130,0.9)] bg-[rgba(255,45,63,0.85)]" />
            </div>
          </div>

          {/* controles de toque */}
          <div className="absolute bottom-6 left-1/2 grid -translate-x-1/2 grid-cols-3 gap-2 md:hidden">
            <span />
            <Toque icone={<ChevronUp size={19} />} campo="acelerar" jogo={jogo} />
            <span />
            <Toque icone={<ChevronLeft size={19} />} campo="esquerda" jogo={jogo} />
            <Toque icone={<ChevronDown size={19} />} campo="frear" jogo={jogo} />
            <Toque icone={<ChevronRight size={19} />} campo="direita" jogo={jogo} />
          </div>

          <button
            onClick={() => concluir(false)}
            className="num absolute top-6 right-8 text-[9px] tracking-[0.28em] text-[rgba(140,165,195,0.45)] uppercase transition hover:text-[rgba(255,90,102,0.9)]"
          >
            ESC · abandonar
          </button>

          <div
            ref={refVinheta}
            className="pointer-events-none absolute inset-0"
            style={{ background: 'radial-gradient(ellipse at center, transparent 42%, rgba(2,4,8,0.9) 105%)', opacity: 0.2 }}
          />
        </>
      )}

      {/* ---------------- desfecho ---------------- */}
      {(concluida || abortada) && (
        <Desfecho sucesso={concluida} estado={estado.current} jogo={jogo} onFechar={encerrar} def={def} />
      )}
    </div>
  );
}

/** Aviso de colisão: pisca a moldura e some sozinho. */
function AvisoColisao({ aviso }: { aviso: { texto: string; restantes: number; token: number } }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline();
      tl.fromTo('.col-flash', { opacity: 0.55 }, { opacity: 0, duration: 0.55, ease: 'power2.out' }, 0)
        .fromTo(
          '.col-texto',
          { opacity: 0, scale: 1.18, filter: 'blur(10px)' },
          { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.45, ease: 'expo.out' },
          0,
        )
        .to('.col-texto', { opacity: 0, y: -14, duration: 0.5, ease: 'power2.in' }, 1.9)
        .fromTo('.col-borda', { opacity: 0.9 }, { opacity: 0, duration: 1.4, ease: 'power2.out' }, 0);
    }, ref);
    return () => ctx.revert();
  }, [aviso.token]);

  const cor = aviso.restantes === 0 ? '#ff2d3f' : aviso.restantes === 1 ? '#ff2d3f' : '#ffab2e';
  return (
    <div ref={ref} className="pointer-events-none absolute inset-0 z-10">
      <div className="col-flash absolute inset-0" style={{ background: `${cor}33` }} />
      <div className="col-borda absolute inset-0" style={{ boxShadow: `inset 0 0 140px ${cor}55, inset 0 0 0 2px ${cor}88` }} />
      <div className="col-texto absolute top-[22%] left-1/2 -translate-x-1/2 text-center">
        <div
          className="font-[var(--font-display)] text-[34px] leading-none font-bold tracking-[0.2em] md:text-[46px]"
          style={{ color: cor, textShadow: `0 0 30px ${cor}88` }}
        >
          {aviso.texto}
        </div>
        <div className="num mt-2 text-[11px] tracking-[0.3em] uppercase" style={{ color: cor }}>
          {aviso.restantes > 0 ? `${aviso.restantes} de 3 restantes` : 'missão perdida'}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

let ultimaDist = -1;
function setDistanciaThrottled(v: number, set: (n: number) => void) {
  const arred = Math.round(v / 40) * 40;
  if (arred !== ultimaDist) {
    ultimaDist = arred;
    set(v);
  }
}

/** Minimapa: malha simplificada + jogador e alvo. */
function desenharMinimapa(cv: HTMLCanvasElement | null, e: EstadoMissao) {
  if (!cv) return;
  const g = cv.getContext('2d');
  if (!g) return;
  const S = cv.width;
  const R = S / 2;
  const ALCANCE = 620; // unidades do mundo visíveis no minimapa

  g.clearRect(0, 0, S, S);
  g.save();
  g.beginPath();
  g.arc(R, R, R - 1, 0, Math.PI * 2);
  g.clip();

  g.fillStyle = 'rgba(10,15,23,0.82)';
  g.fillRect(0, 0, S, S);

  // gira o mundo para o carro apontar sempre para cima
  g.translate(R, R);
  g.rotate(e.jogador.dir);
  const k = R / ALCANCE;

  // vias principais
  g.strokeStyle = 'rgba(150,180,220,0.45)';
  g.lineWidth = 2;
  for (const r of CITY.roads) {
    if (r.kind === 'rua') continue;
    if (r.horizontal) {
      const z = (r.a.z - e.jogador.z) * k;
      if (Math.abs(z) > R) continue;
      g.beginPath();
      g.moveTo(-R, z);
      g.lineTo(R, z);
      g.stroke();
    } else {
      const x = (r.a.x - e.jogador.x) * k;
      if (Math.abs(x) > R) continue;
      g.beginPath();
      g.moveTo(x, -R);
      g.lineTo(x, R);
      g.stroke();
    }
  }

  // limite do município fictício
  g.strokeStyle = 'rgba(255,171,46,0.4)';
  g.lineWidth = 1.5;
  g.strokeRect((-WORLD - e.jogador.x) * k, (-WORLD - e.jogador.z) * k, WORLD * 2 * k, WORLD * 2 * k);

  // alvo
  const ax = (e.alvoMundo.x - e.jogador.x) * k;
  const az = (e.alvoMundo.z - e.jogador.z) * k;
  const dist = Math.hypot(ax, az);
  const cx = dist > R - 10 ? (ax / dist) * (R - 10) : ax;
  const cz = dist > R - 10 ? (az / dist) * (R - 10) : az;
  g.fillStyle = '#ff2d3f';
  g.beginPath();
  g.arc(cx, cz, dist > R - 10 ? 3.5 : 5, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // jogador sempre no centro, apontando para cima
  g.save();
  g.translate(R, R);
  g.fillStyle = '#2ea6ff';
  g.beginPath();
  g.moveTo(0, -7);
  g.lineTo(5, 6);
  g.lineTo(0, 3);
  g.lineTo(-5, 6);
  g.closePath();
  g.fill();
  g.restore();

  // norte
  g.fillStyle = 'rgba(140,170,205,0.5)';
  g.font = '600 11px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  g.fillText('N', R, 15);
}

/* ---------------- sequência de conclusão ---------------- */
function Desfecho({
  sucesso,
  estado,
  jogo,
  onFechar,
  def,
}: {
  sucesso: boolean;
  estado: EstadoMissao;
  jogo: React.MutableRefObject<ChaseGame | null>;
  onFechar: () => void;
  def: (typeof MISSOES)[keyof typeof MISSOES];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pronto, setPronto] = useState(false);

  useLayoutEffect(() => {
    if (!ref.current) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' }, onComplete: () => setPronto(true) });
      // 0.0s a cena já desacelerou (feito no motor 3D)
      tl.fromTo('.fim-veu', { opacity: 0 }, { opacity: 1, duration: 1.1 }, 0.3)
        // 1.0s o sinal de confirmação
        .fromTo(
          '.fim-check',
          { opacity: 0, scale: 0.4, filter: 'blur(14px)' },
          { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.85, ease: 'back.out(2.2)' },
          1.0,
        )
        .fromTo('.fim-anel', { scale: 0.5, opacity: 0.9 }, { scale: 1.9, opacity: 0, duration: 1.5, ease: 'power2.out' }, 1.05)
        // 1.3s título
        .fromTo(
          '.fim-titulo',
          { opacity: 0, y: 18, letterSpacing: '0.7em', filter: 'blur(12px)' },
          { opacity: 1, y: 0, letterSpacing: '0.26em', filter: 'blur(0px)', duration: 1.0 },
          1.3,
        )
        .fromTo('.fim-regua', { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: 'power3.inOut' }, 1.55)
        .fromTo('.fim-sub', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.7 }, 1.7)
        // 1.8s estatísticas
        .fromTo('[data-stat]', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.12 }, 1.9)
        // 2.5s botão
        .fromTo('.fim-btn', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6 }, 2.6);
    }, ref);
    return () => ctx.revert();
  }, []);

  const voltar = () => {
    const tl = jogo.current?.sairParaOMapa(2.0);
    gsap.to('.fim-conteudo', { opacity: 0, y: -20, filter: 'blur(10px)', duration: 0.7, ease: 'power2.in' });
    gsap.to('.fim-veu', { opacity: 1, backgroundColor: 'rgba(4,6,10,0.98)', duration: 1.9, ease: 'power2.inOut' });
    if (tl) tl.eventCallback('onComplete', onFechar);
    else window.setTimeout(onFechar, 800);
  };

  const cor = sucesso ? '#26e08a' : '#ffab2e';
  const nota = calcularNota(estado.tempo, estado.vidas);
  const minutos = Math.floor(estado.tempo / 60);
  const segundos = Math.floor(estado.tempo % 60);

  return (
    <div ref={ref} className="absolute inset-0">
      <div className="fim-veu absolute inset-0 bg-[rgba(4,6,10,0.72)] backdrop-blur-[3px]" />

      <div className="fim-conteudo absolute inset-0 grid place-items-center px-6 text-center">
        <div>
          {/* ✓ */}
          <div className="relative mx-auto grid h-[74px] w-[74px] place-items-center">
            <span
              className="fim-anel absolute inset-0 rounded-full border"
              style={{ borderColor: cor }}
            />
            <span
              className="fim-check text-[46px] leading-none"
              style={{ color: cor, textShadow: `0 0 34px ${cor}88` }}
            >
              {sucesso ? '✓' : '—'}
            </span>
          </div>

          <h1
            className="fim-titulo mt-7 font-[var(--font-display)] text-[9vw] leading-none font-bold md:text-[62px]"
            style={{ color: sucesso ? '#ffffff' : cor }}
          >
            {sucesso ? def.conclusao : estado.vidas === 0 ? 'VEÍCULO INUTILIZADO' : 'MISSÃO ENCERRADA'}
          </h1>
          <div
            className="fim-regua mx-auto mt-4 h-px w-[min(400px,74vw)] origin-center"
            style={{ background: `linear-gradient(90deg, transparent, ${cor}, transparent)` }}
          />
          <p className="fim-sub num mt-4 text-[12px] tracking-[0.42em] uppercase" style={{ color: cor }}>
            Missão {def.numero} · {def.nome.toLowerCase()} simulada
          </p>

          {sucesso && (
            <>
              {/* nota da missão */}
              <div className="mt-8 flex items-center justify-center gap-5">
                <div
                  className="grid h-[84px] w-[84px] place-items-center border-2"
                  style={{ borderColor: nota.cor, boxShadow: `0 0 40px -10px ${nota.cor}` }}
                >
                  <span
                    className="num text-[46px] leading-none font-bold"
                    style={{ color: nota.cor, textShadow: `0 0 28px ${nota.cor}66` }}
                  >
                    {nota.letra}
                  </span>
                </div>
                <div className="text-left">
                  <div className="num text-[9px] tracking-[0.3em] text-[rgba(140,165,195,0.55)] uppercase">
                    Desempenho
                  </div>
                  <div className="num text-[26px] leading-tight font-light text-white tabular-nums">
                    {nota.pontos}
                    <span className="text-[13px] text-[rgba(140,165,195,0.6)]"> / 100</span>
                  </div>
                  <div className="num mt-1 text-[10px] tracking-[0.16em] text-[var(--color-fog)] uppercase">
                    {minutos}:{String(segundos).padStart(2, '0')} · {nota.batidas === 0 ? 'sem batidas' : nota.batidas === 1 ? '1 batida' : `${nota.batidas} batidas`}
                  </div>
                </div>
              </div>

              <div className="mt-8 flex items-start justify-center gap-10">
                <Stat rotulo="Tempo" valor={`${minutos}:${String(segundos).padStart(2, '0')}`} />
                <Stat rotulo="Aproximação" valor={`${Math.round(estado.progresso * 100)}%`} />
                <Stat rotulo="Resultado" valor={def.resultado} />
              </div>
            </>
          )}

          <button
            onClick={voltar}
            disabled={!pronto}
            className="fim-btn num group mt-11 border-b px-2 pb-2 text-[12px] font-bold tracking-[0.32em] text-white uppercase transition-colors disabled:opacity-40"
            style={{ borderColor: `${cor}88` }}
          >
            Retornar ao centro
            <span className="ml-3 inline-block transition-transform group-hover:translate-x-1">→</span>
          </button>

          <p className="num mt-8 text-[8.5px] tracking-[0.24em] text-[rgba(120,140,165,0.55)] uppercase">
            Simulação acadêmica
          </p>
        </div>
      </div>
    </div>
  );
}

function Stat({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div data-stat className="text-center">
      <div className="num text-[8.5px] tracking-[0.34em] text-[rgba(140,165,195,0.55)] uppercase">{rotulo}</div>
      <div className="num mt-1.5 text-[17px] font-light tracking-[0.1em] text-white">{valor}</div>
    </div>
  );
}

function Tecla({ t, d }: { t: string; d: string }) {
  return (
    <span className="num flex items-baseline gap-2 text-[10px] tracking-[0.18em] uppercase">
      <strong className="font-bold text-white">{t}</strong>
      <span className="text-[rgba(140,165,195,0.6)]">{d}</span>
    </span>
  );
}

function Toque({
  icone,
  campo,
  jogo,
}: {
  icone: React.ReactNode;
  campo: 'acelerar' | 'frear' | 'esquerda' | 'direita';
  jogo: React.MutableRefObject<ChaseGame | null>;
}) {
  const set = (v: boolean) => {
    if (jogo.current) jogo.current.entradaExterna[campo] = v;
  };
  return (
    <button
      onPointerDown={() => set(true)}
      onPointerUp={() => set(false)}
      onPointerLeave={() => set(false)}
      onPointerCancel={() => set(false)}
      className="grid h-[52px] w-[52px] touch-none place-items-center rounded-full border border-[rgba(140,170,205,0.28)] bg-[rgba(8,12,18,0.5)] text-[rgba(226,236,247,0.85)] backdrop-blur-md active:bg-[rgba(46,166,255,0.24)]"
    >
      {icone}
    </button>
  );
}

/**
 * Nota da missão: parte de 100, desconta o tempo acima do previsto e cada
 * batida. É narrativa, não mede nada de verdade — existe para fechar a
 * partida com um resultado e alimentar o quadro de recordes.
 */
export function calcularNota(tempo: number, vidas: number) {
  const PREVISTO = 70; // segundos de referência
  const batidas = Math.max(0, 3 - vidas);
  const atraso = Math.max(0, tempo - PREVISTO);
  const pontos = Math.max(0, Math.round(100 - atraso * 0.8 - batidas * 18));
  const letra = pontos >= 85 ? 'S' : pontos >= 70 ? 'A' : pontos >= 52 ? 'B' : pontos >= 34 ? 'C' : 'D';
  const cor = pontos >= 85 ? '#26e08a' : pontos >= 52 ? '#2ea6ff' : pontos >= 34 ? '#ffab2e' : '#ff2d3f';
  return { pontos, letra, cor, batidas };
}
