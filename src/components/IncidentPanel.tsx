import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  X,
  Crosshair,
  Radar,
  Loader2,
  Send,
  CheckCircle2,
  ListTree,
  Navigation,
  MapPin,
  Clock,
  Play,
  Pause,
  Volume2,
  Radio,
  ScanLine,
  ShieldAlert,
  Gamepad2,
  Ban,
  UserRound,
  ChevronsRight,
} from 'lucide-react';
import { ETAPAS_ANALISE, useSim } from '../sim/store';
import { ETAPAS, PRIORIDADE_COLOR, STATUS_COLOR, STATUS_LABEL, hhmmss, indiceEtapa } from '../data/incidents';
import { AGENT_STATUS_COLOR, AGENT_STATUS_LABEL } from '../data/agents';
import { CHANNEL_BY_ID } from '../data/communications';
import { TRANSCRIPT_BY_ID } from '../data/transcripts';
import { distanciaSimuladaKm } from '../data/locations';
import type { FluxoEtapa, Incident } from '../types';
import VerificacaoPanel from './VerificacaoPanel';

export default function IncidentPanel() {
  const selectedId = useSim((s) => s.selectedId);
  const incidents = useSim((s) => s.incidents);
  const etapa = useSim((s) => s.fluxo.etapa);
  const select = useSim((s) => s.select);
  const flyTo = useSim((s) => s.flyTo);
  const setDrawer = useSim((s) => s.setDrawer);
  const setPessoa = useSim((s) => s.setPessoa);

  const inc = incidents.find((i) => i.id === selectedId) ?? null;
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !inc) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.fromTo(el, { x: 46, opacity: 0, filter: 'blur(12px)' }, { x: 0, opacity: 1, filter: 'blur(0px)', duration: 0.7 })
        .fromTo('.painel-regua', { scaleY: 0 }, { scaleY: 1, duration: 0.6, ease: 'power3.out' }, 0.05)
        .from('[data-bloco]', { opacity: 0, y: 20, duration: 0.5, stagger: 0.07 }, 0.15);
    }, el);
    return () => ctx.revert();
  }, [inc?.id]);

  if (!inc) return null;
  const cor = STATUS_COLOR[inc.status];

  return (
    <aside
      ref={root}
      className="painel-ocorrencia relative z-30 flex w-full shrink-0 flex-col rounded-t-xl border-t border-l border-[var(--hud-line)] bg-[rgba(6,9,13,0.97)] lg:rounded-none lg:border-t-0 backdrop-blur-xl lg:w-[424px] xl:w-[440px]"
      style={{ boxShadow: '-24px 0 70px -40px rgba(0,0,0,0.95)' }}
    >
      {/* alça: indica que o painel é uma folha arrastável no celular */}
      <span className="absolute top-1.5 left-1/2 h-[3px] w-10 -translate-x-1/2 rounded-full bg-[rgba(140,170,205,0.3)] lg:hidden" />

      <span
        className="painel-regua absolute inset-y-0 left-0 w-[2px] origin-top"
        style={{ background: `linear-gradient(180deg, ${cor}, ${cor}33, transparent)` }}
      />

      <header className="flex shrink-0 items-start justify-between gap-2 border-b border-[var(--hud-line)] px-4 pt-4 pb-3 lg:pt-3.5">
        <div className="min-w-0">
          <div className="hud-label mb-1">Ocorrência</div>
          <h2 className="num text-[22px] leading-none font-bold tracking-[0.12em]" style={{ color: cor }}>
            {inc.id}
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => flyTo(inc.pos, 0.26)}
            title="Centralizar no mapa"
            className="grid h-7 w-7 place-items-center border border-[var(--hud-line)] text-[var(--color-fog)] transition hover:border-[rgba(46,166,255,0.5)] hover:text-white"
          >
            <Crosshair size={13} />
          </button>
          <button
            onClick={() => select(null)}
            title="Fechar"
            className="grid h-7 w-7 place-items-center border border-[var(--hud-line)] text-[var(--color-fog)] transition hover:border-[rgba(255,45,63,0.5)] hover:text-white"
          >
            <X size={13} />
          </button>
        </div>
      </header>

      <div className="flex-1 space-y-3.5 overflow-y-auto px-3.5 py-3.5 sm:px-4">
        <div data-bloco className="space-y-2.5">
          <span
            className="num inline-flex items-center gap-2 border px-2.5 py-1.5 text-[10.5px] font-bold tracking-[0.22em] uppercase"
            style={{
              borderColor: `${PRIORIDADE_COLOR[inc.prioridade]}55`,
              background: `${PRIORIDADE_COLOR[inc.prioridade]}12`,
              color: PRIORIDADE_COLOR[inc.prioridade],
            }}
          >
            <span
              className="h-[7px] w-[7px] rounded-full"
              style={{ background: PRIORIDADE_COLOR[inc.prioridade], boxShadow: `0 0 10px ${PRIORIDADE_COLOR[inc.prioridade]}` }}
            />
            {inc.prioridade} PRIORIDADE
          </span>

          <div className="flex items-baseline gap-2">
            <MapPin size={15} className="translate-y-[2px] text-[var(--color-nx-blue)]" />
            <span className="text-[17px] leading-tight font-semibold text-white sm:text-[19px]">{inc.bairro}</span>
          </div>
          <div className="num flex items-center gap-2 text-[12px] text-[var(--color-fog)]">
            <Clock size={12} />
            {hhmmss(inc.criadaEm)}
            <span className="text-[var(--color-ash)]">·</span>
            <span className="truncate">{inc.endereco}</span>
          </div>
        </div>

        <div data-bloco>
          <Etapas incidente={inc} />
        </div>

        {/* ---------------- corpo da etapa ---------------- */}
        <div data-bloco className="space-y-3">
          <BotaoPular etapa={etapa} />
          {etapa === 'analisando_ocorrencia' && <AnalisandoOcorrencia />}
          {etapa === 'comunicacao' && <PainelComunicacao inc={inc} />}
          {etapa === 'transcricao' && <Transcricao inc={inc} />}
          {etapa === 'processando' && <Processando />}
          {(etapa === 'resultado' || etapa === 'verificacao' || etapa === 'decisao') && <ResultadoAnalise inc={inc} />}
          {etapa === 'verificacao' && (
            <>
              <div className="num border border-[rgba(46,166,255,0.35)] bg-[rgba(46,166,255,0.05)] px-3 py-2.5 text-[10px] leading-relaxed tracking-[0.14em] text-[var(--color-nx-blue)] uppercase">
                Verificação obrigatória aberta no centro da tela
              </div>
              <VerificacaoPanel />
            </>
          )}
          {etapa === 'decisao' && <Decisao inc={inc} />}
          {etapa === 'recurso' && <FluxoRecurso inc={inc} />}
          {etapa === 'acionamento' && <LogAcionamento />}
          {etapa === 'acompanhamento' && <Acompanhamento inc={inc} />}
          {etapa === 'no_local' && <NoLocal inc={inc} />}
          {etapa === 'missao_disponivel' && <MissaoDisponivel />}
          {etapa === 'concluida' && <Resolvida inc={inc} />}
        </div>

        <button
          data-bloco
          onClick={() => setPessoa(inc.pessoaId)}
          className="num flex w-full items-center justify-center gap-2 border border-[var(--hud-line)] px-3 py-2.5 text-[10.5px] tracking-[0.2em] text-[var(--color-mist)] uppercase transition hover:border-[rgba(168,107,255,0.45)] hover:text-white"
        >
          <UserRound size={13} /> Ficha do personagem
        </button>

        <button
          data-bloco
          onClick={() => setDrawer('detalhes')}
          className="num flex w-full items-center justify-center gap-2 border border-[var(--hud-line)] px-3 py-2.5 text-[10.5px] tracking-[0.2em] text-[var(--color-mist)] uppercase transition hover:border-[rgba(46,166,255,0.45)] hover:text-white"
        >
          <ListTree size={13} /> Ver detalhes
        </button>

        <p data-bloco className="num text-[9px] leading-relaxed tracking-[0.06em] text-[var(--color-ash)]">
          Todos os dados desta ocorrência são gerados pela simulação. Veja o rodapé para os detalhes.
        </p>
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ */

