"use client";

import { useEffect, useMemo, useState } from "react";
import type { Peca, RegraUsuaria } from "@/lib/data";
import { raioX } from "@/lib/raioX";
import type { LookSalvo } from "@/lib/useAcervo";
import { Thumb } from "./Thumb";

/** Ids das peças que aparecem no planejamento da semana e na mala guardados neste aparelho. */
function pecasPlanejadas(conta: string): string[] {
  try {
    const semana = JSON.parse(localStorage.getItem(`vestille:semana:${conta}`) ?? "null") as { dias?: { ids: string[] | null }[] } | null;
    const mala = JSON.parse(localStorage.getItem(`vestille:mala:${conta}`) ?? "null") as { looks?: (string[] | null)[] } | null;
    return [...(semana?.dias ?? []).flatMap((d) => d.ids ?? []), ...(mala?.looks ?? []).flatMap((l) => l ?? [])];
  } catch {
    return [];
  }
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function RaioX({
  pecas,
  regras,
  salvos,
  conta,
  abrir,
}: {
  pecas: Peca[];
  regras: RegraUsuaria[];
  salvos: LookSalvo[];
  conta: string;
  abrir: (p: Peca) => void;
}) {
  const [planejadas, setPlanejadas] = useState<string[]>([]);
  useEffect(() => setPlanejadas(pecasPlanejadas(conta)), [conta]);
  const usadas = useMemo(() => new Set([...salvos.flatMap((l) => l.pecas.map((p) => p.id)), ...planejadas]), [salvos, planejadas]);
  const r = useMemo(() => raioX(pecas, regras, usadas), [pecas, regras, usadas]);

  if (!pecas.length)
    return (
      <>
        <h1>Raio-X do closet</h1>
        <p className="empty">
          Ainda não há peças para analisar. <a href="#adicionar">Adicione as primeiras</a>.
        </p>
      </>
    );

  const maxVersatil = r.versateis[0]?.looks ?? 1;
  const maxOcasiao = Math.max(1, ...r.ocasioes.map((o) => o.looks));
  const faltando = r.ocasioes.filter((o) => !o.looks).map((o) => o.ocasiao);

  return (
    <>
      <h1>Raio-X do closet</h1>
      <p className="lead">O que o seu guarda-roupa diz sobre você: cores, peças que mais trabalham e as que estão paradas.</p>

      <div className="rx-numeros">
        <div>
          <b>{r.total}</b>
          <span>{r.total === 1 ? "peça" : "peças"}</span>
        </div>
        <div>
          <b>{r.totalLooks}</b>
          <span>combinações possíveis</span>
        </div>
        <div>
          <b>{pct(r.neutras)}</b>
          <span>em cores neutras</span>
        </div>
      </div>

      <section aria-label="Paleta">
        <h2 className="sec">Sua paleta real</h2>
        <div className="rx-paleta" role="img" aria-label={r.paleta.map((c) => `${c.cor} ${pct(c.pct)}`).join(", ")}>
          {r.paleta.map((c) => (
            <span key={c.cor} style={{ flexGrow: c.qtd, background: c.hex }} title={`${c.cor}: ${c.qtd}`} />
          ))}
        </div>
        <ul className="rx-cores">
          {r.paleta.map((c) => (
            <li key={c.cor}>
              <i style={{ background: c.hex }} />
              <span>{c.cor}</span>
              <small>
                {c.qtd} · {pct(c.pct)}
              </small>
            </li>
          ))}
        </ul>
        <p className="why">
          {r.neutras >= 0.7
            ? "Base neutra forte: cada peça de cor que entrar vai render muitos looks."
            : r.neutras >= 0.4
              ? "Equilíbrio bom entre neutros e cores: a maior parte das peças conversa entre si."
              : "Muita cor e poucos neutros: um básico preto, branco ou bege destrava várias combinações."}
        </p>
      </section>

      <section aria-label="Peças mais versáteis">
        <h2 className="sec">As que mais trabalham</h2>
        {r.versateis.length ? (
          <ol className="rx-lista">
            {r.versateis.map(({ peca, looks }, i) => (
              <li key={peca.id}>
                <button onClick={() => abrir(peca)}>
                  <span className="rx-pos">{String(i + 1).padStart(2, "0")}</span>
                  <Thumb peca={peca} />
                  <span className="rx-nome">
                    {peca.nome}
                    <span className="rx-barra">
                      <span style={{ width: `${(looks / maxVersatil) * 100}%` }} />
                    </span>
                  </span>
                  <small>{looks} looks</small>
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="note">Ainda não há looks completos. Faltam peças de alguma parte (cima, baixo ou sapato).</p>
        )}
      </section>

      {r.sapatoCuringa && (
        <p className="why rx-curinga">
          Sapato curinga: {r.sapatoCuringa.peca.nome.toLowerCase()}, que fecha {r.sapatoCuringa.looks} de {r.totalLooks} combinações.
        </p>
      )}

      <section aria-label="Peças paradas">
        <h2 className="sec">Peças paradas</h2>
        {!r.semPar.length && !r.esquecidas.length && <p className="note">Nenhuma peça parada: tudo está combinando e sendo usado.</p>}
        {!!r.semPar.length && (
          <>
            <p className="rx-sub">Não combinam com nada ainda</p>
            <p className="note">O motor não encontrou look completo para estas peças. Um sapato ou uma parte de baixo neutra costuma resolver.</p>
            <div className="tira">
              {r.semPar.map((p) => (
                <button key={p.id} className="mini" onClick={() => abrir(p)}>
                  <Thumb peca={p} />
                  <span>{p.nome}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {!!r.esquecidas.length && (
          <>
            <p className="rx-sub">Esquecidas</p>
            <p className="note">Combinam com outras peças, mas não estão em nenhum look salvo nem no planejamento. Que tal dar uma chance a elas?</p>
            <div className="tira">
              {r.esquecidas.map((p) => (
                <button key={p.id} className="mini" onClick={() => abrir(p)}>
                  <Thumb peca={p} />
                  <span>
                    {p.nome} · {r.looksPorPeca.get(p.id)} looks
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      <section aria-label="Looks por ocasião">
        <h2 className="sec">Looks por ocasião</h2>
        <ul className="rx-ocasioes">
          {r.ocasioes.map((o) => (
            <li key={o.ocasiao} className={o.looks ? undefined : "zero"}>
              <span>{o.ocasiao}</span>
              <span className="rx-barra">
                <span style={{ width: `${(o.looks / maxOcasiao) * 100}%` }} />
              </span>
              <small>{o.looks}</small>
            </li>
          ))}
        </ul>
        {!!faltando.length && (
          <p className="note">
            Sem nenhum look para {faltando.join(", ").toLowerCase()}. Vale procurar peças para {faltando.length === 1 ? "essa ocasião" : "essas ocasiões"}.
          </p>
        )}
      </section>
    </>
  );
}
