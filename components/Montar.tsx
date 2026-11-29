"use client";

import { useEffect, useMemo, useState } from "react";
import { OCASIOES, type Desejo, type Ocasiao, type Peca, type PecaNoLook, type RegraUsuaria } from "@/lib/data";
import { explicarLook, gerarLooks, pecasDoLook } from "@/lib/looks";
import { avaliar, looksComPeca, lugarDaPeca, pecasVetadas, type Look, type LugarDoPalco, type Palco } from "@/lib/motor";
import type { LookSalvo } from "@/lib/useAcervo";
import { Thumb } from "./Thumb";

const LUGARES: { lugar: LugarDoPalco; rotulo: string }[] = [
  { lugar: "top", rotulo: "Cima ou vestido" },
  { lugar: "bot", rotulo: "Baixo" },
  { lugar: "bl", rotulo: "Blazer" },
  { lugar: "shoe", rotulo: "Sapato" },
];

const VITRINES: { titulo: string; filtro: (p: Peca) => boolean }[] = [
  { titulo: "Partes de cima e vestidos", filtro: (p) => p.tipo_slot === "top" || p.tipo_slot === "dress" },
  { titulo: "Partes de baixo", filtro: (p) => p.tipo_slot === "bot" },
  { titulo: "Blazers", filtro: (p) => p.tipo_slot === "bl" },
  { titulo: "Sapatos", filtro: (p) => p.tipo_slot === "shoe" },
];

const palcoDoLook = (l: Look): Palco => ({ ...l.palco });

