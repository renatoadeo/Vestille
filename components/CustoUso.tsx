"use client";

import { useMemo } from "react";
import type { Peca } from "@/lib/data";
import { custoPorUso, formatarReais, type LinhaCusto } from "@/lib/custoUso";
import { Thumb } from "./Thumb";
import { BotaoUseiHoje, type UsarHoje } from "./UseiHoje";

/** Aba "Custo por uso": quanto cada peça já custou por vez usada, das mais amortizadas às encalhadas. */
export function CustoUso({
  pecas,
  abrir,
  usadasHoje,
  usar,
  avisar,
}: {
  pecas: Peca[];
  abrir: (p: Peca) => void;
  usadasHoje: Set<string>;
  usar: UsarHoje;
  avisar: (m: string) => void;
}) {
  const r = useMemo(() => custoPorUso(pecas), [pecas]);
  const temDados = r.amortizadas.length + r.encalhadas.length > 0;

  const linha = (l: LinhaCusto, i?: number) => (
    <li key={l.peca.id}>
      <div className="cu-linha">
        <button className="cu-peca" onClick={() => abrir(l.peca)}>
          {i != null && <span className="rx-pos">{String(i + 1).padStart(2, "0")}</span>}
          <Thumb peca={l.peca} />
          <span className="rx-nome">
            {l.peca.nome}
            <small>
              {formatarReais(l.preco)} · {l.usos ? `${l.usos} ${l.usos === 1 ? "uso" : "usos"}` : "nunca usada"}
            </small>
          </span>
          <b className="cu-valor">{l.custo != null ? formatarReais(l.custo) : "—"}</b>
        </button>
        <BotaoUseiHoje pecas={[l.peca]} usadasHoje={usadasHoje} usar={usar} avisar={avisar} />
      </div>
    </li>
  );

  return (
    <>
      <h1>Custo por uso</h1>
      <p className="lead">Preço pago dividido pelas vezes que você usou. Quanto mais você usa, mais barata a peça fica. Toque em “Usei hoje” sempre que vestir.</p>

      <div className="rx-numeros cu-numeros">
        <div>
          <b>{formatarReais(r.investido)}</b>
          <span>investidos</span>
        </div>
        <div>
          <b>{r.usos}</b>
          <span>{r.usos === 1 ? "uso registrado" : "usos registrados"}</span>
        </div>
        <div>
          <b>{r.custoMedio != null ? formatarReais(r.custoMedio) : "—"}</b>
          <span>média por uso</span>
        </div>
      </div>

      {!temDados && (
        <p className="empty">
          Informe quanto você pagou nas peças (em “Editar peça”) e marque “Usei hoje” quando vestir. O custo por uso aparece aqui.
        </p>
      )}

      {!!r.amortizadas.length && (
        <section aria-label="Mais amortizadas">
          <h2 className="sec">Mais amortizadas</h2>
          <p className="note">As que já se pagaram com o uso: menor custo por vez primeiro.</p>
          <ol className="cu-lista">
            {r.amortizadas.map((l, i) => (
              linha(l, i)
            ))}
          </ol>
        </section>
      )}

      {!!r.encalhadas.length && (
        <section aria-label="Encalhadas">
          <h2 className="sec">Encalhadas</h2>
          <p className="note">Peças que ainda não pagaram o que custaram: primeiro as nunca usadas, depois as que custam mais que o dobro da média por uso.</p>
          <ol className="cu-lista">
            {r.encalhadas.map((l) => (
              linha(l)
            ))}
          </ol>
        </section>
      )}

      {!!r.semPreco.length && (
        <section aria-label="Sem preço">
          <h2 className="sec">Sem preço</h2>
          <p className="note">
            {r.semPreco.length} {r.semPreco.length === 1 ? "peça está" : "peças estão"} fora da conta. Toque para abrir e informar o preço em “Editar peça”.
          </p>
          <div className="tira">
            {r.semPreco.map((p) => (
              <button key={p.id} className="mini" onClick={() => abrir(p)}>
                <Thumb peca={p} />
                <span>
                  {p.nome}
                  {!!p.vezes_usada && ` · ${p.vezes_usada} ${p.vezes_usada === 1 ? "uso" : "usos"}`}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