function Etapas({ incidente }: { incidente: Incident }) {
  const atual = indiceEtapa(incidente.status);
  return (
    <div>
      <div className="mb-2 flex items-center gap-1">
        {ETAPAS.map((e, i) => (
          <span
            key={e.status}
            className="h-[3px] flex-1 transition-all duration-700"
            style={{
              background: i <= atual ? STATUS_COLOR[e.status] : 'rgba(255,255,255,0.08)',
              boxShadow: i === atual ? `0 0 10px ${STATUS_COLOR[e.status]}` : 'none',
            }}
          />
        ))}
      </div>
      <div className="num text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: STATUS_COLOR[incidente.status] }}>
        {STATUS_LABEL[incidente.status]}
      </div>
    </div>
  );
}

function Cartao({ children, cor, className = '' }: { children: React.ReactNode; cor: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    gsap.fromTo(
      ref.current,
      { opacity: 0, y: 16, filter: 'blur(8px)' },
      { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.55, ease: 'expo.out' },
    );
  }, []);
  return (
    <div
      ref={ref}
      className={`border p-3 ${className}`}
      style={{ borderColor: `${cor}55`, background: `${cor}0d`, boxShadow: `0 0 30px -18px ${cor}` }}
    >
      {children}
    </div>
  );
}

/* ---------------- CENA 1 ---------------- */
function AnalisandoOcorrencia() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ctx = gsap.context(() => {
      gsap.to('.scan-linha', { y: 54, duration: 1.1, repeat: -1, yoyo: true, ease: 'sine.inOut' });
      gsap.to('.scan-ponto', { opacity: 0.2, duration: 0.45, stagger: 0.12, repeat: -1, yoyo: true });
    }, ref);
    return () => ctx.revert();
  }, []);
  return (
    <div ref={ref}>
      <Cartao cor="#ff2d3f">
        <div className="relative h-[58px] overflow-hidden border border-[rgba(255,45,63,0.2)] bg-[rgba(0,0,0,0.3)]">
          <span className="scan-linha absolute inset-x-0 top-0 h-[2px] bg-[linear-gradient(90deg,transparent,#ff2d3f,transparent)]" />
          <div className="grid-bg absolute inset-0 opacity-40" />
          <div className="absolute inset-0 grid place-items-center">
            <span className="num flex items-center gap-2 text-[11px] tracking-[0.22em] text-[var(--color-nx-red)] uppercase">
              <ScanLine size={14} />
              Analisando ocorrência...
              <span className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="scan-ponto h-1 w-1 rounded-full bg-[var(--color-nx-red)]" />
                ))}
              </span>
            </span>
          </div>
        </div>
      </Cartao>
    </div>
  );
}

