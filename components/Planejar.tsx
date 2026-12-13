"use client";

import { useEffect, useMemo, useState } from "react";
import { CATEGORIAS, OCASIOES, ROTULO_CATEGORIA, type Ocasiao, type Peca, type PecaNoLook, type RegraUsuaria } from "@/lib/data";
import { CLIMAS, climaDoMes, montarMala, pecasDoLook, planejarSemana, type Clima, type Dia } from "@/lib/looks";
import type { Look } from "@/lib/motor";
import { CartaoLook } from "./Montar";
import { Thumb } from "./Thumb";
import { FaixaClima, PrevisaoCurta } from "./Clima";
import { BotaoUseiHoje, type UsarHoje } from "./UseiHoje";
import { climaDaData, dataLocal, ROTULO_CONDICAO, type PrevisaoDia } from "@/lib/clima";
import type { ClimaReal } from "@/lib/useClima";

/* Planejador semanal e mala inteligente. Os planos ficam guardados neste aparelho (por conta). */

const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function ler<T>(chave: string): T | null {
  try {
    const v = localStorage.getItem(chave);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
function gravar(chave: string, valor: unknown) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {}
}

/** Guarda só os ids das peças; na volta, refaz o look com as peças atuais (se alguma sumiu, o dia fica vazio). */
const idsDoLook = (l: Look | null) => (l ? pecasDoLook(l).map((p) => p.id) : null);
function pecasDosIds(ids: string[] | null, porId: Map<string, Peca>): PecaNoLook[] | null {
  if (!ids) return null;
  const ps = ids.map((id) => porId.get(id));
  return ps.every(Boolean) ? (ps as Peca[]) : null;
}

/** Data local (não UTC): à noite no Brasil o toISOString já está no dia seguinte. */
const hojeISO = () => dataLocal();
function rotuloDia(inicioISO: string, i: number) {
  const d = new Date(`${inicioISO}T12:00:00`);
  d.setDate(d.getDate() + i);
  return {
    semana: DIAS_SEMANA[d.getDay()],
    data: d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
    iso: dataLocal(d),
    fimDeSemana: d.getDay() === 0 || d.getDay() === 6,
  };
}

export function Planejar({
  vista,
  pecas,
  regras,
  conta,
  clima,
  usadasHoje,
  usar,
  avisar,
}: {
  vista: "semana" | "mala";
  pecas: Peca[];
  regras: RegraUsuaria[];
  /** Id da conta (ou "visitante"), para separar os planos de cada pessoa no mesmo aparelho. */
  conta: string;
  /** Cidade e previsão real (Open-Meteo); sem elas, o clima de cada dia é o palpite pelo mês. */
  clima: ClimaReal;
  usadasHoje: Set<string>;
  usar: UsarHoje;
  avisar: (m: string) => void;
}) {
  const porId = useMemo(() => new Map(pecas.map((p) => [p.id, p])), [pecas]);
  return vista === "semana" ? (
    <Semana
      pecas={pecas}
      porId={porId}
      regras={regras}
      chave={`vestille:semana:${conta}`}
      clima={clima}
      uso={{ usadasHoje, usar, avisar }}
    />
  ) : (
    <Mala pecas={pecas} porId={porId} regras={regras} chave={`vestille:mala:${conta}`} />
  );
}

/* ---------------- Semana ---------------- */

interface PlanoSemana {
  inicio: string;
  /** manual: a pessoa escolheu o clima do dia; a previsão não mexe mais nele. */
  dias: (Dia & { ids: string[] | null; manual?: boolean })[];
}

function semanaPadrao(previsao: PrevisaoDia[] | null = null): PlanoSemana {
  const inicio = hojeISO();
  return {
    inicio,
    dias: Array.from({ length: 7 }, (_, i) => {
      const r = rotuloDia(inicio, i);
      return { ocasiao: r.fimDeSemana ? "Passeio" : "Trabalho", clima: climaDaData(previsao, r.iso), ids: null };
    }),
  };
}

const rotuloClima = (c: Clima) => CLIMAS.find((x) => x.valor === c)?.rotulo.toLowerCase() ?? c;

function Semana({
  pecas,
  porId,
  regras,
  chave,
  clima,
  uso,
}: {
  pecas: Peca[];
  porId: Map<string, Peca>;
  regras: RegraUsuaria[];
  chave: string;
  clima: ClimaReal;
  uso: { usadasHoje: Set<string>; usar: UsarHoje; avisar: (m: string) => void };
}) {
  const [plano, setPlano] = useState<PlanoSemana>(() => semanaPadrao());
  useEffect(() => {
    const salvo = ler<PlanoSemana>(chave);
    // Plano de outra semana (começou há mais de 6 dias) recomeça a partir de hoje.
    if (salvo && (Date.now() - new Date(`${salvo.inicio}T12:00:00`).getTime()) / 864e5 < 6.5) setPlano(salvo);
    else setPlano(semanaPadrao());
  }, [chave]);
  const mudar = (p: PlanoSemana) => {
    setPlano(p);
    gravar(chave, p);
  };

  // Previsão real: dias ainda sem look e sem escolha manual passam a seguir o clima previsto.
  const previsao = clima.previsao;
  const previsaoDoDia = (i: number) => previsao?.find((p) => p.data === rotuloDia(plano.inicio, i).iso);
  useEffect(() => {
    if (!previsao) return;
    setPlano((atual) => {
      let mudou = false;
      const dias = atual.dias.map((d, i) => {
        const p = previsao.find((x) => x.data === rotuloDia(atual.inicio, i).iso);
        if (!p || d.manual || d.ids || d.clima === p.clima) return d;
        mudou = true;
        return { ...d, clima: p.clima };
      });
      if (!mudou) return atual;
      const novo = { ...atual, dias };
      gravar(chave, novo);
      return novo;
    });
  }, [previsao, plano.inicio, chave]);

  const planejarTudo = () => {
    const looks = planejarSemana(pecas, plano.dias, regras);
    mudar({ ...plano, dias: plano.dias.map((d, i) => ({ ...d, ids: idsDoLook(looks[i]) })) });
  };
  const trocarDia = (i: number) => {
    // Replaneja só este dia, considerando os outros como já usados.
    const outros = plano.dias.map((d, k) => (k === i ? null : pecasDosIds(d.ids, porId)));
    const evitar = new Set(outros.flat().filter(Boolean).map((p) => p!.id));
    const atual = plano.dias[i].ids?.join("-");
    const pool = pecas.filter((p) => p.tipo_slot === "shoe" || !evitar.has(p.id));
    let [l] = planejarSemana(pool.length ? pool : pecas, [plano.dias[i]], regras);
    if (l && idsDoLook(l)!.join("-") === atual) [l] = planejarSemana(pecas, [plano.dias[i]], regras);
    mudar({ ...plano, dias: plano.dias.map((d, k) => (k === i ? { ...d, ids: idsDoLook(l) } : d)) });
  };
  const ajustarDia = (i: number, campo: Partial<Dia>) =>
    mudar({ ...plano, dias: plano.dias.map((d, k) => (k === i ? { ...d, ...campo, ids: null, manual: d.manual || "clima" in campo } : d)) });
  /** A previsão mudou depois que o dia foi planejado: refaz o look com o clima previsto. */
  const seguirPrevisao = (i: number, c: Clima) => {
    const dia = { ...plano.dias[i], clima: c, manual: false };
    const outros = plano.dias.map((d, k) => (k === i ? null : pecasDosIds(d.ids, porId)));
    const evitar = new Set(outros.flat().filter(Boolean).map((p) => p!.id));
    const pool = pecas.filter((p) => p.tipo_slot === "shoe" || !evitar.has(p.id));
    const [l] = planejarSemana(pool.length ? pool : pecas, [dia], regras);
    mudar({ ...plano, dias: plano.dias.map((d, k) => (k === i ? { ...dia, ids: idsDoLook(l) } : d)) });
  };

  const vazio = plano.dias.every((d) => !d.ids);
  const repetidas = useMemo(() => {
    const conta = new Map<string, number>();
    plano.dias.forEach((d) => d.ids?.forEach((id) => porId.get(id)?.tipo_slot !== "shoe" && conta.set(id, (conta.get(id) ?? 0) + 1)));
    return [...conta.values()].filter((n) => n > 1).length;
  }, [plano, porId]);

  return (
    <section aria-label="Planejador semanal">
      <h1>Sua semana</h1>
      <p className="lead">
        Escolha a ocasião de cada dia. O clima vem da previsão do tempo da sua cidade (dá para ajustar). O Vestille monta um look por dia, sem repetir
        roupa em dias seguidos.
      </p>
      <FaixaClima clima={clima} />
      <div className="row">
        <button className="btn" onClick={planejarTudo}>
          {vazio ? "Planejar a semana" : "Planejar de novo"}
        </button>
      </div>
      {!vazio && (
        <p className="note semana-nota">{repetidas ? `${repetidas} ${repetidas === 1 ? "peça aparece" : "peças aparecem"} em mais de um dia.` : "Nenhuma roupa se repete na semana."}</p>
      )}
      <div className="lookbook semana">
        {plano.dias.map((d, i) => {
          const r = rotuloDia(plano.inicio, i);
          const ps = pecasDosIds(d.ids, porId);
          const prev = previsaoDoDia(i);
          const eHoje = r.iso === hojeISO();
          return (
            <article key={i} className={`dia${eHoje ? " hoje" : ""}`}>
              <div className="dia-cab">
                <span className="dia-nome">
                  {r.semana} <small>{eHoje ? "hoje" : r.data}</small>
                </span>
                <span className="dia-filtros">
                  <select aria-label={`Ocasião de ${r.semana}`} value={d.ocasiao} onChange={(e) => ajustarDia(i, { ocasiao: e.target.value as Ocasiao })}>
                    {OCASIOES.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                  <select aria-label={`Clima de ${r.semana}`} value={d.clima} onChange={(e) => ajustarDia(i, { clima: e.target.value as Clima })}>
                    {CLIMAS.map((c) => (
                      <option key={c.valor} value={c.valor}>
                        {c.rotulo}
                      </option>
                    ))}
                  </select>
                </span>
              </div>
              <PrevisaoCurta dia={prev} />
              {prev && ps && prev.clima !== d.clima && (
                <p className="note dia-aviso">
                  {d.manual ? `Você escolheu ${rotuloClima(d.clima)}; a previsão é ` : "A previsão mudou para "}
                  {ROTULO_CONDICAO[prev.condicao].toLowerCase()} e {rotuloClima(prev.clima)}.{" "}
                  <button className="link pequeno" onClick={() => seguirPrevisao(i, prev.clima)}>
                    Ajustar à previsão
                  </button>
                </p>
              )}
              {ps ? (
                <CartaoLook pecas={ps}>
                  <button className="btn small ghost" onClick={() => trocarDia(i)}>
                    Trocar
                  </button>
                  {eHoje && <BotaoUseiHoje pecas={ps} {...uso} />}
                </CartaoLook>
              ) : (
                <div className="dia-vazio">
                  {d.ids === null && !vazio ? (
                    <p>Sem look para {d.ocasiao.toLowerCase()} nesse clima. Mude a ocasião ou adicione peças.</p>
                  ) : (
                    <button className="btn small ghost" onClick={() => trocarDia(i)}>
                      Sugerir look
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

/* ---------------- Mala ---------------- */

interface PlanoMala {
  dias: number;
  clima: Clima;
  ocasioes: Ocasiao[];
  looks: (string[] | null)[];
  marcadas: string[];
}

const malaPadrao = (): PlanoMala => ({ dias: 4, clima: climaDoMes(), ocasioes: ["Passeio", "Dia a dia"], looks: [], marcadas: [] });

function Mala({ pecas, porId, regras, chave }: { pecas: Peca[]; porId: Map<string, Peca>; regras: RegraUsuaria[]; chave: string }) {
  const [plano, setPlano] = useState<PlanoMala>(malaPadrao);
  useEffect(() => setPlano(ler<PlanoMala>(chave) ?? malaPadrao()), [chave]);
  const mudar = (p: PlanoMala) => {
    setPlano(p);
    gravar(chave, p);
  };

  // Só vai na mala o que já está no guarda-roupa (peça "a caminho" pode não chegar a tempo).
  const disponiveis = useMemo(() => pecas.filter((p) => p.status !== "a caminho"), [pecas]);
  const diasDaViagem = (p: PlanoMala): Dia[] =>
    Array.from({ length: p.dias }, (_, i) => ({ ocasiao: p.ocasioes[i % p.ocasioes.length], clima: p.clima }));

  const montar = () => {
    if (!plano.ocasioes.length) return;
    const { looks } = montarMala(disponiveis, diasDaViagem(plano), regras);
    mudar({ ...plano, looks: looks.map(idsDoLook), marcadas: [] });
  };
  const alternarOcasiao = (o: Ocasiao) =>
    mudar({ ...plano, ocasioes: plano.ocasioes.includes(o) ? plano.ocasioes.filter((x) => x !== o) : [...plano.ocasioes, o], looks: [] });

  const looks = plano.looks.map((ids) => pecasDosIds(ids, porId));
  const naMala = useMemo(() => {
    const m = new Map<string, Peca>();
    looks.forEach((l) => l?.forEach((p) => m.set(p.id, p)));
    return [...m.values()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plano.looks, porId]);
  const marcar = (id: string) =>
    mudar({ ...plano, marcadas: plano.marcadas.includes(id) ? plano.marcadas.filter((x) => x !== id) : [...plano.marcadas, id] });
  const prontas = naMala.filter((p) => plano.marcadas.includes(p.id)).length;
  const dias = diasDaViagem(plano);

  return (
    <section aria-label="Mala inteligente">
      <h1>Mala inteligente</h1>
      <p className="lead">Diga quantos dias, o clima e as ocasiões da viagem. O Vestille escolhe poucas peças que rendem muitos looks.</p>

      <div className="filtro-hoje">
        <div className="filtro-linha">
          <span className="filtro-rotulo">Dias</span>
          <div className="contador">
            <button className="chip" aria-label="Menos um dia" disabled={plano.dias <= 1} onClick={() => mudar({ ...plano, dias: plano.dias - 1, looks: [] })}>
              −
            </button>
            <b>{plano.dias}</b>
            <button className="chip" aria-label="Mais um dia" disabled={plano.dias >= 14} onClick={() => mudar({ ...plano, dias: plano.dias + 1, looks: [] })}>
              +
            </button>
          </div>
        </div>
        <div className="filtro-linha">
          <span className="filtro-rotulo">Clima</span>
          <div className="chips" role="group" aria-label="Clima">
            {CLIMAS.map((c) => (
              <button key={c.valor} className="chip" aria-pressed={plano.clima === c.valor} onClick={() => mudar({ ...plano, clima: c.valor, looks: [] })}>
                {c.rotulo}
              </button>
            ))}
          </div>
        </div>
        <div className="filtro-linha">
          <span className="filtro-rotulo">Ocasiões</span>
          <div className="chips" role="group" aria-label="Ocasiões">
            {OCASIOES.map((o) => (
              <button key={o} className="chip" aria-pressed={plano.ocasioes.includes(o)} onClick={() => alternarOcasiao(o)}>
                {o}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="row">
        <button className="btn" disabled={!plano.ocasioes.length} onClick={montar}>
          Montar a mala
        </button>
      </div>

      {!!plano.looks.length && (
        <>
          <div className="mala-resumo">
            <b>{naMala.length}</b>
            <span>
              {naMala.length === 1 ? "peça" : "peças"} para {plano.dias} {plano.dias === 1 ? "dia" : "dias"}
              {plano.looks.some((l) => !l) && " · alguns dias ficaram sem look"}
            </span>
            {!!naMala.length && (
              <small>
                {prontas} de {naMala.length} na mala
              </small>
            )}
          </div>

          <h2 className="sec">O que levar</h2>
          {CATEGORIAS.map((cat) => {
            const grupo = naMala.filter((p) => p.categoria === cat);
            if (!grupo.length) return null;
            return (
              <div key={cat} className="checklist">
                <h3>{ROTULO_CATEGORIA[cat]}</h3>
                {grupo.map((p) => {
                  const vezes = looks.filter((l) => l?.some((x) => x.id === p.id)).length;
                  return (
                    <label key={p.id} className={plano.marcadas.includes(p.id) ? "feito" : undefined}>
                      <input type="checkbox" checked={plano.marcadas.includes(p.id)} onChange={() => marcar(p.id)} />
                      <Thumb peca={p} />
                      <span>
                        {p.nome}
                        <small>
                          {vezes} {vezes === 1 ? "look" : "looks"}
                        </small>
                      </span>
                    </label>
                  );
                })}
              </div>
            );
          })}

          <h2 className="sec">Looks da viagem</h2>
          <div className="lookbook">
            {looks.map((ps, i) =>
              ps ? (
                <div key={i}>
                  <p className="dia-nome">
                    Dia {i + 1} <small>{dias[i]?.ocasiao}</small>
                  </p>
                  <CartaoLook pecas={ps}>{null}</CartaoLook>
                </div>
              ) : (
                <p key={i} className="note">
                  Dia {i + 1}: sem look para {dias[i]?.ocasiao.toLowerCase()} nesse clima.
                </p>
              ),
            )}
          </div>
        </>
      )}
      {!disponiveis.length && <p className="empty">Adicione peças ao closet para montar a mala.</p>}
    </section>
  );
}
