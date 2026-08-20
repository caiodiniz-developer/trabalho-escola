import { useMemo } from 'react';
import { Radio, ShieldAlert } from 'lucide-react';
import { useSim } from '../sim/store';
import { PERSON_BY_ID, FICTIONAL_PEOPLE, hhmmss } from '../data/incidents';
import { CHANNEL_BY_ID } from '../data/communications';
import Drawer from './Drawer';

/**
 * FICHA DO PERSONAGEM FICTÍCIO
 *
 * Retrato gerado por código (formas abstratas a partir do nome), histórico das
 * comunicações da narrativa e um grafo de contatos inventados. Nenhum dado
 * pessoal real é exibido — nem existe pessoa por trás disso.
 */
export default function PerfilPessoa() {
  const id = useSim((s) => s.pessoaAberta);
  const fechar = useSim((s) => s.setPessoa);
  const incidents = useSim((s) => s.incidents);
  const comms = useSim((s) => s.comms);

  const pessoa = id ? PERSON_BY_ID[id] : null;

  const ligacoes = useMemo(() => {
    if (!pessoa) return [];
    const semente = pessoa.id.charCodeAt(3) || 7;
    return FICTIONAL_PEOPLE.filter((p) => p.id !== pessoa.id)
      .filter((_, i) => (i + semente) % 3 === 0)
      .slice(0, 4);
  }, [pessoa]);

  if (!id || !pessoa) return null;

  const ocorrencias = incidents.filter((i) => i.pessoaId === id);
  const canais = [...new Set(ocorrencias.map((i) => i.canalId))];

  return (
    <Drawer aberto titulo={`Ficha — ${pessoa.nome}`} onFechar={() => fechar(null)} lado="direita" largura={400} z={60}>
      <div className="space-y-4 px-1">
        {/* retrato procedural */}
        <div className="flex items-center gap-3.5">
          <Retrato nome={pessoa.nome} />
          <div className="min-w-0">
            <div className="text-[19px] leading-tight font-semibold text-white">{pessoa.nome}</div>
            <div className="num mt-1 text-[9px] tracking-[0.2em] text-[var(--color-nx-red)] uppercase">
              Personagem inventado
            </div>
            <div className="num mt-1.5 inline-block border border-[rgba(255,171,46,0.4)] px-1.5 py-[2px] text-[9px] tracking-[0.14em] text-[var(--color-nx-amber)] uppercase">
              {pessoa.status}
            </div>
          </div>
        </div>

        <p className="text-[12px] leading-relaxed text-[var(--color-mist)]">{pessoa.notas}</p>

        {/* ocorrências */}
        <div>
          <div className="hud-label mb-1.5">Ocorrências associadas</div>
          {ocorrencias.length === 0 ? (
            <p className="num text-[10px] tracking-[0.14em] text-[var(--color-fog)] uppercase">Nenhuma no turno atual</p>
          ) : (
            <ul className="space-y-1">
              {ocorrencias.map((i) => (
                <li key={i.id} className="num flex items-baseline gap-2 border-l border-[var(--hud-line)] pl-2 text-[10.5px]">
                  <span className="text-[var(--color-fog)]">{hhmmss(i.criadaEm).slice(0, 5)}</span>
                  <span className="font-bold text-white">{i.id}</span>
                  <span className="truncate text-[var(--color-mist)]">{i.bairro}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* canais */}
        <div>
          <div className="hud-label mb-1.5">Canais em que aparece</div>
          <div className="flex flex-wrap gap-1.5">
            {canais.length === 0 && <span className="num text-[10px] text-[var(--color-fog)]">—</span>}
            {canais.map((c) => (
              <span
                key={c}
                className="num flex items-center gap-1 border border-[rgba(168,107,255,0.35)] bg-[rgba(168,107,255,0.08)] px-1.5 py-[3px] text-[9px] tracking-[0.12em] text-[var(--color-nx-violet)] uppercase"
              >
                <Radio size={9} />
                {CHANNEL_BY_ID[c]?.nome ?? c}
              </span>
            ))}
          </div>
        </div>

        {/* grafo de contatos */}
        <div>
          <div className="hud-label mb-2">Contatos na narrativa</div>
          <Grafo centro={pessoa.nome} ligados={ligacoes.map((p) => p.nome)} />
        </div>

        <div className="flex items-start gap-2 border border-[rgba(255,45,63,0.28)] bg-[rgba(255,45,63,0.05)] px-2.5 py-2">
          <ShieldAlert size={13} className="mt-[1px] shrink-0 text-[var(--color-nx-red)]" />
          <p className="text-[10.5px] leading-relaxed text-[var(--color-mist)]">
            Nome, retrato, contatos e histórico foram inventados para o roteiro. Não correspondem a
            nenhuma pessoa e não vêm de nenhum cadastro.
          </p>
        </div>
      </div>
    </Drawer>
  );
}

/** Retrato abstrato derivado das letras do nome — nada de foto. */
function Retrato({ nome }: { nome: string }) {
  const s = useMemo(() => {
    let h = 0;
    for (let i = 0; i < nome.length; i++) h = (h * 31 + nome.charCodeAt(i)) >>> 0;
    const r = (n: number) => ((h >> n) & 255) / 255;
    return {
      matiz: Math.round(r(0) * 360),
      formas: [0, 1, 2, 3, 4].map((i) => ({
        cx: 18 + r(i * 3) * 36,
        cy: 16 + r(i * 3 + 1) * 40,
        raio: 6 + r(i * 3 + 2) * 15,
      })),
      iniciais: nome
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase(),
    };
  }, [nome]);

  return (
    <div className="relative h-[74px] w-[74px] shrink-0 overflow-hidden border border-[var(--hud-line)]">
      <svg viewBox="0 0 72 72" className="h-full w-full">
        <rect width="72" height="72" fill={`hsl(${s.matiz} 30% 12%)`} />
        {s.formas.map((f, i) => (
          <circle
            key={i}
            cx={f.cx}
            cy={f.cy}
            r={f.raio}
            fill={`hsl(${(s.matiz + i * 34) % 360} 45% ${22 + i * 6}%)`}
            opacity={0.75}
          />
        ))}
        <rect width="72" height="72" fill="none" stroke="rgba(140,170,205,0.2)" />
      </svg>
      <span className="num absolute inset-0 grid place-items-center text-[22px] font-bold tracking-[0.1em] text-white/85">
        {s.iniciais}
      </span>
    </div>
  );
}

function Grafo({ centro, ligados }: { centro: string; ligados: string[] }) {
  const R = 54;
  return (
    <svg viewBox="0 0 200 130" className="w-full">
      {ligados.map((n, i) => {
        const ang = (i / Math.max(1, ligados.length)) * Math.PI * 2 - Math.PI / 2;
        const x = 100 + Math.cos(ang) * R;
        const y = 65 + Math.sin(ang) * R * 0.75;
        return (
          <g key={n}>
            <line x1="100" y1="65" x2={x} y2={y} stroke="rgba(46,166,255,0.35)" strokeDasharray="3 3" />
            <circle cx={x} cy={y} r="5" fill="rgba(46,166,255,0.25)" stroke="#2ea6ff" strokeWidth="1" />
            <text
              x={x}
              y={y + (Math.sin(ang) > 0 ? 15 : -10)}
              textAnchor="middle"
              fill="rgba(154,169,186,0.85)"
              fontSize="7"
              fontFamily="'JetBrains Mono', monospace"
            >
              {n.split(' ')[0]}
            </text>
          </g>
        );
      })}
      <circle cx="100" cy="65" r="9" fill="rgba(255,45,63,0.22)" stroke="#ff2d3f" strokeWidth="1.4" />
      <text
        x="100"
        y="65"
        textAnchor="middle"
        dominantBaseline="central"
        fill="#fff"
        fontSize="7.5"
        fontFamily="'JetBrains Mono', monospace"
      >
        {centro.split(' ')[0]}
      </text>

    </svg>
  );
}