/* ---------------- CENA 2 ---------------- */
function PainelComunicacao({ inc }: { inc: Incident }) {
  const ouvir = useSim((s) => s.ouvirComunicacao);
  const comm = useSim((s) => s.comms.find((c) => c.incidenteId === inc.id) ?? s.comms.find((c) => c.canalId === inc.canalId));
  const canal = CHANNEL_BY_ID[inc.canalId];

  return (
    <Cartao cor="#a86bff">
      <div className="hud-label mb-1.5">Comunicação associada</div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="num text-[15px] font-bold tracking-[0.16em] text-white">{canal?.nome ?? 'CANAL SIMULADO'}</span>
        <span className="num text-[13px] text-[var(--color-mist)]">{hhmmss(comm?.inicioEm ?? inc.criadaEm)}</span>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <Mini rotulo="Frequência" valor={canal?.frequencia ?? '—'} />
        <Mini rotulo="Setor" valor={canal?.setor ?? '—'} />
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <span className="num flex items-center gap-1.5 border border-[rgba(255,171,46,0.4)] bg-[rgba(255,171,46,0.08)] px-2 py-1 text-[9.5px] tracking-[0.18em] text-[var(--color-nx-amber)] uppercase">
          <span className="blink h-[5px] w-[5px] rounded-full bg-[var(--color-nx-amber)]" />
          Processando
        </span>
        <span className="num text-[10px] text-[var(--color-fog)]">{comm?.rotulo}</span>
      </div>

      <button
        onClick={ouvir}
        className="num mt-3 flex w-full items-center justify-center gap-2 border px-3 py-3 text-[12px] font-bold tracking-[0.2em] uppercase transition"
        style={{
          borderColor: 'rgba(168,107,255,0.6)',
          background: 'rgba(168,107,255,0.14)',
          color: '#c79bff',
          boxShadow: '0 0 30px -12px #a86bff',
        }}
      >
        <Play size={14} /> Ouvir comunicação
      </button>

      <p className="num mt-2 text-[9px] leading-relaxed tracking-[0.08em] text-[var(--color-fog)]">
        Áudio sintetizado na hora pelo navegador. O microfone nunca é utilizado.
      </p>
    </Cartao>
  );
}

