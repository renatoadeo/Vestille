"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { OCASIOES, type Desejo, type Ocasiao, type Peca, type PecaNoLook, type RegraUsuaria } from "@/lib/data";
import { CLIMAS, climaDoMes, explicarLook, gerarLooks, pecasDoLook, type Clima } from "@/lib/looks";
import { avaliar, bolsaAposentada, looksComPeca, looksComPecas, lugarDaPeca, pecasVetadas, type Look, type LugarDoPalco, type Palco } from "@/lib/motor";
import { assinaturaDe, GERACAO_IMAGEM_ATIVA } from "@/lib/provadorFoto";
import type { LookSalvo } from "@/lib/useAcervo";
import { Thumb } from "./Thumb";
import { FaixaClima } from "./Clima";
import { BotaoUseiHoje, type UsarHoje } from "./UseiHoje";
import { dataLocal, descreverPrevisao } from "@/lib/clima";
import type { ClimaReal } from "@/lib/useClima";
import type { Session } from "@supabase/supabase-js";
import { BotaoFotoBase, useProvadorFoto, VerEmMim, type Provador } from "./ProvadorFoto";

const LUGARES: { lugar: LugarDoPalco; rotulo: string }[] = [
  { lugar: "top", rotulo: "Cima ou vestido" },
  { lugar: "bot", rotulo: "Baixo" },
  { lugar: "bl", rotulo: "Blazer" },
  { lugar: "shoe", rotulo: "Sapato" },
  { lugar: "bag", rotulo: "Bolsa" },
];

const VITRINES: { titulo: string; filtro: (p: Peca) => boolean }[] = [
  { titulo: "Partes de cima e vestidos", filtro: (p) => p.tipo_slot === "top" || p.tipo_slot === "dress" },
  { titulo: "Partes de baixo", filtro: (p) => p.tipo_slot === "bot" },
  { titulo: "Blazers", filtro: (p) => p.tipo_slot === "bl" },
  { titulo: "Sapatos", filtro: (p) => p.tipo_slot === "shoe" },
  { titulo: "Bolsas", filtro: (p) => p.tipo_slot === "bag" && !bolsaAposentada(p) },
];

const palcoDoLook = (l: Look): Palco => ({ ...l.palco });

/** Foto real já salva da combinação (com ou sem a bolsa), sem gerar nada. */
function fotoSalva(provador: Provador | null, pecas: PecaNoLook[]): string | undefined {
  if (!provador) return undefined;
  const ids = pecas.map((p) => p.id);
  const semBolsa = pecas.filter((p) => p.tipo_slot !== "bag").map((p) => p.id);
  return provador.previas.get(assinaturaDe(ids)) ?? provador.previas.get(assinaturaDe(semBolsa));
}

