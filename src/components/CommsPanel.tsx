import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { Play, Square, Radio, Volume2, MicOff } from 'lucide-react';
import { useSim } from '../sim/store';
import { TRANSCRIPT_BY_ID } from '../data/transcripts';
import { CHANNEL_BY_ID } from '../data/communications';
import { hhmmss } from '../data/incidents';
import { Panel, StatusTag } from './ui';

export default function CommsPanel({ compacto = false }: { compacto?: boolean }) {
  const playback = useSim((s) => s.playback);
  const comms = useSim((s) => s.comms);
  const playComm = useSim((s) => s.playComm);
  const stopComm = useSim((s) => s.stopComm);
  const volume = useSim((s) => s.volume);
  const setVolume = useSim((s) => s.setVolume);
  const sound = useSim((s) => s.sound);
  const scroller = useRef<HTMLDivElement>(null);

  const transcricao = playback ? TRANSCRIPT_BY_ID[playback.transcriptId] : null;
  const canal = playback
    ? (Object.values(CHANNEL_BY_ID).find((c) => c.nome === playback.canal) ?? null)
    : null;

  const linhas = useMemo(() => {
    if (!transcricao || !playback) return [];
    return transcricao.linhas.slice(0, Math.max(0, playback.lineIndex + 1));
  }, [transcricao, playback?.lineIndex]);

  /* rolagem automática */
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    gsap.to(el, { scrollTop: el.scrollHeight, duration: 0.6, ease: 'power2.out', overwrite: true });
  }, [playback?.lineIndex]);

  /* animação de entrada de cada linha */
  const ultimoRef = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    if (!ultimoRef.current) return;
    gsap.fromTo(
      ultimoRef.current,
      { opacity: 0, x: -10, filter: 'blur(4px)' },
      { opacity: 1, x: 0, filter: 'blur(0px)', duration: 0.45, ease: 'power2.out' },
    );
  }, [playback?.lineIndex]);

  const emAndamento = !!playback?.playing;

  return (
    <Panel
      titulo="Comunicações"
      accent="#a86bff"
      right={
        <div className="flex items-center gap-1.5">
          <StatusTag cor={emAndamento ? '#ff2d3f' : '#6b7a8c'} texto={emAndamento ? 'AO VIVO — SIMULAÇÃO' : 'EM ESPERA'} pulse={emAndamento} />
        </div>
      }
      bodyClass="p-0"
    >
      {/* barra de controle */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--hud-line)] px-3 py-2">
        <button
          onClick={() => {
            if (emAndamento) stopComm();
            else playComm(playback?.commId ?? comms[0]?.id);
          }}
          className="num flex items-center gap-1.5 border px-2.5 py-1.5 text-[10px] tracking-[0.16em] uppercase transition"
          style={{
            borderColor: emAndamento ? 'rgba(255,45,63,0.5)' : 'rgba(38,224,138,0.5)',
            color: emAndamento ? '#ff2d3f' : '#26e08a',
            background: emAndamento ? 'rgba(255,45,63,0.08)' : 'rgba(38,224,138,0.08)',
          }}
        >
          {emAndamento ? <Square size={12} /> : <Play size={12} />}
          {emAndamento ? 'Parar' : 'Reproduzir'}
        </button>

        <div className="flex items-center gap-1.5">
          <Volume2 size={13} className="text-[var(--color-fog)]" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            className="h-[3px] w-[74px] cursor-pointer appearance-none bg-[rgba(255,255,255,0.12)] accent-[#a86bff]"
            aria-label="Volume da simulação"
          />
        </div>

        <span className="num ml-auto text-[9px] tracking-[0.16em] text-[var(--color-fog)] uppercase">
          {canal?.nome ?? 'CANAL SIMULADO —'}
        </span>
      </div>

      {/* metadados do canal */}
      <div className="grid grid-cols-3 gap-px border-b border-[var(--hud-line)] bg-[var(--hud-line)]">
        <Meta rotulo="Frequência" valor={canal?.frequencia ?? '—'} />
        <Meta rotulo="Setor" valor={canal?.setor ?? '—'} />
        <Meta rotulo="Qualidade" valor={canal ? `${canal.qualidade}%` : '—'} />
      </div>

      {/* forma de onda decorativa */}
      <div className="flex h-9 items-end gap-[2px] border-b border-[var(--hud-line)] px-3 py-1.5">
        {Array.from({ length: 46 }).map((_, i) => (
          <Barra key={i} indice={i} ativo={emAndamento} />
        ))}
      </div>

      {/* transcrição */}
      <div className="px-3 pt-2.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="hud-label">
            Transcrição — {playback?.canal ?? 'aguardando'}
          </span>
          {playback && (
            <span className="num text-[9px] text-[var(--color-fog)]">
              {hhmmss(playback.startSim + playback.elapsed)}
            </span>
          )}
        </div>

        <div
          ref={scroller}
          className={`overflow-y-auto pr-1 ${compacto ? 'max-h-[210px]' : 'max-h-[240px] min-h-[150px]'}`}
        >
          {!playback && (
            <p className="num py-6 text-center text-[11px] tracking-[0.14em] text-[var(--color-fog)] uppercase">
              Nenhuma comunicação simulada em reprodução
            </p>
          )}

          <ul className="space-y-2.5">
            {linhas.map((l, i) => {
              const atual = i === (playback?.lineIndex ?? -1);
              const palavras = l.texto.split(' ');
              const visiveis = atual ? Math.max(1, Math.ceil((playback?.wordProgress ?? 1) * palavras.length)) : palavras.length;
              return (
                <li key={`${l.t}-${i}`} ref={atual ? ultimoRef : undefined} className="border-l pl-2.5" style={{ borderColor: atual ? '#a86bff' : 'var(--hud-line)' }}>
                  <div className="mb-0.5 flex items-center gap-2">
                    <span className="num text-[9px] tracking-[0.12em] text-[var(--color-fog)]">
                      {hhmmss((playback?.startSim ?? 0) + l.t)}
                    </span>
                    <span className="num text-[9px] tracking-[0.16em] text-[var(--color-nx-violet)] uppercase">{l.falante}</span>
                  </div>
                  <p className={`text-[13px] leading-relaxed ${atual ? 'text-white' : 'text-[var(--color-mist)]'}`}>
                    <span>&ldquo;</span>
                    {palavras.slice(0, visiveis).map((p, k) => {
                      const destacada = (l.destaque ?? []).some((d) => d.toLowerCase().includes(p.toLowerCase().replace(/[.,?!"]/g, '')) && p.length > 3);
                      const ultima = atual && k === visiveis - 1;
                      return (
                        <span
                          key={k}
                          style={
                            destacada
                              ? { color: '#ffab2e', textShadow: '0 0 10px rgba(255,171,46,0.5)' }
                              : ultima
                                ? { color: '#fff', background: 'rgba(168,107,255,0.22)' }
                                : undefined
                          }
                        >
                          {p}{' '}
                        </span>
                      );
                    })}
                    {visiveis >= palavras.length && <span>&rdquo;</span>}
                    {atual && emAndamento && visiveis < palavras.length && <span className="caret" />}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* aviso e fila de comunicações */}
      <div className="mt-2 border-t border-[var(--hud-line)] px-3 py-2">
        <div className="mb-1.5 flex items-center gap-1.5">
          <MicOff size={11} className="text-[var(--color-nx-red)]" />
          <span className="num text-[8.5px] leading-tight tracking-[0.1em] text-[var(--color-fog)] uppercase">
            Áudio sintetizado localmente · o microfone nunca é utilizado
          </span>
        </div>
        <div className="hud-label mb-1.5">Fila de comunicações simuladas</div>
        <ul className="max-h-[104px] space-y-1 overflow-y-auto pr-1">
          {comms.slice(0, 8).map((c) => {
            const ativa = playback?.commId === c.id;
            return (
              <li key={c.id}>
                <button
                  onClick={() => playComm(c.id)}
                  className="num flex w-full items-center gap-2 border-l px-2 py-1 text-left text-[10px] transition hover:bg-white/5"
                  style={{ borderColor: ativa ? '#a86bff' : 'var(--hud-line)' }}
                >
                  <Radio size={10} className="shrink-0" style={{ color: ativa ? '#a86bff' : 'var(--color-fog)' }} />
                  <span className="shrink-0 text-[var(--color-fog)]">{hhmmss(c.inicioEm).slice(0, 5)}</span>
                  <span className="shrink-0" style={{ color: ativa ? '#fff' : 'var(--color-mist)' }}>{c.id}</span>
                  <span className="truncate text-[var(--color-fog)]">{c.rotulo}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {!sound && (
        <div className="border-t border-[var(--hud-line)] px-3 py-1.5">
          <span className="num text-[9px] tracking-[0.12em] text-[var(--color-nx-amber)] uppercase">
            Som desligado — ative em “SOM” no topo para ouvir a simulação
          </span>
        </div>
      )}
    </Panel>
  );
}

function Meta({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="bg-[rgba(9,12,17,0.9)] px-2.5 py-1.5">
      <div className="hud-label">{rotulo}</div>
      <div className="num mt-0.5 truncate text-[10.5px] text-[var(--color-mist)]">{valor}</div>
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
      height: () => 3 + Math.random() * 22,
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
      style={{
        height: 2,
        background: ativo ? 'linear-gradient(180deg,#a86bff,#2ea6ff)' : 'rgba(255,255,255,0.12)',
      }}
    />
  );
}