/* ---------------- CENAS 3/4/5 ---------------- */
function Transcricao({ inc }: { inc: Incident }) {
  const playback = useSim((s) => s.playback);
  const stop = useSim((s) => s.stopComm);
  const ouvir = useSim((s) => s.ouvirComunicacao);
  const volume = useSim((s) => s.volume);
  const setVolume = useSim((s) => s.setVolume);
  const scroller = useRef<HTMLDivElement>(null);
  const ultimo = useRef<HTMLLIElement>(null);

  const tr = playback ? TRANSCRIPT_BY_ID[playback.transcriptId] : null;
  const linhas = tr && playback ? tr.linhas.slice(0, Math.max(0, playback.lineIndex + 1)) : [];

  useEffect(() => {
    const el = scroller.current;
    if (el) gsap.to(el, { scrollTop: el.scrollHeight, duration: 0.6, ease: 'power2.out', overwrite: true });
  }, [playback?.lineIndex]);

  useLayoutEffect(() => {
    if (!ultimo.current) return;
    gsap.fromTo(
      ultimo.current,
      { opacity: 0, x: -10, filter: 'blur(5px)' },
      { opacity: 1, x: 0, filter: 'blur(0px)', duration: 0.45, ease: 'power2.out' },
    );
  }, [playback?.lineIndex]);

  return (
    <Cartao cor="#a86bff">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="num flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-[var(--color-nx-violet)] uppercase">
          <Radio size={12} /> Transcrição
        </span>
        <span className="num text-[10px] text-[var(--color-fog)]">
          {hhmmss((playback?.startSim ?? inc.criadaEm) + (playback?.elapsed ?? 0))}
        </span>
      </div>

      {/* controles */}
      <div className="mb-2.5 flex items-center gap-2 border-b border-[var(--hud-line)] pb-2">
        <button
          onClick={() => (playback?.playing ? stop() : ouvir())}
          className="num flex items-center gap-1.5 border border-[rgba(168,107,255,0.45)] bg-[rgba(168,107,255,0.1)] px-2 py-1 text-[9.5px] tracking-[0.16em] text-[#c79bff] uppercase"
        >
          {playback?.playing ? <Pause size={11} /> : <Play size={11} />}
          {playback?.playing ? 'Pausar' : 'Reproduzir'}
        </button>
        <Volume2 size={12} className="ml-1 text-[var(--color-fog)]" />
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => setVolume(parseFloat(e.target.value))}
          className="h-[3px] flex-1 cursor-pointer appearance-none bg-[rgba(255,255,255,0.12)] accent-[#a86bff]"
          aria-label="Volume da simulação"
        />
      </div>

      {/* forma de onda */}
      <div className="mb-2.5 flex h-7 items-end gap-[2px]">
        {Array.from({ length: 42 }).map((_, i) => (
          <Barra key={i} indice={i} ativo={!!playback?.playing} />
        ))}
      </div>

      <div ref={scroller} className="max-h-[236px] min-h-[120px] overflow-y-auto pr-1">
        <ul className="space-y-2.5">
          {linhas.map((l, i) => {
            const atual = i === (playback?.lineIndex ?? -1);
            const palavras = l.texto.split(' ');
            const visiveis = atual ? Math.max(1, Math.ceil((playback?.wordProgress ?? 1) * palavras.length)) : palavras.length;
            return (
              <li
                key={`${l.t}-${i}`}
                ref={atual ? ultimo : undefined}
                className="border-l pl-2.5"
                style={{ borderColor: atual ? '#a86bff' : 'var(--hud-line)' }}
              >
                <div className="mb-0.5 flex items-center gap-2">
                  <span className="num text-[9px] tracking-[0.12em] text-[var(--color-fog)]">
                    {hhmmss((playback?.startSim ?? 0) + l.t)}
                  </span>
                  <span className="num text-[9px] tracking-[0.16em] text-[var(--color-nx-violet)] uppercase">{l.falante}</span>
                </div>
                <p className={`text-[13px] leading-relaxed ${atual ? 'text-white' : 'text-[var(--color-mist)]'}`}>
                  <span>&ldquo;</span>
                  {palavras.slice(0, visiveis).map((p, k) => {
                    const limpo = p.toLowerCase().replace(/[.,?!"…]/g, '');
                    const destacada = (l.destaque ?? []).some((d) => d.toLowerCase().includes(limpo) && limpo.length > 3);
                    const ultimaPalavra = atual && k === visiveis - 1;
                    return (
                      <span
                        key={k}
                        style={
                          destacada
                            ? { color: '#ffab2e', textShadow: '0 0 10px rgba(255,171,46,0.5)' }
                            : ultimaPalavra
                              ? { color: '#fff', background: 'rgba(168,107,255,0.22)' }
                              : undefined
                        }
                      >
                        {p}{' '}
                      </span>
                    );
                  })}
                  {visiveis >= palavras.length && <span>&rdquo;</span>}
                  {atual && playback?.playing && visiveis < palavras.length && <span className="caret" />}
                </p>
              </li>
            );
          })}
        </ul>
      </div>

      <PalavrasChave />
    </Cartao>
  );
}

function PalavrasChave() {
  const termos = useSim((s) => s.analysis.termos);
  if (!termos.length) return null;
  return (
    <div className="mt-2.5 border-t border-[var(--hud-line)] pt-2">
      <div className="hud-label mb-1.5">Expressões observadas</div>
      <div className="flex flex-wrap gap-1">
        {termos.map((t, i) => (
          <span
            key={`${t}-${i}`}
            className="num border border-[rgba(255,171,46,0.4)] bg-[rgba(255,171,46,0.08)] px-1.5 py-[2px] text-[9px] tracking-[0.1em] text-[var(--color-nx-amber)] uppercase"
            style={{ animation: `softBlink 2s ${i * 0.2}s ease-in-out` }}
          >
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

function Barra({ indice, ativo }: { indice: number; ativo: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!ativo) {
      gsap.to(el, { height: 2, duration: 0.4, ease: 'power2.out' });
      return;
    }
    const tw = gsap.to(el, {
      height: () => 3 + Math.random() * 20,
      duration: 0.12 + Math.random() * 0.16,
      repeat: -1,
      repeatRefresh: true,
      ease: 'power1.inOut',
      delay: indice * 0.006,
    });
    return () => {
      tw.kill();
    };
  }, [ativo, indice]);
  return (
    <span
      ref={ref}
      className="flex-1"
      style={{ height: 2, background: ativo ? 'linear-gradient(180deg,#a86bff,#2ea6ff)' : 'rgba(255,255,255,0.12)' }}
    />
  );
}

/* ---------------- CENA 6 ---------------- */
function Processando() {
  const etapaAnalise = useSim((s) => s.fluxo.etapaAnalise);
  const progresso = useSim((s) => s.fluxo.progressoAnalise);

  return (
    <Cartao cor="#ffab2e">
      <div className="hud-label mb-2.5">Análise da comunicação</div>
      <ul className="space-y-2.5">
        {ETAPAS_ANALISE.map((rotulo, i) => {
          const feita = i < etapaAnalise;
          const ativa = i === etapaAnalise;
          const p = feita ? 100 : ativa ? progresso : 0;
          return (
            <li key={rotulo}>
              <div className="mb-1 flex items-baseline justify-between">
                <span
                  className="num text-[10px] tracking-[0.14em] uppercase"
                  style={{ color: feita ? '#26e08a' : ativa ? '#ffab2e' : 'var(--color-fog)' }}
                >
                  {rotulo}
                </span>
                <span className="num text-[10px] tabular-nums" style={{ color: feita ? '#26e08a' : 'var(--color-fog)' }}>
                  {Math.round(p)}%
                </span>
              </div>
              <div className="flex gap-[3px]">
                {Array.from({ length: 14 }).map((_, k) => {
                  const aceso = k < Math.round((p / 100) * 14);
                  const c = feita ? '#26e08a' : '#ffab2e';
                  return (
                    <span
                      key={k}
                      className="h-[5px] flex-1 transition-all duration-150"
                      style={{ background: aceso ? c : 'rgba(255,255,255,0.07)', boxShadow: aceso ? `0 0 8px -2px ${c}` : 'none' }}
                    />
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex items-center justify-between border-t border-[var(--hud-line)] pt-2">
        <span className="num text-[9.5px] tracking-[0.16em] text-[var(--color-fog)] uppercase">Progresso total</span>
        <span className="num text-[16px] font-bold text-[var(--color-nx-amber)] tabular-nums">
          {Math.round(((etapaAnalise + progresso / 100) / ETAPAS_ANALISE.length) * 100)}%
        </span>
      </div>
    </Cartao>
  );
}

/* ---------------- CENA 7 ---------------- */
function ResultadoAnalise({ inc }: { inc: Incident }) {
  const analysis = useSim((s) => s.analysis);
  const nivel = inc.nivelAtencao;
  const corNivel = nivel === 'ALTO' ? '#ff2d3f' : nivel === 'MODERADO' ? '#ffab2e' : '#26e08a';

  return (
    <Cartao cor="#ff2d3f">
      <div className="hud-label mb-2">Resultado da análise</div>

      <div className="mb-2.5">
        <div className="hud-label mb-1">Contexto identificado</div>
        <div className="text-[14px] leading-snug font-semibold text-white">{inc.classificacao}</div>
      </div>

      <div className="mb-2.5">
        <div className="mb-1 flex items-baseline justify-between">
          <span className="hud-label">Nível de suspeita simulado</span>
          <span className="num text-[12px] font-bold tracking-[0.16em]" style={{ color: corNivel }}>
            {nivel}
          </span>
        </div>
        <div className="flex gap-[3px]">
          {Array.from({ length: 10 }).map((_, i) => {
            const aceso = i < Math.round((inc.palavrasChave / 100) * 10);
            return (
              <span
                key={i}
                className="h-[6px] flex-1"
                style={{ background: aceso ? corNivel : 'rgba(255,255,255,0.07)', boxShadow: aceso ? `0 0 8px -2px ${corNivel}` : 'none' }}
              />
            );
          })}
        </div>
      </div>

      <div className="mb-2.5 grid grid-cols-2 gap-2">
        <Mini rotulo="Confiança da simulação" valor={`${analysis.confianca || inc.confianca}%`} />
        <Mini rotulo="Status" valor="NECESSITA DE AVALIAÇÃO" />
      </div>

      <div className="flex items-start gap-2 border border-[rgba(255,171,46,0.35)] bg-[rgba(255,171,46,0.06)] px-2.5 py-2">
        <ShieldAlert size={13} className="mt-[1px] shrink-0 text-[var(--color-nx-amber)]" />
        <p className="text-[10.5px] leading-relaxed text-[var(--color-mist)]">
          Classificação gerada artificialmente para fins acadêmicos. Indica apenas{' '}
          <strong className="text-white">possível envolvimento</strong> dentro do roteiro — não é uma
          análise policial real, não é prova de nada e não afirma conduta de ninguém.
        </p>
      </div>
    </Cartao>
  );
}

/* ---------------- CENA 8 ---------------- */
function Decisao({ inc }: { inc: Incident }) {
  const acionar = useSim((s) => s.acionarAgente);
  const encerrar = useSim((s) => s.encerrarAnalise);

  return (
    <Cartao cor="#2ea6ff">
      <div className="hud-label mb-2">Decisão operacional simulada</div>
      <div className="grid grid-cols-3 gap-2">
        <Mini rotulo="Ocorrência" valor={inc.id} />
        <Mini rotulo="Classificação" valor={`PRIORIDADE ${inc.prioridade}`} />
        <Mini rotulo="Status" valor="AGUARDANDO ACIONAMENTO" />
      </div>

      <button
        onClick={() => acionar(inc.id)}
        className="num mt-3 flex w-full items-center justify-center gap-2 overflow-hidden border px-4 py-3.5 text-[12px] font-bold tracking-[0.2em] uppercase transition"
        style={{
          borderColor: 'rgba(255,45,63,0.6)',
          background: 'linear-gradient(90deg, rgba(255,45,63,0.2), rgba(255,45,63,0.06))',
          color: '#ff5d6b',
          boxShadow: '0 0 34px -12px #ff2d3f',
        }}
      >
        <Send size={15} /> Acionar agente
      </button>

      <button
        onClick={encerrar}
        className="num mt-2 flex w-full items-center justify-center gap-2 border border-[var(--hud-line)] px-3 py-2 text-[10px] tracking-[0.18em] text-[var(--color-fog)] uppercase transition hover:border-[rgba(255,45,63,0.4)] hover:text-[var(--color-mist)]"
      >
        <Ban size={12} /> Encerrar análise
      </button>
    </Cartao>
  );
}

/* ---------------- CENA 8b — seleção de recurso ---------------- */
function FluxoRecurso({ inc }: { inc: Incident }) {
  const dispatch = useSim((s) => s.dispatch);
  const agents = useSim((s) => s.agents);
  const confirmar = useSim((s) => s.confirmarAcionamento);
  const cancelar = useSim((s) => s.cancelarAcionamento);
  const setAuto = useSim((s) => s.setAcionamentoAuto);

  if (dispatch.phase === 'buscando') {
    return (
      <Cartao cor="#ffab2e">
        <div className="flex items-center gap-2.5">
          <Loader2 size={16} className="animate-spin text-[var(--color-nx-amber)]" />
          <span className="num text-[11px] tracking-[0.18em] text-[var(--color-nx-amber)] uppercase">
            Solicitação de recurso
          </span>
        </div>
        <p className="num mt-2 text-[10px] tracking-[0.14em] text-[var(--color-mist)] uppercase">
          Localização identificada
        </p>
        <p className="num mt-1 text-[10px] tracking-[0.14em] text-[var(--color-fog)] uppercase">
          Procurando recursos disponíveis...
        </p>
        <div className="mt-2.5 h-[3px] overflow-hidden bg-[rgba(255,255,255,0.07)]">
          <span className="sweep-bar block h-full w-[30%] bg-[linear-gradient(90deg,transparent,#ffab2e,transparent)]" />
        </div>
      </Cartao>
    );
  }

  if (dispatch.phase === 'analisando') {
    return (
      <Cartao cor="#2ea6ff">
        <div className="flex items-center gap-2.5">
          <Radar size={16} className="animate-pulse text-[var(--color-nx-blue)]" />
          <span className="num text-[11px] tracking-[0.18em] text-[var(--color-nx-blue)] uppercase">
            Analisando recursos próximos...
          </span>
        </div>
        <ul className="mt-2.5 space-y-1">
          {dispatch.candidatos.map((id, i) => {
            const a = agents.find((x) => x.id === id);
            if (!a) return null;
            return (
              <li
                key={id}
                className="num flex items-center gap-2 border-l px-2 py-1 text-[10px]"
                style={{ borderColor: AGENT_STATUS_COLOR[a.status], animation: `softBlink 1.4s ${i * 0.18}s ease-in-out infinite` }}
              >
                <span className="font-bold text-white">AGENTE {a.id}</span>
                <span className="text-[var(--color-fog)]">
                  {distanciaSimuladaKm(a.pos, inc.pos).toFixed(1).replace('.', ',')} km
                </span>
                <span className="ml-auto" style={{ color: AGENT_STATUS_COLOR[a.status] }}>
                  {AGENT_STATUS_LABEL[a.status]}
                </span>
              </li>
            );
          })}
        </ul>
      </Cartao>
    );
  }

  if (dispatch.phase === 'selecionado' && dispatch.agentId) {
    return (
      <Cartao cor="#26e08a">
        <div className="hud-label mb-1.5">Recurso mais próximo identificado</div>
        <div className="flex items-end justify-between gap-2">
          <span className="num text-[21px] leading-none font-bold tracking-[0.14em] text-white">
            AGENTE {dispatch.agentId}
          </span>
          <span className="num text-[9px] tracking-[0.16em] text-[var(--color-nx-green)] uppercase">Disponível</span>
        </div>
        <div className="num mt-2 flex items-baseline gap-2 text-[11px]">
          <span className="hud-label">Distância simulada</span>
          <span className="text-[15px] font-bold text-[var(--color-nx-blue)]">
            {dispatch.distanciaInicial.toFixed(1).replace('.', ',')} km
          </span>
        </div>

        <button
          onClick={confirmar}
          className="num mt-3 flex w-full items-center justify-center gap-2 border border-[rgba(38,224,138,0.6)] bg-[rgba(38,224,138,0.14)] px-3 py-3 text-[11.5px] font-bold tracking-[0.2em] text-[#5ff0ad] uppercase transition hover:bg-[rgba(38,224,138,0.24)]"
          style={{ boxShadow: '0 0 30px -12px #26e08a' }}
        >
          <CheckCircle2 size={15} /> Confirmar acionamento
        </button>

        <div className="mt-2 flex items-center justify-between gap-2">
          <label className="num flex cursor-pointer items-center gap-1.5 text-[9px] tracking-[0.14em] text-[var(--color-fog)] uppercase">
            <input type="checkbox" checked={dispatch.auto} onChange={(e) => setAuto(e.target.checked)} className="accent-[#26e08a]" />
            Acionamento automático
          </label>
          <button
            onClick={cancelar}
            className="num text-[9px] tracking-[0.14em] text-[var(--color-fog)] uppercase transition hover:text-[var(--color-nx-red)]"
          >
            Cancelar
          </button>
        </div>
      </Cartao>
    );
  }

  return null;
}

/* ---------------- CENA 9 ---------------- */
function LogAcionamento() {
  const log = useSim((s) => s.fluxo.logAcionamento);
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const linhas = el.querySelectorAll('[data-log]');
    if (!linhas.length) return;
    gsap.fromTo(
      linhas[linhas.length - 1],
      { opacity: 0, x: -16, filter: 'blur(5px)' },
      { opacity: 1, x: 0, filter: 'blur(0px)', duration: 0.45, ease: 'power2.out' },
    );
  }, [log.length]);

  return (
    <Cartao cor="#2ea6ff">
      <div className="hud-label mb-2">Acionamento simulado</div>
      <div ref={ref} className="space-y-1.5 border border-[var(--hud-line)] bg-[rgba(0,0,0,0.3)] p-2.5">
        {log.map((linha, i) => (
          <div key={i} data-log className="num flex items-center gap-1.5 text-[10.5px] tracking-[0.12em] uppercase">
            <span className="text-[var(--color-nx-green)]">›</span>
            <span style={{ color: i === log.length - 1 ? '#fff' : 'var(--color-mist)' }}>{linha}</span>
          </div>
        ))}
        {log.length < 4 && (
          <div className="num flex items-center gap-1.5 text-[10.5px] text-[var(--color-fog)]">
            <Loader2 size={11} className="animate-spin" />
            <span className="caret" />
          </div>
        )}
      </div>
    </Cartao>
  );
}

/* ---------------- CENA 10 ---------------- */
function Acompanhamento({ inc }: { inc: Incident }) {
  const agente = useSim((s) => s.agents.find((a) => a.id === inc.agenteId));
  if (!agente) return null;
  const p = Math.round((agente.progressoRota ?? 0) * 100);

  return (
    <Cartao cor="#2ea6ff">
      <div className="hud-label mb-1.5">Ocorrência em acompanhamento</div>
      <div className="flex items-center gap-2">
        <Navigation size={15} className="text-[var(--color-nx-blue)]" />
        <span className="num text-[11px] font-bold tracking-[0.2em] text-[var(--color-nx-blue)] uppercase">
          Deslocamento
        </span>
        <span className="num ml-auto text-[10px] tracking-[0.14em] text-white">AGENTE {agente.id}</span>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <Mini rotulo="Destino" valor={inc.bairro} />
        <Mini rotulo="Status" valor="A CAMINHO" />
      </div>

      <div className="mt-2.5">
        <div className="mb-1 flex items-baseline justify-between">
          <span className="hud-label">Distância simulada</span>
          <span className="num text-[19px] leading-none font-bold text-white tabular-nums">
            {(agente.distanciaKm ?? 0).toFixed(1).replace('.', ',')}{' '}
            <span className="text-[11px] text-[var(--color-fog)]">km</span>
          </span>
        </div>
        <div className="h-[5px] w-full overflow-hidden bg-[rgba(255,255,255,0.07)]">
          <div
            className="h-full transition-[width] duration-200"
            style={{ width: `${p}%`, background: 'linear-gradient(90deg,#2ea6ff,#a86bff)', boxShadow: '0 0 14px rgba(46,166,255,0.7)' }}
          />
        </div>
      </div>

      <p className="num mt-2 text-[9px] tracking-[0.12em] text-[var(--color-fog)] uppercase">
        O agente está chegando à área da ocorrência
      </p>
    </Cartao>
  );
}

/* ---------------- CENA 11 ---------------- */
function NoLocal({ inc }: { inc: Incident }) {
  const chegada = [...inc.timeline].reverse().find((t) => t.tipo === 'chegada');
  return (
    <Cartao cor="#26e08a">
      <div className="flex items-center gap-2">
        <CheckCircle2 size={16} className="text-[var(--color-nx-green)]" />
        <span className="num text-[13px] font-bold tracking-[0.18em] text-[var(--color-nx-green)] uppercase">
          Agente no local
        </span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <Mini rotulo="Agente" valor={inc.agenteId ?? '—'} />
        <Mini rotulo="Status" valor="ATEND. SIMULADO" />
        <Mini rotulo="Horário" valor={hhmmss(chegada?.t ?? inc.criadaEm)} />
      </div>
    </Cartao>
  );
}

/* ---------------- CENA 13 ---------------- */
function MissaoDisponivel() {
  const iniciar = useSim((s) => s.iniciarMissao);
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!ref.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.obj-titulo',
        { opacity: 0, letterSpacing: '0.6em', filter: 'blur(10px)' },
        { opacity: 1, letterSpacing: '0.18em', filter: 'blur(0px)', duration: 1, ease: 'expo.out' },
      );
      gsap.to('.obj-btn', { boxShadow: '0 0 46px -10px #ff2d3f', duration: 1.2, yoyo: true, repeat: -1, ease: 'sine.inOut' });
      gsap.fromTo('.obj-borda', { scaleX: 0 }, { scaleX: 1, duration: 0.8, stagger: 0.12, ease: 'power3.out' });
    }, ref);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={ref}>
      <Cartao cor="#ff2d3f">
        <div className="obj-borda h-[2px] w-full origin-left bg-[var(--color-nx-red)]" />
        <div className="py-3 text-center">
          <div className="hud-label mb-1.5">Novo objetivo</div>
          <div className="obj-titulo font-[var(--font-display)] text-[19px] leading-tight font-bold text-white">
            INDIVÍDUO FICTÍCIO
            <br />
            EM DESLOCAMENTO
          </div>
          <p className="mt-2 text-[11.5px] leading-relaxed text-[var(--color-mist)]">
            A ocorrência evoluiu para uma nova etapa da simulação.
          </p>
        </div>
        <div className="obj-borda h-[2px] w-full origin-left bg-[var(--color-nx-red)]" />

        <button
          onClick={iniciar}
          className="obj-btn num mt-3 flex w-full items-center justify-center gap-2 border px-4 py-3.5 text-[13px] font-bold tracking-[0.24em] uppercase transition"
          style={{
            borderColor: 'rgba(255,45,63,0.65)',
            background: 'linear-gradient(90deg, rgba(255,45,63,0.24), rgba(255,45,63,0.08))',
            color: '#ff6b78',
          }}
        >
          <Gamepad2 size={16} /> Iniciar missão
        </button>

        <p className="num mt-2 text-[9px] leading-relaxed tracking-[0.08em] text-[var(--color-fog)]">
          Missão interativa em 3D sobre a cidade de Nova Aurora.
        </p>
      </Cartao>
    </div>
  );
}

/* ---------------- CENA 19 ---------------- */
function Resolvida({ inc }: { inc: Incident }) {
  return (
    <Cartao cor="#26e08a">
      <div className="hud-label mb-1">Ocorrência atualizada</div>
      <div className="flex items-center gap-2">
        <CheckCircle2 size={20} className="text-[var(--color-nx-green)]" />
        <span className="font-[var(--font-display)] text-[24px] leading-none font-bold tracking-[0.14em] text-[var(--color-nx-green)] text-glow-green">
          RESOLVIDA
        </span>
      </div>
      <p className="num mt-1.5 text-[10px] tracking-[0.14em] text-[var(--color-mist)] uppercase">
        Atendimento simulado concluído
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Mini rotulo="Agente" valor={inc.agenteId ?? '—'} />
        <Mini rotulo="Horário" valor={hhmmss(inc.resolvidaEm ?? inc.criadaEm)} />
      </div>
    </Cartao>
  );
}

function Mini({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="border-l border-[var(--hud-line)] pl-2">
      <div className="hud-label">{rotulo}</div>
      <div className="num truncate text-[11px] text-white">{valor}</div>
    </div>
  );
}

/** Atalho para quem já entendeu a chamada e quer chegar logo na verificação. */
function BotaoPular({ etapa }: { etapa: FluxoEtapa }) {
  const pular = useSim((s) => s.pularParaVerificacao);
  const mostra =
    etapa === 'comunicacao' || etapa === 'transcricao' || etapa === 'processando' || etapa === 'resultado';
  if (!mostra) return null;
  return (
    <button
      onClick={pular}
      className="num flex w-full items-center justify-center gap-1.5 border border-[rgba(140,170,205,0.28)] px-3 py-2 text-[9.5px] tracking-[0.22em] text-[var(--color-fog)] uppercase transition hover:border-[rgba(46,166,255,0.5)] hover:text-white"
    >
      Pular para a verificação
      <ChevronsRight size={13} />
    </button>
  );
}