/** Prévia do look: com a geração desligada, mostra só a foto já salva no acervo. */
function Previa({ provador, pecas, avisar }: { provador: Provador | null; pecas: PecaNoLook[]; avisar: (m: string) => void }) {
  if (!provador) return null;
  if (GERACAO_IMAGEM_ATIVA) return <VerEmMim provador={provador} pecas={pecas} avisar={avisar} />;
  const foto = fotoSalva(provador, pecas);
  if (!foto) return null;
  return (
    <div className="ver-em-mim">
      <figure className="previa">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={foto} alt={`Sua foto com ${pecas.map((p) => p.nome).join(", ")}`} />
        <figcaption>Foto salva · Provador Virtual</figcaption>
      </figure>
    </div>
  );
}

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
  clima,
  usadasHoje,
  usar,
  sessao,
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
  clima: ClimaReal;
  usadasHoje: Set<string>;
  usar: UsarHoje;
  /** Conta logada: liga o Provador Virtual com foto real. */
  sessao?: Session | null;
}) {
  const uso = { usadasHoje, usar, avisar };
  const provador = useProvadorFoto(sessao, avisar);
  const [palco, setPalco] = useState<Palco>({});
  const [ultima, setUltima] = useState<Peca | null>(null);
  const [ocasiao, setOcasiao] = useState<Ocasiao>("Trabalho");
  const [comPeca, setComPeca] = useState<Look[] | null>(null);
  /** Peças usadas no último "Looks com": uma ou várias. */
  const [base, setBase] = useState<Peca[]>([]);
  const porId = useMemo(() => new Map(pecas.map((p) => [p.id, p])), [pecas]);
  const pool = useMemo<PecaNoLook[]>(() => [...pecas, ...desejos.map((d) => ({ ...d, falta: true }))], [pecas, desejos]);

  const temFoto = (l: Look) => !!fotoSalva(provador, pecasDoLook(l));
  const mostrarComPeca = (p: Peca) => {
    setUltima(p);
    setBase([p]);
    const looks = looksComPeca(p, pecas, regras, 24);
    setComPeca([...looks.filter(temFoto), ...looks.filter((l) => !temFoto(l))].slice(0, 8));
  };
  /** "Looks com estas peças": 2 ou mais peças do palco ao mesmo tempo, as com foto salva primeiro. */
  const mostrarComPecas = (escolhidas: Peca[]) => {
    if (escolhidas.length < 2) return escolhidas[0] && mostrarComPeca(escolhidas[0]);
    setBase(escolhidas);
    setComPeca(looksComPecas(escolhidas, pecas, regras, 8, temFoto));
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
  const noPalco = [palco.top, palco.bot, palco.bl, sapato, palco.bag].filter(Boolean) as Peca[];
  const escolhidas = [palco.top, palco.bot, palco.bl, palco.shoe, palco.bag].filter(Boolean) as Peca[];
  const nomeBase = base.length > 1 ? "estas peças" : base[0]?.nome.toLowerCase() ?? "";

  return (
    <>
      <h1>Monte seu look</h1>
      <p className="lead">Toque nas peças para montar. O sapato indicado aparece junto; a bolsa é por sua conta.</p>
      {provador && GERACAO_IMAGEM_ATIVA && <BotaoFotoBase provador={provador} />}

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
            {veredito.nota && <p className="nota-sapato">{veredito.nota}</p>}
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
          {veredito.estado === "ok" && sapato && <BotaoUseiHoje pecas={noPalco} {...uso} />}
          {escolhidas.length >= 2 ? (
            <button className="btn small ghost" onClick={() => mostrarComPecas(escolhidas)}>
              Looks com estas {escolhidas.length} peças
            </button>
          ) : (
            ultima && (
              <button className="btn small ghost" onClick={() => mostrarComPeca(ultima)}>
                Looks com {ultima.nome.toLowerCase()}
              </button>
            )
          )}
          {!!noPalco.length && (
            <button className="btn small ghost" onClick={() => setPalco({})}>
              Limpar
            </button>
          )}
        </div>
        {veredito.estado === "ok" && sapato && <Previa provador={provador} pecas={noPalco} avisar={avisar} />}
      </div>
      </div>

      {comPeca && !!base.length && (
        <section aria-label={`Looks com ${nomeBase}`}>
          <h2 className="sec">Looks com {nomeBase}</h2>
          {comPeca.length ? (
            <div className="lookbook">
            {comPeca.map((l) => (
              <CartaoLook key={pecasDoLook(l).map((p) => p.id).join("-")} pecas={pecasDoLook(l)} texto={l.motivo} tags={l.ocasioes}>
                <button className="btn small" onClick={() => usarLook(l)}>
                  Usar no palco
                </button>
                <BotaoUseiHoje pecas={pecasDoLook(l)} {...uso} />
                <Previa provador={provador} pecas={pecasDoLook(l)} avisar={avisar} />
              </CartaoLook>
            ))}
            </div>
          ) : (
            <p className="note">Ainda não há looks válidos com {base.length > 1 ? "essas peças juntas" : "essa peça"}. Adicione mais roupas ou um sapato que combine.</p>
          )}
        </section>
      )}

      {VITRINES.map(({ titulo, filtro }) => {
        const lista = pecas.filter(filtro);
        if (!lista.length) return null;
        return <Vitrine key={titulo} titulo={titulo} lista={lista} palco={palco} vetadas={vetadas} alternar={alternar} />;
      })}

      <Sugestoes
        pool={pool}
        regras={regras}
        ocasiao={ocasiao}
        setOcasiao={setOcasiao}
        salvar={salvar}
        usar={usarLook}
        avisar={avisar}
        climaReal={clima}
        uso={uso}
        provador={provador}
      />

      <h2 className="sec">Looks salvos</h2>
      {salvos.length ? (
        <div className="lookbook">
        {salvos.map((l) => (
          <CartaoLook key={l.id} pecas={l.pecas.map((p) => ({ ...p, foto: porId.get(p.id)?.foto }))}>
            <BotaoUseiHoje pecas={l.pecas} {...uso} />
            <button className="btn small ghost" onClick={() => remover(l.id)}>
              Remover
            </button>
          </CartaoLook>
        ))}
        </div>
      ) : (
        <p className="note">Os looks que você salvar aparecem aqui.</p>
      )}
    </>
  );
}

/** Fileira de peças: no desktop tem setas laterais e "Ver todas", que abre a fileira em grade para nada ficar escondido à direita. */
function Vitrine({
  titulo,
  lista,
  palco,
  vetadas,
  alternar,
}: {
  titulo: string;
  lista: Peca[];
  palco: Palco;
  vetadas: Set<string>;
  alternar: (p: Peca) => void;
}) {
  const tira = useRef<HTMLDivElement>(null);
  const [todas, setTodas] = useState(false);
  const [pode, setPode] = useState({ esq: false, dir: false });

  const medir = () => {
    const el = tira.current;
    if (!el) return;
    setPode({ esq: el.scrollLeft > 2, dir: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
  };
  useEffect(() => {
    medir();
    addEventListener("resize", medir);
    return () => removeEventListener("resize", medir);
  }, [lista.length, todas]);

  const andar = (sentido: -1 | 1) => tira.current?.scrollBy({ left: sentido * tira.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section className="vitrine" aria-label={titulo}>
      <h2 className="sec">
        <span>{titulo}</span>
        <button type="button" className="link pequeno ver-todas" aria-pressed={todas} onClick={() => setTodas((v) => !v)}>
          {todas ? "Ver menos" : "Ver todas"}
        </button>
      </h2>
      <div className={`tira-wrap${todas ? " aberta" : ""}`}>
        <button type="button" className="tira-seta esq" aria-label={`${titulo}: anteriores`} disabled={!pode.esq} onClick={() => andar(-1)}>
          ←
        </button>
        <div className={`tira${todas ? " grade" : ""}`} ref={tira} onScroll={medir}>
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
        <button type="button" className="tira-seta dir" aria-label={`${titulo}: próximas`} disabled={!pode.dir} onClick={() => andar(1)}>
          →
        </button>
      </div>
    </section>
  );
}

const CHAVE_CLIMA = "vestille:clima";
const ehClima = (v: unknown): v is Clima => v === "calor" || v === "ameno" || v === "frio";

function Sugestoes({
  pool,
  regras,
  ocasiao,
  setOcasiao,
  salvar,
  usar,
  avisar,
  climaReal,
  uso,
  provador,
}: {
  pool: PecaNoLook[];
  regras: RegraUsuaria[];
  ocasiao: Ocasiao;
  setOcasiao: (o: Ocasiao) => void;
  salvar: (l: PecaNoLook[], o: Ocasiao) => void;
  usar: (l: Look) => void;
  avisar: (m: string) => void;
  climaReal: ClimaReal;
  uso: { usadasHoje: Set<string>; usar: UsarHoje; avisar: (m: string) => void };
  provador: Provador | null;
}) {
  const hoje = dataLocal();
  const previsaoHoje = climaReal.previsao?.find((p) => p.data === hoje);
  /** Escolha manual de hoje (vale só para o dia em que foi feita). Sem ela, manda a previsão real; sem previsão, o palpite pelo mês. */
  const [manual, setManual] = useState<Clima | null>(null);
  const clima: Clima = manual ?? previsaoHoje?.clima ?? climaDoMes();
  const [looks, setLooks] = useState<Look[]>([]);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(CHAVE_CLIMA) ?? "null") as { data?: string; clima?: unknown } | null;
      if (v?.data === hoje && ehClima(v.clima)) setManual(v.clima);
    } catch {}
  }, [hoje]);
  const setClima = (c: Clima) => {
    // Voltar ao clima da previsão desfaz a escolha manual
    const novo = previsaoHoje && c === previsaoHoje.clima ? null : c;
    setManual(novo);
    try {
      if (novo) localStorage.setItem(CHAVE_CLIMA, JSON.stringify({ data: hoje, clima: novo }));
      else localStorage.removeItem(CHAVE_CLIMA);
    } catch {}
  };
  const sortear = () => setLooks(gerarLooks(pool, ocasiao, regras, clima));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(sortear, [pool, ocasiao, regras, clima]);
  const rotuloClima = CLIMAS.find((c) => c.valor === clima)!.rotulo.toLowerCase();
  // Quando o look segue a previsão real, a explicação cita o tempo do dia.
  const notaDoTempo = previsaoHoje && clima === previsaoHoje.clima ? `Pensado para hoje: ${descreverPrevisao(previsaoHoje).toLowerCase()}.` : null;

  return (
    <section className="hoje" aria-label="O que vestir hoje?">
      <h2 className="sec">O que vestir hoje?</h2>
      <FaixaClima clima={climaReal} data={hoje} />
      <div className="filtro-hoje">
        <div className="filtro-linha">
          <span className="filtro-rotulo">Clima</span>
          <div className="chips" role="group" aria-label="Clima">
            {CLIMAS.map((c) => (
              <button key={c.valor} className="chip" aria-pressed={clima === c.valor} onClick={() => setClima(c.valor)}>
                {c.rotulo}
                {previsaoHoje?.clima === c.valor && <small className="chip-previsao"> · previsão</small>}
              </button>
            ))}
          </div>
        </div>
        <div className="filtro-linha">
          <span className="filtro-rotulo">Ocasião</span>
          <div className="chips" role="group" aria-label="Ocasião">
            {OCASIOES.map((o) => (
              <button key={o} className="chip" aria-pressed={ocasiao === o} onClick={() => setOcasiao(o)}>
                {o}
              </button>
            ))}
          </div>
        </div>
      </div>
      {looks.length ? (
        <div className="lookbook">
          {looks.map((l, i) => (
            <CartaoLook
              key={pecasDoLook(l).map((p) => p.id).join("-")}
              numero={i + 1}
              pecas={pecasDoLook(l)}
              texto={notaDoTempo ? `${explicarLook(l)} ${notaDoTempo}` : explicarLook(l)}
              tags={l.ocasioes}
            >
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
              <BotaoUseiHoje pecas={pecasDoLook(l)} {...uso} />
              <Previa provador={provador} pecas={pecasDoLook(l)} avisar={avisar} />
            </CartaoLook>
          ))}
        </div>
      ) : (
        <p className="empty">
          Nenhum look para {ocasiao.toLowerCase()} num dia de {rotuloClima} com as peças de agora. Experimente outro clima ou adicione mais roupas.
        </p>
      )}
      <div className="row">
        <button className="btn ghost" onClick={sortear}>
          Surpreenda-me
        </button>
      </div>
    </section>
  );
}

