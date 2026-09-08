import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import BootSequence from './components/BootSequence';
import TopBar from './components/TopBar';
import SideRail from './components/SideRail';
import MapStage from './components/MapStage';
import BottomBar from './components/BottomBar';
import IncidentPanel from './components/IncidentPanel';
import DispatchModal from './components/DispatchModal';
import DetailsDrawer from './components/DetailsDrawer';
import Drawer from './components/Drawer';
import RadarPanel from './components/RadarPanel';
import StatsPanel from './components/StatsPanel';
import IntelNetwork from './components/IntelNetwork';
import LiveFeed from './components/LiveFeed';
import CommsPanel from './components/CommsPanel';
import AnalysisPanel from './components/AnalysisPanel';
import AlertOverlay from './components/AlertOverlay';
import Toast from './components/Toast';
import RelatorioSessao from './components/RelatorioSessao';
import AjudaAtalhos from './components/AjudaAtalhos';
import LinhaDoTempo from './components/LinhaDoTempo';
import PerfilPessoa from './components/PerfilPessoa';
import ConflitoPrioridade from './components/ConflitoPrioridade';
import { BarraAviso, ModalAviso } from './components/Disclaimer';
import { useSim } from './sim/store';

/**
 * O minijogo 3D só entra em cena depois que o operador aciona um recurso, e
 * carrega junto o motor da perseguição, a cidade e o carregador de .glb. Fora
 * do pacote principal, a central abre bem mais rápido.
 */
const MissionOverlay = lazy(() => import('./components/MissionOverlay'));
import { audio } from './audio/engine';
import type { NexusCity } from './three/CityScene';

