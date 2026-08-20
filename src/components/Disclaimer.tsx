import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ShieldAlert, X, MicOff, MapPinOff, DatabaseZap, RadioTower, UserX, Ban } from 'lucide-react';

const NAO_FAZ = [
  { icone: <RadioTower size={14} />, texto: 'Não intercepta, capta ou decodifica comunicações reais' },
  { icone: <MicOff size={14} />, texto: 'Não acessa o microfone — nenhuma escuta é realizada' },
  { icone: <MapPinOff size={14} />, texto: 'Não usa GPS nem localiza pessoas ou celulares' },
  { icone: <DatabaseZap size={14} />, texto: 'Não consulta bancos de dados policiais ou governamentais' },
  { icone: <UserX size={14} />, texto: 'Não identifica pessoas reais — todos os nomes são inventados' },
  { icone: <Ban size={14} />, texto: 'Não aciona agentes reais nem realiza despacho real' },
];

export function BarraAviso({ onAbrir }: { onAbrir: () => void }) {
  return (
    <footer className="relative z-30 flex h-[26px] shrink-0 items-center gap-3 overflow-hidden border-t border-[var(--hud-line)] bg-[rgba(8,11,16,0.95)] px-3">
      <span className="num flex shrink-0 items-center gap-1.5 text-[9px] tracking-[0.2em] text-[var(--color-nx-red)] uppercase">
        <ShieldAlert size={11} />
        NEXUS — Simulação Acadêmica
      </span>
      <span className="num hidden truncate text-[9px] tracking-[0.14em] text-[var(--color-fog)] uppercase sm:block">
        Todos os dados, pessoas, locais, comunicações e ocorrências apresentados são fictícios.
      </span>
      <button
        onClick={onAbrir}
        className="num ml-auto shrink-0 border border-[rgba(140,170,205,0.25)] px-2 py-[2px] text-[9px] tracking-[0.16em] text-[var(--color-mist)] uppercase transition hover:border-[rgba(255,45,63,0.5)] hover:text-white"
      >
        Sobre a simulação
      </button>
    </footer>
  );
}

export function ModalAviso({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!aberto || !root.current) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.fromTo('.aviso-bg', { opacity: 0 }, { opacity: 1, duration: 0.3 })
        .fromTo(
          '.aviso-card',
          { opacity: 0, y: 30, scale: 0.96, filter: 'blur(10px)' },
          { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.6, ease: 'expo.out' },
          0.05,
        )
        .from('[data-aviso]', { opacity: 0, x: -14, duration: 0.35, stagger: 0.045 }, 0.25);
    }, root);
    return () => ctx.revert();
  }, [aberto]);

  if (!aberto) return null;

  return (
    <div ref={root} className="fixed inset-0 z-[150] grid place-items-center p-4">
      <div className="aviso-bg absolute inset-0 bg-[rgba(3,5,8,0.86)] backdrop-blur-sm" onClick={onFechar} />

      <div className="aviso-card hud-panel corner-brackets relative w-full max-w-[620px] overflow-hidden">
        <div className="h-[3px] w-full bg-gradient-to-r from-[var(--color-nx-red)] via-[var(--color-nx-amber)] to-transparent" />

        <header className="flex items-start gap-3 border-b border-[var(--hud-line)] px-5 py-4">
          <div className="grid h-10 w-10 shrink-0 place-items-center border border-[rgba(255,45,63,0.45)] bg-[rgba(255,45,63,0.08)]">
            <ShieldAlert size={18} className="text-[var(--color-nx-red)]" />
          </div>
          <div className="flex-1">
            <h2 className="font-[var(--font-display)] text-[24px] leading-none font-bold tracking-[0.14em] text-white">
              NEXUS — SIMULAÇÃO ACADÊMICA
            </h2>
            <p className="num mt-1.5 text-[10px] tracking-[0.18em] text-[var(--color-nx-red)] uppercase">
              Projeto escolar · 100% fictício
            </p>
          </div>
          <button
            onClick={onFechar}
            className="grid h-7 w-7 place-items-center border border-[var(--hud-line)] text-[var(--color-fog)] transition hover:text-white"
            aria-label="Fechar"
          >
            <X size={14} />
          </button>
        </header>

        <div className="max-h-[62vh] space-y-4 overflow-y-auto px-5 py-4">
          <p className="text-[13px] leading-relaxed text-[var(--color-mist)]" data-aviso>
            Todos os dados, pessoas, locais, comunicações e ocorrências apresentados são{' '}
            <strong className="text-white">fictícios</strong>. A cidade de <strong className="text-white">Nova Aurora</strong>,
            seus bairros, ruas, endereços, canais, agentes e personagens foram inventados exclusivamente para este
            trabalho escolar.
          </p>

          <div data-aviso>
            <div className="hud-label mb-2">O que este sistema NÃO faz</div>
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {NAO_FAZ.map((n, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 border border-[rgba(255,45,63,0.22)] bg-[rgba(255,45,63,0.04)] px-2.5 py-2"
                  data-aviso
                >
                  <span className="mt-[1px] shrink-0 text-[var(--color-nx-red)]">{n.icone}</span>
                  <span className="text-[11.5px] leading-snug text-[var(--color-mist)]">{n.texto}</span>
                </li>
              ))}
            </ul>
          </div>

          <div data-aviso>
            <div className="hud-label mb-2">Como funciona</div>
            <p className="text-[12.5px] leading-relaxed text-[var(--color-mist)]">
              A aplicação roda inteiramente no navegador, sem rede e sem qualquer integração externa. As ocorrências
              são geradas por um roteiro interno; as transcrições vêm de arquivos de texto fictícios escritos à mão; o
              áudio é sintetizado na hora pela Web Audio API e pela leitura de voz do próprio navegador. As
              “análises”, os percentuais de confiança e as distâncias são números narrativos — não representam nenhum
              método real de investigação.
            </p>
          </div>

          <div data-aviso>
            <div className="hud-label mb-2">Objetivo</div>
            <p className="text-[12.5px] leading-relaxed text-[var(--color-mist)]">
              Demonstrar, de forma visual e tecnológica, como uma central fictícia poderia{' '}
              <strong className="text-white">organizar informações</strong> durante uma investigação imaginária —
              exclusivamente para fins educacionais. O conteúdo dos diálogos é propositalmente genérico e não
              contém instruções, quantidades, valores, rotas ou métodos.
            </p>
          </div>

          <div data-aviso className="border-t border-[var(--hud-line)] pt-4">
            <div className="hud-label mb-2">Trabalho feito por</div>
            <div className="flex flex-wrap gap-1.5">
              {['Beatriz L', 'Yasmin B', 'Arthur F', 'Caio D', 'Lucas A', 'Murilo T', 'Vitor P'].map((n) => (
                <span
                  key={n}
                  className="num border border-[var(--hud-line)] bg-[rgba(255,255,255,0.02)] px-2 py-1 text-[10px] tracking-[0.12em] text-[var(--color-mist)]"
                >
                  {n}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t border-[var(--hud-line)] px-5 py-3">
          <button
            onClick={onFechar}
            className="num w-full border border-[rgba(46,166,255,0.45)] bg-[rgba(46,166,255,0.08)] px-4 py-2.5 text-[11px] font-bold tracking-[0.22em] text-[var(--color-nx-blue)] uppercase transition hover:bg-[rgba(46,166,255,0.16)]"
          >
            Entendi — voltar à simulação
          </button>
        </div>
      </div>
    </div>
  );
}