export function Montar({
  pecas,
  desejos,
  salvos,
  regras,
  foco,
  limparFoco,
  salvar,
  remover,
  avisar,
}: {
  pecas: Peca[];
  desejos: Desejo[];
  salvos: LookSalvo[];
  regras: RegraUsuaria[];
  /** Peça vinda do guarda-roupa ("Looks com esta peça"). */
  foco: Peca | null;
  limparFoco: () => void;
  salvar: (l: PecaNoLook[], o: Ocasiao) => void;
  remover: (id: string) => void;
  avisar: (m: string) => void;
}) {
  const [palco, setPalco] = useState<Palco>({});
  const [ultima, setUltima] = useState<Peca | null>(null);
  const [ocasiao, setOcasiao] = useState<Ocasiao>("Trabalho");
  const [comPeca, setComPeca] = useState<Look[] | null>(null);
  const porId = useMemo(() => new Map(pecas.map((p) => [p.id, p])), [pecas]);
  const pool = useMemo<PecaNoLook[]>(() => [...pecas, ...desejos.map((d) => ({ ...d, falta: true }))], [pecas, desejos]);

  const mostrarComPeca = (p: Peca) => {
    setUltima(p);
    setComPeca(looksComPeca(p, pecas, regras));
  };

  // Chegou do guarda-roupa com uma peça escolhida
  useEffect(() => {
    if (!foco) return;
    const lugar = lugarDaPeca(foco);
    setPalco({ [lugar]: foco });
    mostrarComPeca(foco);
    limparFoco();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foco]);

  const veredito = useMemo(() => avaliar(palco, pecas, regras), [palco, pecas, regras]);
  const vetadas = useMemo(() => pecasVetadas(palco, pecas), [palco, pecas]);
  const vestido = palco.top?.tipo_slot === "dress";

  const alternar = (p: Peca) => {
    const lugar = lugarDaPeca(p);
    setUltima(p);
    setComPeca(null);
    setPalco((atual) => {
      if (atual[lugar]?.id === p.id) return { ...atual, [lugar]: null };
      const novo: Palco = { ...atual, [lugar]: p };
      if (p.tipo_slot === "dress") novo.bot = null;
      if (lugar === "bot" && atual.top?.tipo_slot === "dress") novo.top = null;
      return novo;
    });
  };

  const usarLook = (l: Look) => {
    setPalco(palcoDoLook(l));
    setComPeca(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Sapato é obrigatório: se a pessoa ainda não escolheu, o indicado entra no palco como sugestão.
  const sugerido = !palco.shoe && veredito.estado === "ok" ? veredito.sapatos[0] : undefined;
  const sapato = palco.shoe ?? sugerido;
  const noPalco = [palco.top, palco.bot, palco.bl, sapato].filter(Boolean) as Peca[];

  return (
    <>
      <h1>Monte seu look</h1>
      <p className="lead">Toque nas peças para montar. O sapato indicado aparece junto.</p>

      <div className="estudio">
        <div className="palco" aria-label="Palco do look">
        {LUGARES.map(({ lugar, rotulo }) => {
          const p = lugar === "shoe" ? sapato : palco[lugar];
          const eSugestao = lugar === "shoe" && !!sugerido;
          const bloqueado = lugar === "bot" && vestido;
          return (
            <button
              key={lugar}
              className={`slot${eSugestao ? " sugerido" : ""}`}
              disabled={bloqueado || !p}
              onClick={() => p && (eSugestao ? setPalco((a) => ({ ...a, shoe: p })) : alternar(p))}
              aria-label={p ? (eSugestao ? `Usar ${p.nome}` : `Tirar ${p.nome}`) : rotulo}
            >
              {p ? (
                <Thumb peca={p}>
                  {eSugestao ? <span className="missing">sugerido</span> : <span className="tirar" aria-hidden="true">×</span>}
                </Thumb>
              ) : (
                <span className="vazio">{bloqueado ? "Vestido" : rotulo}</span>
              )}
            </button>
          );
        })}
      </div>

      <div className={`veredito ${veredito.estado}`} role="status">
        {veredito.estado === "incompleto" ? (
          <p>{veredito.motivo}</p>
        ) : (
          <>
            <b>{veredito.estado === "ok" ? "Combina" : "Evite"}</b>
            <p>{veredito.motivo}</p>
            {veredito.estado === "ok" && !veredito.ocasioes.length && (
              <p className="note">As peças combinam, mas não têm uma ocasião em comum no seu cadastro.</p>
            )}
            {!!veredito.ocasioes.length && (
              <div className="tags">
                {veredito.ocasioes.map((o) => (
                  <span key={o} className="tag">
                    {o}
                  </span>
                ))}
              </div>
            )}
            {veredito.estado === "ok" && !!veredito.sapatos.length && (
              <div className="sapatos">
                <span>Sapatos indicados</span>
                <div className="tira">
                  {veredito.sapatos.map((s) => (
                    <button
                      key={s.id}
                      className="mini"
                      aria-pressed={sapato?.id === s.id}
                      onClick={() => setPalco((a) => ({ ...a, shoe: s }))}
                    >
                      <Thumb peca={s} />
                      <span>{s.nome}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
        <div className="row">
          {veredito.estado === "ok" && sapato && (
            <button
              className="btn small"
              onClick={() => {
                salvar(noPalco, veredito.ocasioes[0] ?? ocasiao);
                avisar("Look salvo");
              }}
            >
              Salvar look
            </button>
          )}
          {ultima && (
            <button className="btn small ghost" onClick={() => mostrarComPeca(ultima)}>
              Looks com {ultima.nome.toLowerCase()}
            </button>
          )}
          {!!noPalco.length && (
            <button className="btn small ghost" onClick={() => setPalco({})}>
              Limpar
            </button>
          )}
        </div>
      </div>
      </div>

      {comPeca && ultima && (
        <section aria-label={`Looks com ${ultima.nome}`}>
          <h2 className="sec">Looks com {ultima.nome.toLowerCase()}</h2>
          {comPeca.length ? (
            comPeca.map((l) => (
              <CartaoLook key={pecasDoLook(l).map((p) => p.id).join("-")} pecas={pecasDoLook(l)} texto={l.motivo} tags={l.ocasioes}>
                <button className="btn small" onClick={() => usarLook(l)}>
                  Usar no palco
                </button>
              </CartaoLook>
            ))
          ) : (
            <p className="note">Ainda não há looks válidos com essa peça. Adicione mais roupas ou um sapato que combine.</p>
          )}
        </section>
      )}

      {VITRINES.map(({ titulo, filtro }) => {
        const lista = pecas.filter(filtro);
        if (!lista.length) return null;
        return (
          <section key={titulo} className="vitrine" aria-label={titulo}>
            <h2 className="sec">{titulo}</h2>
            <div className="tira">
              {lista.map((p) => {
                const escolhida = palco[lugarDaPeca(p)]?.id === p.id;
                return (
                  <button
                    key={p.id}
                    className={`mini${vetadas.has(p.id) ? " vetada" : ""}`}
                    aria-pressed={escolhida}
                    onClick={() => alternar(p)}
                    title={vetadas.has(p.id) ? "Não combina com o que está no palco" : undefined}
                  >
                    <Thumb peca={p}>{p.status === "a caminho" && <span className="missing">a caminho</span>}</Thumb>
                    <span>{p.nome}</span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}

      <Sugestoes pool={pool} regras={regras} ocasiao={ocasiao} setOcasiao={setOcasiao} salvar={salvar} usar={usarLook} avisar={avisar} />

      <h2 className="sec">Looks salvos</h2>
      {salvos.length ? (
        salvos.map((l) => (
          <CartaoLook key={l.id} pecas={l.pecas.map((p) => ({ ...p, foto: porId.get(p.id)?.foto }))}>
            <button className="btn small ghost" onClick={() => remover(l.id)}>
              Remover
            </button>
          </CartaoLook>
        ))
      ) : (
        <p className="note">Os looks que você salvar aparecem aqui.</p>
      )}
    </>
  );
}

function Sugestoes({
  pool,
  regras,
  ocasiao,
  setOcasiao,
  salvar,
  usar,
  avisar,
}: {
  pool: PecaNoLook[];
  regras: RegraUsuaria[];
  ocasiao: Ocasiao;
  setOcasiao: (o: Ocasiao) => void;
  salvar: (l: PecaNoLook[], o: Ocasiao) => void;
  usar: (l: Look) => void;
  avisar: (m: string) => void;
}) {
  const [looks, setLooks] = useState<Look[]>([]);
  useEffect(() => setLooks(gerarLooks(pool, ocasiao, regras)), [pool, ocasiao, regras]);
  return (
    <section aria-label="Sugestões por ocasião">
      <h2 className="sec">Sugestões por ocasião</h2>
      <div className="chips" role="group" aria-label="Ocasião">
        {OCASIOES.map((o) => (
          <button key={o} className="chip" aria-pressed={ocasiao === o} onClick={() => setOcasiao(o)}>
            {o}
          </button>
        ))}
      </div>
      {looks.length ? (
        looks.map((l, i) => (
          <CartaoLook key={pecasDoLook(l).map((p) => p.id).join("-")} pecas={pecasDoLook(l)} texto={explicarLook(l)} tags={l.ocasioes}>
            <button
              className="btn small"
              onClick={() => {
                salvar(pecasDoLook(l), ocasiao);
                avisar("Look salvo");
                setLooks((ls) => ls.filter((_, k) => k !== i));
              }}
            >
              Salvar look
            </button>
            <button className="btn small ghost" onClick={() => usar(l)}>
              Usar no palco
            </button>
          </CartaoLook>
        ))
      ) : (
        <p className="empty">Faltam peças para montar um look nessa ocasião. Adicione mais roupas.</p>
      )}
      <div className="row">
        <button className="btn ghost" onClick={() => setLooks(gerarLooks(pool, ocasiao, regras))}>
          Surpreenda-me
        </button>
      </div>
    </section>
  );
}

export function CartaoLook({
  pecas,
  texto,
  tags,
  children,
}: {
  pecas: PecaNoLook[];
  texto?: string;
  tags?: Ocasiao[];
  children: React.ReactNode;
}) {
  return (
    <div className="look">
      <div className="collage">
        {pecas.map((p) => (
          <Thumb key={p.id} peca={p}>
            {p.falta && <span className="missing">falta comprar</span>}
          </Thumb>
        ))}
      </div>
      {texto && <p className="why">{texto}</p>}
      {!!tags?.length && (
        <div className="tags">
          {tags.map((t) => (
            <span key={t} className="tag">
              {t}
            </span>
          ))}
        </div>
      )}
      <div className="row">
        {children}
        {pecas.some((p) => p.falta) && (
          <a className="btn small ghost" href="#desejos">
            Ver onde comprar
          </a>
        )}
      </div>
    </div>
  );
}