export default function App() {
  const [bootando, setBootando] = useState(true);
  const [avisoAberto, setAvisoAberto] = useState(false);
  const cena = useRef<NexusCity | null>(null);
  const palco = useRef<HTMLDivElement>(null);

  const selectedId = useSim((s) => s.selectedId);
  const drawer = useSim((s) => s.drawer);
  const setDrawer = useSim((s) => s.setDrawer);
  const mapaExpandido = useSim((s) => s.mapaExpandido);
  const missaoAtiva = useSim((s) => s.missao.ativa);
  const setMapaExpandido = useSim((s) => s.setMapaExpandido);
  const select = useSim((s) => s.select);

  /* ---------- motor da simulação ---------- */
  useEffect(() => {
    if (bootando) return;
    useSim.getState().init();
    let ultimo = performance.now();
    const id = window.setInterval(() => {
      const agora = performance.now();
      const dt = Math.min(0.3, (agora - ultimo) / 1000);
      ultimo = agora;
      useSim.getState().tick(dt);
    }, 50);
    return () => window.clearInterval(id);
  }, [bootando]);

  /* ---------- áudio: navegadores só liberam som após um gesto ---------- */
  useEffect(() => {
    if (bootando) return;
    audio.prepararVozes();
    const ligar = () => {
      const s = useSim.getState();
      if (!s.sound) s.toggleSound(); // pode ser desligado a qualquer momento no rail
      remover();
    };
    const remover = () => {
      window.removeEventListener('pointerdown', ligar);
      window.removeEventListener('keydown', ligar);
    };
    window.addEventListener('pointerdown', ligar);
    window.addEventListener('keydown', ligar);
    return remover;
  }, [bootando]);

  /* ---------- ESC fecha o que estiver aberto ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useSim.getState();
      const digitando = (e.target as HTMLElement | null)?.tagName === 'INPUT';
      if (!digitando && !s.missao.ativa) {
        const k = e.key.toLowerCase();
        if (e.key === '?' || (e.shiftKey && k === '/')) return s.setAjuda(!s.ajudaAberta);
        if (k === 'r') return s.setRelatorio(!s.relatorioAberto);
        if (k === 't') return s.setTurno(s.turno === 'noite' ? 'manha' : 'noite');
        if (k === 'h') return s.toggleChuva();
        if (k === 'l') return s.setLinhaTempo(!s.linhaTempoAberta);
      }
      if (e.key !== 'Escape') return;
      if (s.relatorioAberto) return s.setRelatorio(false);
      if (s.ajudaAberta) return s.setAjuda(false);
      if (s.pessoaAberta) return s.setPessoa(null);
      if (s.linhaTempoAberta) return s.setLinhaTempo(false);
      if (s.missao.ativa) return; // a missão trata o ESC por conta própria
      if (s.mapaExpandido) setMapaExpandido(false);
      else if (s.drawer) setDrawer(null);
      else if (s.selectedId) select(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setMapaExpandido, setDrawer, select]);

  /* ---------- entrada do dashboard ---------- */
  useLayoutEffect(() => {
    if (bootando || !palco.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.palco',
        { opacity: 0, scale: 1.025, filter: 'blur(16px)' },
        { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 1.2, ease: 'expo.out' },
      );
      gsap.from('.barra-inferior', { y: 40, opacity: 0, duration: 0.9, ease: 'expo.out', delay: 0.5 });
    }, palco);
    return () => ctx.revert();
  }, [bootando]);

  /* ---------- modo mapa: a interface sai de cena ---------- */
  useEffect(() => {
    if (bootando) return;
    const rail = document.querySelector('.rail-wrap') as HTMLElement | null;
    const bottom = document.querySelector('.barra-inferior') as HTMLElement | null;
    const top = document.querySelector('.barra-superior') as HTMLElement | null;
    const rodape = document.querySelector('.rodape-aviso') as HTMLElement | null;
    const tl = gsap.timeline({ defaults: { ease: 'expo.inOut', duration: 0.85 } });

    if (mapaExpandido) {
      if (rail) tl.to(rail, { width: 0, opacity: 0 }, 0);
      if (bottom) tl.to(bottom, { height: 0, opacity: 0, paddingTop: 0, paddingBottom: 0 }, 0);
      if (top) tl.to(top, { height: 0, opacity: 0, paddingTop: 0, paddingBottom: 0 }, 0);
      if (rodape) tl.to(rodape, { height: 0, opacity: 0 }, 0);
    } else {
      if (rail) tl.to(rail, { width: window.innerWidth < 640 ? 0 : 56, opacity: 1, clearProps: 'width,opacity' }, 0);
      if (bottom) tl.to(bottom, { height: 62, opacity: 1, clearProps: 'height,opacity,paddingTop,paddingBottom' }, 0);
      if (top) tl.to(top, { height: 52, opacity: 1, clearProps: 'height,opacity,paddingTop,paddingBottom' }, 0);
      if (rodape) tl.to(rodape, { height: 24, opacity: 1, clearProps: 'height,opacity' }, 0);
    }
    return () => {
      tl.kill();
    };
  }, [mapaExpandido, bootando]);

  const aoTerminarBoot = useCallback(() => {
    setBootando(false);
    // os .glb da missão descem no tempo ocioso, para o jogo não começar
    // esperando download — o mapa da central não usa nenhum dos dois
    void import('./game/modelos').then((m) => m.prepararModelos());
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#05070a]">
      {bootando && <BootSequence onComplete={aoTerminarBoot} />}

      {!bootando && (
        <div ref={palco} className="flex h-full w-full flex-col">
          <div className="barra-superior overflow-hidden">
            <TopBar onAbrirAviso={() => setAvisoAberto(true)} />
          </div>

          <div className="palco relative flex min-h-0 flex-1">
            <div className="rail-wrap hidden shrink-0 overflow-hidden sm:flex">
              <SideRail onAbrirAviso={() => setAvisoAberto(true)} />
            </div>

            {/* ---------- MAPA: protagonista ---------- */}
            <main className="relative min-h-0 min-w-0 flex-1">
              <MapStage sceneRef={cena} />

              {/* gavetas dos módulos secundários */}
              <Drawer aberto={drawer === 'radar'} titulo="Radar de setor" onFechar={() => setDrawer(null)}>
                <RadarPanel />
              </Drawer>
              <Drawer aberto={drawer === 'comunicacoes'} titulo="Comunicações simuladas" onFechar={() => setDrawer(null)} largura={410}>
                <CommsPanel />
                <AnalysisPanel />
              </Drawer>
              <Drawer aberto={drawer === 'sistema'} titulo="Sistema e estatísticas" onFechar={() => setDrawer(null)}>
                <StatsPanel />
                <LiveFeed altura="max-h-[300px]" />
              </Drawer>
              <Drawer aberto={drawer === 'rede'} titulo="Rede de inteligência" onFechar={() => setDrawer(null)}>
                <IntelNetwork />
              </Drawer>
              <Drawer aberto={drawer === 'feed'} titulo="Feed ao vivo" onFechar={() => setDrawer(null)}>
                <LiveFeed altura="max-h-[calc(100vh-190px)]" />
              </Drawer>
            </main>

            {/* ---------- painel contextual ---------- */}
            {selectedId && !mapaExpandido && !missaoAtiva && (
              <div className="absolute inset-x-0 bottom-0 z-30 max-h-[62svh] sm:left-[56px] lg:static lg:max-h-none">
                <IncidentPanel />
              </div>
            )}
          </div>

          <div className="barra-inferior overflow-hidden">
            <BottomBar />
          </div>

          <div className="rodape-aviso overflow-hidden">
            <BarraAviso onAbrir={() => setAvisoAberto(true)} />
          </div>

          <LinhaDoTempo />
          <PerfilPessoa />
          <ConflitoPrioridade />
          <RelatorioSessao />
          <AjudaAtalhos />
          <DetailsDrawer />
          <DispatchModal />
          <AlertOverlay />
          <Suspense fallback={null}>
            <MissionOverlay />
          </Suspense>
          <Toast />
          <ModalAviso aberto={avisoAberto} onFechar={() => setAvisoAberto(false)} />

          {mapaExpandido && (
            <button
              onClick={() => setMapaExpandido(false)}
              className="num fixed top-3 right-3 z-[100] border border-[rgba(255,45,63,0.5)] bg-[rgba(255,45,63,0.1)] px-3 py-2 text-[10px] tracking-[0.2em] text-[var(--color-nx-red)] uppercase backdrop-blur-md transition hover:bg-[rgba(255,45,63,0.2)]"
            >
              × Fechar mapa · ESC
            </button>
          )}

          <div className="pointer-events-none fixed inset-0 z-[90] scanlines" />
        </div>
      )}
    </div>
  );
}