/** Posição de cada peça no flat-lay: blusa no alto, calça abaixo, terceira peça ao lado e sapato no canto inferior. */
function lugarNoFlatlay(p: PecaNoLook, comBlazer: boolean, comBaixo: boolean) {
  switch (p.tipo_slot) {
    case "dress":
      return comBlazer ? "fl-vestido" : "fl-vestido solo";
    case "top":
      return comBlazer ? "fl-cima" : comBaixo ? "fl-cima solo" : "fl-cima unico";
    case "bot":
      return comBlazer ? "fl-baixo" : "fl-baixo solo";
    case "bl":
      return "fl-terceira";
    case "bag":
      return "fl-bolsa";
    default:
      return "fl-sapato";
  }
}

export function CartaoLook({
  pecas,
  texto,
  tags,
  numero,
  children,
}: {
  pecas: PecaNoLook[];
  texto?: string;
  tags?: Ocasiao[];
  numero?: number;
  children: React.ReactNode;
}) {
  const comBlazer = pecas.some((p) => p.tipo_slot === "bl");
  const comBaixo = pecas.some((p) => p.tipo_slot === "bot");
  const comBolsa = pecas.some((p) => p.tipo_slot === "bag");
  return (
    <article className="look">
      <div className={`flatlay${comBolsa ? " com-bolsa" : ""}`} aria-label={pecas.map((p) => p.nome).join(", ")}>
        {numero && <span className="fl-numero">{String(numero).padStart(2, "0")}</span>}
        {pecas.map((p) => (
          <div key={p.id} className={`fl-peca ${lugarNoFlatlay(p, comBlazer, comBaixo)}`}>
            <Thumb peca={p}>{p.falta && <span className="missing">falta comprar</span>}</Thumb>
          </div>
        ))}
      </div>
      <p className="fl-legenda">{pecas.map((p) => p.nome).join(" · ")}</p>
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
    </article>
  );
}
