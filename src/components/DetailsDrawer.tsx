import { Radio, Cpu, Siren, MapPin, Users, Send, Flag, RefreshCw, UserRound } from 'lucide-react';
import { useSim } from '../sim/store';
import { AVISO_FICTICIO, PERSON_BY_ID, STATUS_COLOR, STATUS_LABEL, hhmmss } from '../data/incidents';
import { CHANNEL_BY_ID } from '../data/communications';
import type { TimelineEvent } from '../types';
import Drawer from './Drawer';

const ICONES: Record<TimelineEvent['tipo'], React.ReactNode> = {
  comunicacao: <Radio size={11} />,
  analise: <Cpu size={11} />,
  ocorrencia: <Siren size={11} />,
  local: <MapPin size={11} />,
  recurso: <Users size={11} />,
  despacho: <Send size={11} />,
  chegada: <Flag size={11} />,
  status: <RefreshCw size={11} />,
};

const CORES: Record<TimelineEvent['tipo'], string> = {
  comunicacao: '#a86bff',
  analise: '#ffab2e',
  ocorrencia: '#ff2d3f',
  local: '#2ea6ff',
  recurso: '#2ea6ff',
  despacho: '#2ea6ff',
  chegada: '#26e08a',
  status: '#9aa9ba',
};

/** Histórico enxuto da ocorrência — só aparece quando pedido. */
export default function DetailsDrawer() {
  const drawer = useSim((s) => s.drawer);
  const setDrawer = useSim((s) => s.setDrawer);
  const inc = useSim((s) => s.incidents.find((i) => i.id === s.selectedId));

  if (drawer !== 'detalhes' || !inc) return null;
  const cor = STATUS_COLOR[inc.status];
  const pessoa = PERSON_BY_ID[inc.pessoaId];
  const canal = CHANNEL_BY_ID[inc.canalId];
  const eventos = [...inc.timeline].sort((a, b) => a.t - b.t);

  return (
    <Drawer aberto titulo={`Detalhes — ${inc.id}`} onFechar={() => setDrawer(null)} lado="direita" largura={392} z={60}>
      <div className="space-y-4 px-1">
        <div>
          <div className="text-[19px] leading-tight font-semibold text-white">{inc.bairro}</div>
          <div className="num mt-1 text-[11px] tracking-[0.18em] uppercase" style={{ color: cor }}>
            Status: {STATUS_LABEL[inc.status]}
          </div>
          <div className="num mt-1 text-[11px] text-[var(--color-fog)]">{inc.endereco}</div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Campo rotulo="Classificação" valor={inc.classificacao} />
          <Campo rotulo="Origem" valor={canal?.nome ?? '—'} />
          <Campo rotulo="Confiança da simulação" valor={`${inc.confianca}%`} />
          <Campo rotulo="Nível de atenção" valor={inc.nivelAtencao} />
        </div>

        {/* pessoa fictícia */}
        <div className="border border-[var(--hud-line)] bg-[rgba(255,255,255,0.015)] p-2.5">
          <div className="hud-label mb-2">Pessoa associada à simulação</div>
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 shrink-0 place-items-center border border-[rgba(140,170,205,0.25)]">
              <UserRound size={16} className="text-[var(--color-mist)]" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-[14px] font-semibold text-white">{pessoa?.nome ?? '—'}</div>
              <div className="num text-[9px] tracking-[0.16em] text-[var(--color-nx-red)] uppercase">
                Personagem fictício
              </div>
            </div>
          </div>
        </div>

        {/* timeline */}
        <div>
          <div className="hud-label mb-2.5">Linha do tempo</div>
          <div className="relative pl-1">
            <span className="absolute top-1 bottom-1 left-[6px] w-px bg-gradient-to-b from-[rgba(38,224,138,0.45)] via-[var(--hud-line)] to-transparent" />
            <ul className="space-y-2.5">
              {eventos.map((e, i) => (
                <li key={`${e.t}-${i}`} className="relative flex gap-2.5 pl-4">
                  <span
                    className="absolute top-[5px] left-0 grid h-3 w-3 place-items-center rounded-full border"
                    style={{ borderColor: CORES[e.tipo], background: '#080b10' }}
                  >
                    <span className="h-[4px] w-[4px] rounded-full" style={{ background: CORES[e.tipo] }} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="num text-[10px] font-bold tracking-[0.1em]" style={{ color: CORES[e.tipo] }}>
                        {hhmmss(e.t)}
                      </span>
                      <span style={{ color: CORES[e.tipo] }}>{ICONES[e.tipo]}</span>
                    </div>
                    <div className="text-[12px] leading-snug text-[var(--color-mist)]">{e.titulo}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="num border border-[rgba(255,45,63,0.25)] bg-[rgba(255,45,63,0.05)] px-2.5 py-2 text-[10px] leading-relaxed text-[var(--color-mist)]">
          {AVISO_FICTICIO}
        </p>
      </div>
    </Drawer>
  );
}

function Campo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="border-l border-[var(--hud-line)] pl-2.5">
      <div className="hud-label mb-0.5">{rotulo}</div>
      <div className="text-[12px] leading-snug text-[var(--color-bone)]">{valor}</div>
    </div>
  );
}
