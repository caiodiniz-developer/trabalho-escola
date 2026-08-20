import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { Plus, Minus, Crosshair, Layers, Box, Maximize2, Minimize2, Radio, Siren, Users, MapPin, Grid3x3, Compass } from 'lucide-react';
import { NexusCity } from '../three/CityScene';
import type { BeamSpec, DotSpec } from '../three/CityScene';
import { CITY, useSim } from '../sim/store';
import { PRIORIDADE_COLOR, STATUS_COLOR, STATUS_CURTO, hhmmss } from '../data/incidents';
import { AGENT_STATUS_COLOR, AGENT_STATUS_LABEL } from '../data/agents';
import { CIDADE, POIS } from '../data/locations';
import { Radar as RadarIcon, Activity, Network, Rss, Volume2, VolumeX } from 'lucide-react';
import type { FilterKey, MapMarker } from '../types';

const FILTROS: { key: FilterKey; label: string }[] = [
  { key: 'todas', label: 'Todas' },
  { key: 'ativas', label: 'Ativas' },
  { key: 'agentes', label: 'Agentes' },
  { key: 'resolvidas', label: 'Resolvidas' },
];

export default function MapStage({ sceneRef }: { sceneRef: React.MutableRefObject<NexusCity | null> }) {
  const host = useRef<HTMLDivElement>(null);
  const markerRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [pronto, setPronto] = useState(false);
  const [camadasAbertas, setCamadasAbertas] = useState(false);

  const filter = useSim((s) => s.filter);
  const setFilter = useSim((s) => s.setFilter);
  const layers = useSim((s) => s.layers);
  const toggleLayer = useSim((s) => s.toggleLayer);
  const select = useSim((s) => s.select);
  const selectedId = useSim((s) => s.selectedId);
  const mapaExpandido = useSim((s) => s.mapaExpandido);
  const setMapaExpandido = useSim((s) => s.setMapaExpandido);
  const dispatchPhase = useSim((s) => s.dispatch.phase);
  const somLigado = useSim((s) => s.sound);
  const candidatos = useSim((s) => s.dispatch.candidatos.join(','));

  /* -------------------- cena Three.js -------------------- */
  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const cena = new NexusCity();
    cena.mount(el, CITY);
    sceneRef.current = cena;
    cena.introFly(4.4);
    setPronto(true);
    return () => {
      cena.dispose();
      sceneRef.current = null;
    };
  }, [sceneRef]);

  /* -------------------- lista de marcadores -------------------- */
  const assinatura = useSim((s) => {
    const inc = s.incidents.map((i) => `${i.id}:${i.status}:${i.arquivada ? 1 : 0}`).join(',');
    const ag = s.agents.map((a) => `${a.id}:${a.status}`).join(',');
    const cm = s.layers.comunicacoes ? s.comms.map((c) => c.id).join(',') : '';
    return `${inc}|${ag}|${cm}|${s.filter}|${s.layers.ocorrencias}${s.layers.agentes}${s.layers.pois}`;
  });

  const marcadores: MapMarker[] = useMemo(() => {
    const s = useSim.getState();
    const f = s.filter;
    const out: MapMarker[] = [];

    if (s.layers.ocorrencias && f !== 'agentes') {
      for (const i of s.incidents) {
        if (f === 'ativas' && i.status === 'resolvida') continue;
        if (f === 'resolvidas' && i.status !== 'resolvida') continue;
        // ocorrências arquivadas somem devagar do mapa
        if (i.arquivada && f !== 'resolvidas') continue;
        out.push({
          id: `inc-${i.id}`,
          kind: 'incident',
          pos: i.pos,
          color: STATUS_COLOR[i.status],
          label: i.id,
          sub: i.bairro,
          meta: hhmmss(i.criadaEm).slice(0, 5),
          priority: i.prioridade,
          status: STATUS_CURTO[i.status],
        });
      }
    }
    if (s.layers.agentes && (f === 'todas' || f === 'agentes')) {
      for (const a of s.agents) {
        out.push({
          id: `ag-${a.id}`,
          kind: 'agent',
          pos: a.pos,
          color: AGENT_STATUS_COLOR[a.status],
          label: `AGENTE ${a.id}`,
          sub: a.equipe,
          status: AGENT_STATUS_LABEL[a.status],
        });
      }
    }
    if (s.layers.comunicacoes && f === 'todas') {
      for (const c of s.comms.slice(0, 8)) {
        out.push({ id: `cm-${c.id}`, kind: 'comm', pos: c.pos, color: '#a86bff', label: c.id, sub: c.rotulo });
      }
    }
    if (s.layers.pois && f === 'todas') {
      for (const p of POIS) {
        out.push({ id: `poi-${p.id}`, kind: 'poi', pos: p.pos, color: '#5d6b7d', label: p.nome, sub: p.bairro });
      }
    }
    return out;
  }, [assinatura]);

  /* -------------------- projeção dos marcadores -------------------- */
  useEffect(() => {
    const cena = sceneRef.current;
    if (!cena || !pronto) return;
    return cena.onFrame((project) => {
      const s = useSim.getState();
      for (const [id, el] of markerRefs.current) {
        let pos: { x: number; z: number } | null = null;
        if (id.startsWith('inc-')) pos = s.incidents.find((i) => i.id === id.slice(4))?.pos ?? null;
        else if (id.startsWith('ag-')) pos = s.agents.find((a) => a.id === id.slice(3))?.pos ?? null;
        else if (id.startsWith('cm-')) pos = s.comms.find((c) => c.id === id.slice(3))?.pos ?? null;
        else if (id.startsWith('poi-')) pos = POIS.find((p) => p.id === id.slice(4))?.pos ?? null;
        if (!pos) {
          el.style.opacity = '0';
          continue;
        }
        const p = project(pos, id.startsWith('inc-') ? 22 : id.startsWith('ag-') ? 14 : 6);
        if (!p.visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
        el.style.zIndex = String(Math.round((1 - p.depth) * 1000));
      }
    });
  }, [pronto, sceneRef, marcadores.length]);

  /* -------------------- feixes das ocorrências -------------------- */
  const beamSig = useSim(
    (s) => s.incidents.map((i) => `${i.id}:${i.status}:${i.arquivada ? 1 : 0}`).join(',') + s.filter + s.layers.ocorrencias + s.selectedId,
  );
  useEffect(() => {
    const cena = sceneRef.current;
    if (!cena) return;
    const s = useSim.getState();
    const especs: BeamSpec[] =
      s.layers.ocorrencias && s.filter !== 'agentes'
        ? s.incidents
            .filter((i) => !i.arquivada)
            .filter((i) => (s.filter === 'ativas' ? i.status !== 'resolvida' : s.filter === 'resolvidas' ? i.status === 'resolvida' : true))
            .map((i) => ({
              id: i.id,
              pos: i.pos,
              color: STATUS_COLOR[i.status],
              intensidade:
                i.id === s.selectedId ? 1.25 : i.prioridade === 'ALTA' ? 0.85 : i.prioridade === 'MÉDIA' ? 0.55 : 0.34,
            }))
        : [];
    cena.syncBeams(especs);
  }, [beamSig, sceneRef]);

  /* -------------------- agentes 3D + rotas + acompanhamento -------------------- */
  useEffect(() => {
    const cena = sceneRef.current;
    if (!cena || !pronto) return;
    let rotaAtual = '';
    return cena.onFrame(() => {
      const s = useSim.getState();
      const mostrar = s.layers.agentes && (s.filter === 'todas' || s.filter === 'agentes');
      const dots: DotSpec[] = mostrar
        ? s.agents.map((a) => ({ id: a.id, pos: a.pos, color: AGENT_STATUS_COLOR[a.status] }))
        : [];
      cena.syncDots(dots);

      const emRota = s.agents.filter((a) => a.status === 'deslocamento' && a.rota);
      const chave = emRota.map((a) => a.id).join(',');
      if (chave !== rotaAtual) {
        for (const id of rotaAtual.split(',').filter(Boolean)) if (!chave.split(',').includes(id)) cena.setRoute(id, null);
        for (const a of emRota) cena.setRoute(a.id, a.rota!, '#2ea6ff');
        rotaAtual = chave;
      }
      for (const a of emRota) cena.setRouteProgress(a.id, a.progressoRota ?? 0);
    });
  }, [pronto, sceneRef]);

  /* -------------------- conexão agente ↔ ocorrência -------------------- */
  const chegadaSig = useSim((s) => s.agents.filter((a) => a.status === 'no_local').map((a) => `${a.id}>${a.incidenteId}`).join(','));
  useEffect(() => {
    const cena = sceneRef.current;
    if (!cena) return;
    const s = useSim.getState();
    for (const a of s.agents) {
      if (a.status === 'no_local' && a.incidenteId) {
        const inc = s.incidents.find((i) => i.id === a.incidenteId);
        if (inc) cena.connect(a.id, a.pos, inc.pos, '#26e08a');
      } else cena.clearConnection(a.id);
    }
  }, [chegadaSig, sceneRef]);

  /* -------------------- pedidos vindos do motor -------------------- */
  useEffect(() => {
    return useSim.subscribe((state, prev) => {
      const cena = sceneRef.current;
      if (!cena) return;

      if (state.cameraRequest && state.cameraRequest.token !== prev.cameraRequest?.token) {
        const { pos, zoom, seguir } = state.cameraRequest;
        cena.flyTo(pos, zoom, 2.4);
        cena.setFollow(
          seguir ? () => useSim.getState().agents.find((a) => a.id === seguir)?.pos ?? null : null,
        );
      }
      if (state.pulseRequest && state.pulseRequest.token !== prev.pulseRequest?.token) {
        cena.pulse(state.pulseRequest.pos, state.pulseRequest.cor, state.pulseRequest.escala);
      }
      if (state.flashToken !== prev.flashToken) cena.flash();
      if (state.layers.predios !== prev.layers.predios) cena.setBuildingsVisible(state.layers.predios);
      if (state.layers.malha !== prev.layers.malha) cena.setGridVisible(state.layers.malha);

      if (state.selectedId !== prev.selectedId) {
        const inc = state.incidents.find((i) => i.id === state.selectedId);
        cena.setFocusHalo(inc ? inc.pos : null, 1);
        cena.setBloom(inc ? 1.05 : 0.72);
        if (inc) {
          cena.converge(inc.pos, STATUS_COLOR[inc.status]);
          cena.scanner(inc.pos, STATUS_COLOR[inc.status]);
        }
      }
      if (state.chuva !== prev.chuva) cena.setChuva(state.chuva);
      if (state.turno !== prev.turno) cena.setTurno(state.turno);
      if (state.mapaExpandido !== prev.mapaExpandido) {
        // pequeno zoom ao entrar no modo mapa, sem descer ao nível da rua
        const alvo = state.mapaExpandido
          ? Math.min(0.9, Math.max(0.36, cena.rig.zoom - 0.05))
          : Math.min(0.95, cena.rig.zoom + 0.05);
        cena.setZoom(alvo, 1.2);
      }
    });
  }, [sceneRef]);

  const zoom = (d: number) => sceneRef.current?.zoomBy(d);
  const centralizar = () => {
    const s = useSim.getState();
    const inc = s.incidents.find((i) => i.id === s.selectedId);
    if (inc) sceneRef.current?.flyTo(inc.pos, 0.26, 2);
    else sceneRef.current?.resetView();
  };

  const destaqueAgentes = dispatchPhase === 'analisando' || dispatchPhase === 'selecionado';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#05070a]">
      <div ref={host} className="absolute inset-0" />

      {/* marcadores */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {marcadores.map((m) => (
          <Marcador
            key={m.id}
            m={m}
            selecionado={m.kind === 'incident' && selectedId === m.id.slice(4)}
            realcado={m.kind === 'agent' && destaqueAgentes && candidatos.includes(m.id.slice(3))}
            onSelect={() => m.kind === 'incident' && select(m.id.slice(4))}
            registrar={(el) => {
              if (el) markerRefs.current.set(m.id, el);
              else markerRefs.current.delete(m.id);
            }}
          />
        ))}
      </div>

      {/* etiqueta discreta da cidade */}
      <div className="pointer-events-none absolute top-3 left-3 z-20 flex items-center gap-1.5">
        <Compass size={12} className="text-[rgba(46,166,255,0.7)]" />
        <span className="num text-[10px] tracking-[0.28em] text-[rgba(190,210,232,0.55)] uppercase">
          {CIDADE}
        </span>
        
      </div>

      {/* módulos — no celular substituem a barra lateral */}
      <div className="absolute top-2.5 left-3 z-20 flex gap-1 sm:hidden" style={{ top: 30 }}>
        {(
          [
            ['radar', RadarIcon],
            ['comunicacoes', Radio],
            ['sistema', Activity],
            ['rede', Network],
            ['feed', Rss],
          ] as const
        ).map(([chave, Ico]) => (
          <button
            key={chave}
            onClick={() => useSim.getState().setDrawer(useSim.getState().drawer === chave ? null : chave)}
            className="grid h-8 w-8 place-items-center border border-[var(--hud-line)] bg-[rgba(8,11,16,0.72)] text-[var(--color-mist)] backdrop-blur-md"
          >
            <Ico size={13} />
          </button>
        ))}
        <button
          onClick={() => useSim.getState().toggleSound()}
          className="grid h-8 w-8 place-items-center border border-[var(--hud-line)] bg-[rgba(8,11,16,0.72)] text-[var(--color-mist)] backdrop-blur-md"
        >
          {somLigado ? <Volume2 size={13} /> : <VolumeX size={13} />}
        </button>
      </div>

      {/* filtros discretos */}
      <div className="absolute top-[72px] left-1/2 z-20 flex -translate-x-1/2 gap-1 sm:top-2.5">
        {FILTROS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className="num border px-2.5 py-1 text-[9px] tracking-[0.16em] uppercase backdrop-blur-md transition-all duration-200"
            style={{
              borderColor: filter === f.key ? 'rgba(46,166,255,0.55)' : 'rgba(140,170,205,0.14)',
              color: filter === f.key ? '#2ea6ff' : 'rgba(154,169,186,0.75)',
              background: filter === f.key ? 'rgba(46,166,255,0.1)' : 'rgba(8,11,16,0.55)',
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* controles discretos */}
      <div className="absolute top-2.5 right-2.5 z-20 flex flex-col items-end gap-1.5">
        <div className="flex flex-col border border-[var(--hud-line)] bg-[rgba(8,11,16,0.72)] backdrop-blur-md">
          <Ctrl onClick={() => zoom(-0.08)} title="Aproximar">
            <Plus size={14} />
          </Ctrl>
          <span className="h-px w-full bg-[var(--hud-line)]" />
          <Ctrl onClick={() => zoom(0.08)} title="Afastar">
            <Minus size={14} />
          </Ctrl>
        </div>

        <Ctrl onClick={centralizar} title="Centralizar" caixa>
          <Crosshair size={14} />
        </Ctrl>

        <Ctrl onClick={() => setCamadasAbertas((v) => !v)} title="Camadas" caixa ativo={camadasAbertas}>
          <Layers size={14} />
        </Ctrl>

        <Ctrl onClick={() => toggleLayer('predios')} title="Prédios 3D" caixa ativo={layers.predios}>
          <Box size={14} />
        </Ctrl>

        <Ctrl onClick={() => setMapaExpandido(!mapaExpandido)} title={mapaExpandido ? 'Fechar mapa (ESC)' : 'Expandir mapa'} caixa>
          {mapaExpandido ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </Ctrl>

        {camadasAbertas && (
          <div className="w-[176px] border border-[var(--hud-line)] bg-[rgba(8,11,16,0.92)] p-1.5 backdrop-blur-md">
            <Camada icone={<Siren size={11} />} label="Ocorrências" ativo={layers.ocorrencias} onClick={() => toggleLayer('ocorrencias')} cor="#ff2d3f" />
            <Camada icone={<Users size={11} />} label="Agentes" ativo={layers.agentes} onClick={() => toggleLayer('agentes')} cor="#2ea6ff" />
            <Camada icone={<Radio size={11} />} label="Comunicações" ativo={layers.comunicacoes} onClick={() => toggleLayer('comunicacoes')} cor="#a86bff" />
            <Camada icone={<MapPin size={11} />} label="Pontos de interesse" ativo={layers.pois} onClick={() => toggleLayer('pois')} cor="#9aa9ba" />
            <Camada icone={<Grid3x3 size={11} />} label="Malha viária" ativo={layers.malha} onClick={() => toggleLayer('malha')} cor="#ffab2e" />
          </div>
        )}
      </div>

      {/* legenda mínima */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-20 hidden items-center gap-3 md:flex">
        <Legenda cor="#ff2d3f" texto="Ocorrência" />
        <Legenda cor="#ffab2e" texto="Acionada" />
        <Legenda cor="#2ea6ff" texto="Agente" />
        <Legenda cor="#26e08a" texto="Resolvida" />
      </div>

      <div className="pointer-events-none absolute right-3 bottom-3 z-20 hidden xl:block">
        <span className="num text-[8.5px] tracking-[0.14em] text-[rgba(120,140,165,0.5)] uppercase">
          arraste · shift+arraste orbita · roda dá zoom
        </span>
      </div>

      <div className="pointer-events-none absolute inset-0 vignette" />
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Ctrl({
  children,
  onClick,
  title,
  caixa = false,
  ativo = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  caixa?: boolean;
  ativo?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`grid h-8 w-8 place-items-center transition ${caixa ? 'border backdrop-blur-md' : ''}`}
      style={{
        borderColor: ativo ? 'rgba(46,166,255,0.55)' : 'var(--hud-line)',
        background: caixa ? (ativo ? 'rgba(46,166,255,0.12)' : 'rgba(8,11,16,0.72)') : 'transparent',
        color: ativo ? '#2ea6ff' : 'var(--color-mist)',
      }}
    >
      {children}
    </button>
  );
}

function Camada({
  icone,
  label,
  ativo,
  onClick,
  cor,
}: {
  icone: React.ReactNode;
  label: string;
  ativo: boolean;
  onClick: () => void;
  cor: string;
}) {
  return (
    <button
      onClick={onClick}
      className="num flex w-full items-center gap-2 px-1.5 py-[5px] text-left text-[9.5px] tracking-[0.1em] uppercase transition hover:bg-white/5"
      style={{ color: ativo ? cor : 'var(--color-fog)' }}
    >
      <span
        className="grid h-3 w-3 place-items-center border"
        style={{ borderColor: ativo ? cor : 'rgba(140,170,205,0.3)', background: ativo ? `${cor}22` : 'transparent' }}
      >
        {ativo && <span className="h-1 w-1" style={{ background: cor }} />}
      </span>
      {icone}
      {label}
    </button>
  );
}

function Legenda({ cor, texto }: { cor: string; texto: string }) {
  return (
    <span className="num flex items-center gap-1.5 text-[8.5px] tracking-[0.14em] text-[rgba(154,169,186,0.7)] uppercase">
      <span className="h-[6px] w-[6px] rounded-full" style={{ background: cor, boxShadow: `0 0 7px ${cor}` }} />
      {texto}
    </span>
  );
}

/* ---------------------- marcador elegante ---------------------- */
function Marcador({
  m,
  selecionado,
  realcado,
  onSelect,
  registrar,
}: {
  m: MapMarker;
  selecionado: boolean;
  realcado: boolean;
  onSelect: () => void;
  registrar: (el: HTMLDivElement | null) => void;
}) {
  const clicavel = m.kind === 'incident';
  const nucleo = m.kind === 'incident' ? 9 : m.kind === 'agent' ? 8 : 5;

  return (
    <div ref={registrar} className="group absolute top-0 left-0 will-change-transform" style={{ opacity: 0, transition: 'opacity .3s' }}>
      <div
        className={`relative -translate-x-1/2 -translate-y-1/2 ${clicavel ? 'cursor-pointer' : ''}`}
        onClick={onSelect}
        onMouseEnter={() => useSim.getState().setHover(m.id)}
        onMouseLeave={() => useSim.getState().setHover(null)}
      >
        {/* anel pulsante */}
        {m.kind !== 'poi' && (
          <span
            className="pulse-ring absolute top-1/2 left-1/2 rounded-full border"
            style={{
              width: nucleo * 3,
              height: nucleo * 3,
              marginLeft: -nucleo * 1.5,
              marginTop: -nucleo * 1.5,
              borderColor: m.color,
              animationDuration: m.kind === 'incident' ? '2.4s' : '3.6s',
            }}
          />
        )}

        {/* realce durante a busca por recursos */}
        {realcado && (
          <span
            className="absolute top-1/2 left-1/2 rounded-full border-2"
            style={{
              width: nucleo * 4.4,
              height: nucleo * 4.4,
              marginLeft: -nucleo * 2.2,
              marginTop: -nucleo * 2.2,
              borderColor: '#2ea6ff',
              boxShadow: '0 0 24px #2ea6ff',
              animation: 'softBlink 1s ease-in-out infinite',
            }}
          />
        )}

        {/* anel de seleção */}
        {selecionado && (
          <>
            <span
              className="absolute top-1/2 left-1/2 rounded-full border"
              style={{
                width: nucleo * 4.6,
                height: nucleo * 4.6,
                marginLeft: -nucleo * 2.3,
                marginTop: -nucleo * 2.3,
                borderColor: m.color,
                boxShadow: `0 0 26px ${m.color}`,
              }}
            />
            <span
              className="absolute top-1/2 left-1/2 h-px"
              style={{
                width: nucleo * 7,
                marginLeft: -nucleo * 3.5,
                background: `linear-gradient(90deg, transparent, ${m.color}88, transparent)`,
              }}
            />
          </>
        )}

        {/* núcleo */}
        {m.kind === 'agent' ? (
          <span
            className="block rotate-45"
            style={{
              width: nucleo,
              height: nucleo,
              background: m.color,
              boxShadow: `0 0 12px ${m.color}`,
              border: '1px solid rgba(255,255,255,0.75)',
            }}
          />
        ) : m.kind === 'poi' ? (
          <span className="block h-[5px] w-[5px] rotate-45 bg-[rgba(120,140,165,0.55)]" />
        ) : (
          <span
            className="block rounded-full"
            style={{
              width: nucleo,
              height: nucleo,
              background: m.color,
              boxShadow: `0 0 14px ${m.color}, 0 0 0 2px rgba(5,7,10,0.85)`,
            }}
          />
        )}

        {/* tooltip */}
        {m.kind !== 'poi' && (
          <div className="pointer-events-none absolute bottom-[calc(100%+14px)] left-1/2 w-[186px] -translate-x-1/2 scale-95 opacity-0 transition-all duration-200 group-hover:scale-100 group-hover:opacity-100">
            <div
              className="border bg-[rgba(6,9,13,0.95)] px-2.5 py-2 backdrop-blur-md"
              style={{ borderColor: `${m.color}66`, boxShadow: `0 0 30px -12px ${m.color}` }}
            >
              <div className="num text-[12px] font-bold tracking-[0.14em]" style={{ color: m.color }}>
                {m.label}
              </div>
              {m.sub && <div className="mt-0.5 text-[12px] text-[var(--color-bone)]">{m.sub}</div>}
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span
                  className="num text-[8.5px] tracking-[0.16em] uppercase"
                  style={{ color: m.priority ? PRIORIDADE_COLOR[m.priority] : 'var(--color-fog)' }}
                >
                  {m.priority ? `${m.priority} PRIORIDADE` : m.status}
                </span>
                {m.meta && <span className="num text-[9.5px] text-[var(--color-fog)]">{m.meta}</span>}
              </div>
            </div>
            <span
              className="mx-auto block h-2 w-px"
              style={{ background: `linear-gradient(180deg, ${m.color}88, transparent)` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
