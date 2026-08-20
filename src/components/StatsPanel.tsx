import { useSim } from '../sim/store';
import { CountUp, Panel } from './ui';

const ITENS: { chave: keyof ReturnType<typeof pegar>; rotulo: string; cor: string }[] = [
  { chave: 'ocorrenciasHoje', rotulo: 'Ocorrências hoje', cor: '#ff2d3f' },
  { chave: 'emAnalise', rotulo: 'Em análise', cor: '#ffab2e' },
  { chave: 'atendimentos', rotulo: 'Atendimentos', cor: '#2ea6ff' },
  { chave: 'encerradas', rotulo: 'Encerradas', cor: '#26e08a' },
  { chave: 'recursosDisponiveis', rotulo: 'Recursos disponíveis', cor: '#2ea6ff' },
  { chave: 'comunicacoes', rotulo: 'Comunicações simuladas', cor: '#a86bff' },
];

function pegar() {
  return useSim.getState().stats;
}

export default function StatsPanel() {
  const stats = useSim((s) => s.stats);

  return (
    <Panel titulo="Painel estatístico" accent="#ffab2e" bodyClass="p-0">
      <div className="grid grid-cols-2 gap-px bg-[var(--hud-line)]">
        {ITENS.map((it) => (
          <div key={it.chave} className="relative bg-[rgba(9,12,17,0.94)] px-3 py-2.5">
            <div className="hud-label mb-1 leading-tight">{it.rotulo}</div>
            <CountUp valor={stats[it.chave]} className="text-[26px] leading-none font-bold" />
            <span
              className="absolute right-0 bottom-0 h-[2px] w-full opacity-60"
              style={{ background: `linear-gradient(90deg, ${it.cor}, transparent)` }}
            />
            <span
              className="absolute top-2 right-2 h-[6px] w-[6px] rounded-full"
              style={{ background: it.cor, boxShadow: `0 0 8px ${it.cor}` }}
            />
          </div>
        ))}
      </div>
      <div className="border-t border-[var(--hud-line)] px-3 py-1.5">
        <span className="num text-[9px] tracking-[0.12em] text-[var(--color-fog)] uppercase">
          Contadores narrativos da simulação
        </span>
      </div>
    </Panel>
  );
}
