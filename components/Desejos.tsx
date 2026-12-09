"use client";

/* Lista de desejos / Provador de compras.
   A pessoa junta aqui as peças que pensa em comprar na Shopee, Shein ou Mercado Livre, de três jeitos:
   - print do carrinho ou da vitrine: a IA acha cada produto e a miniatura é recortada pela caixa (bounding box);
   - link do produto: o servidor lê a foto, o título e o preço da página (com plano B se a loja bloquear);
   - descrição rápida: igual à lista escrita do cadastro.
   Para cada desejo, o motor cruza com o closet: looks novos, 3 combinações prontas e alerta de peça repetida.
   Com conta, a IA (Gemini) escreve um parecer curto. "Mover para o closet" transfere a peça quando ela comprar. */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  LOJAS,
  lojaDoLink,
  lojaUrl,
  nomeDaPeca,
  ROTULO_CATEGORIA,
  type Desejo,
  type Loja,
  type NovaPeca,
  type Peca,
  type RegraUsuaria,
} from "@/lib/data";
import { caixaValida } from "@/lib/caixas";
import { abrirImagem, ACEITOS, ehImagem, recortarCaixa } from "@/lib/imagem";
import { prepararRecorte, removerFundo } from "@/lib/recorte";
import { reduzir } from "@/lib/fotoReal";
import { expandir, lerItem, lerListaLocal, pecaRapida } from "@/lib/cadastroRapido";
import { extrairLink, tituloDoEndereco } from "@/lib/link";
import { gerarLinkAfiliado } from "@/lib/afiliados";
import { analisarDesejo, resumoDaAnalise, ROTULO_VEREDITO, type Analise, type Veredito } from "@/lib/provador";
import { pecasDoLook } from "@/lib/looks";
import { CartaoRascunho, lerComIA, novaChave, type Rascunho } from "./Adicionar";
import { Thumb } from "./Thumb";

type Entrada = "print" | "link" | "descricao";

interface RascunhoDesejo extends Rascunho {
  loja: Loja;
  preco: string;
  url?: string;
}

interface Item {
  id: string;
  origem: Entrada;
  nome: string;
  etapa: "lendo" | "recortando" | "pronto" | "erro";
  aviso?: string;
  pecas: RascunhoDesejo[];
}

const ROTULO_ENTRADA: Record<Entrada, string> = { print: "Print", link: "Link", descricao: "Descrição" };

async function postar<T>(caminho: string, corpo: unknown, token: string): Promise<(T & { erro?: undefined }) | { erro: string; status: number }> {
  try {
    const r = await fetch(caminho, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(corpo),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { erro: j.erro ?? "O servidor não respondeu.", status: r.status };
    return j as T & { erro?: undefined };
  } catch {
    return { erro: "Sem conexão agora.", status: 0 };
  }
}

/** Foto pronta para o cartão: sem fundo quando o fundo era limpo (foto de catálogo), senão o recorte original. */
async function fotosDoProduto(img: HTMLImageElement, foco?: Parameters<typeof removerFundo>[1]) {
  const original = reduzir(img, 700, 0.85);
  const r = await removerFundo(img, foco).catch(() => null);
  return { foto: r?.metodo === "fundo limpo" ? r.dataUrl : original, fotos: { original, recorte: r?.dataUrl } };
}

/** Peça a partir só de um título (link bloqueado ou sem conta): leitura por palavras-chave. */
function pecaDoTitulo(titulo: string): NovaPeca {
  const lida = lerItem(titulo);
  const nome = titulo.length > 48 ? `${titulo.slice(0, 46).trim()}…` : titulo;
  return lida ? { ...lida.peca, nome } : pecaRapida(nome || "Peça desejada", "parte de cima", "blusa", "preto");
}

export function Desejos({
  desejos,
  pecas,
  regras,
  token,
  entrar,
  salvar,
  remover,
  mover,
}: {
  desejos: Desejo[];
  pecas: Peca[];
  regras: RegraUsuaria[];
  token?: string;
  entrar: () => void;
  salvar: (d: Omit<Desejo, "id">[]) => void;
  remover: (d: Desejo) => void;
  mover: (d: Desejo) => Promise<boolean>;
}) {
  const [entrada, setEntrada] = useState<Entrada>("print");
  const [fila, setFila] = useState<Item[]>([]);
  const [link, setLink] = useState("");
  const [texto, setTexto] = useState("");
  const corrente = useRef(Promise.resolve());

  useEffect(() => prepararRecorte(), []);

  const atualizar = (id: string, m: Partial<Item> | ((i: Item) => Partial<Item>)) =>
    setFila((f) => f.map((i) => (i.id === id ? { ...i, ...(typeof m === "function" ? m(i) : m) } : i)));
  const novo = (origem: Entrada, nome: string): Item => {
    const item: Item = { id: novaChave(), origem, nome, etapa: "lendo", pecas: [] };
    setFila((f) => [...f, item]);
    return item;
  };
  /** Um trabalho pesado por vez (IA e recorte). */
  const naFila = (tarefa: () => Promise<void>) => {
    corrente.current = corrente.current.then(tarefa).catch(() => {});
  };

  /* ---------- a) Print do carrinho ou da vitrine ---------- */
  const lerPrints = (arquivos: File[]) => {
    for (const arquivo of arquivos.filter(ehImagem)) {
      const item = novo("print", arquivo.name && arquivo.name !== "image.png" ? arquivo.name : "print colado");
      naFila(() => lerPrint(item, arquivo));
    }
  };

  async function lerPrint(item: Item, arquivo: File) {
    if (!token) {
      atualizar(item.id, { etapa: "erro", aviso: "Entre na sua conta para ler prints automaticamente. Sem conta, use o link ou a descrição." });
      return;
    }
    let img: HTMLImageElement;
    try {
      img = await abrirImagem(arquivo);
    } catch {
      atualizar(item.id, { etapa: "erro", aviso: "Não consegui abrir este arquivo. Tente JPG, PNG ou HEIC." });
      return;
    }
    try {
      const r = await postar<{ pecas: (NovaPeca & { caixa?: number[]; preco?: string })[]; loja: Loja }>(
        "/api/analisar",
        { modo: "carrinho", imagem: reduzir(img, 1600, 0.85) },
        token,
      );
      if (r.erro !== undefined) return atualizar(item.id, { etapa: "erro", aviso: r.erro });
      if (!r.pecas.length) return atualizar(item.id, { etapa: "erro", aviso: "Não encontrei roupas ou sapatos neste print." });
      atualizar(item.id, { etapa: "recortando", aviso: `${r.pecas.length} ${r.pecas.length === 1 ? "peça" : "peças"} encontradas` });
      const feitas: RascunhoDesejo[] = [];
      for (const { caixa, preco, ...p } of r.pecas) {
        let fotos: Pick<Rascunho, "foto" | "fotos"> = {};
        if (caixaValida(caixa)) {
          const trecho = await recortarCaixa(img, caixa, 0.03).catch(() => null);
          if (trecho) {
            try {
              fotos = await fotosDoProduto(trecho.img, trecho.foco);
            } finally {
              URL.revokeObjectURL(trecho.img.src);
            }
          }
        }
        feitas.push({ ...p, ...fotos, chave: novaChave(), loja: r.loja, preco: preco ?? "" });
      }
      atualizar(item.id, { etapa: "pronto", pecas: feitas, aviso: undefined });
    } finally {
      URL.revokeObjectURL(img.src);
    }
  }

  /* ---------- b) Link do produto ---------- */
  const lerLink = (bruto: string) => {
    const url = extrairLink(bruto);
    if (!url) return;
    setLink("");
    const item = novo("link", url.replace(/^https?:\/\/(www\.)?/, ""));
    naFila(() => buscarLink(item, url));
  };

  async function buscarLink(item: Item, url: string) {
    const loja = lojaDoLink(url);
    // Sem conta: só o nome que está no próprio link
    if (!token) {
      const titulo = tituloDoEndereco(url);
      if (!titulo) return atualizar(item.id, { etapa: "erro", aviso: "Este link não traz o nome da peça. Entre na sua conta para buscar foto e preço." });
      return atualizar(item.id, {
        etapa: "pronto",
        pecas: [{ ...pecaDoTitulo(titulo), chave: novaChave(), loja, preco: "", url, aviso: "Sem conta, li só o nome que está no link. Entre para trazer foto e preço." }],
      });
    }
    const r = await postar<{ titulo: string; preco: string; loja: Loja; url: string; imagem: string | null; peca: NovaPeca | null; roupa: boolean; aviso?: string }>(
      "/api/produto",
      { url },
      token,
    );
    if (r.erro !== undefined) {
      // A loja bloqueou: o nome ainda pode estar no endereço
      const titulo = tituloDoEndereco(url);
      if (!titulo) return atualizar(item.id, { etapa: "erro", aviso: r.erro });
      return atualizar(item.id, {
        etapa: "pronto",
        pecas: [{ ...pecaDoTitulo(titulo), chave: novaChave(), loja, preco: "", url, aviso: "A loja não deixou ler a página: o nome veio do link. Confira os dados." }],
      });
    }
    let fotos: Pick<Rascunho, "foto" | "fotos"> = {};
    if (r.imagem) {
      atualizar(item.id, { etapa: "recortando" });
      try {
        const blob = await (await fetch(r.imagem)).blob();
        const img = await abrirImagem(new File([blob], "produto", { type: blob.type }));
        try {
          fotos = await fotosDoProduto(img);
        } finally {
          URL.revokeObjectURL(img.src);
        }
      } catch {}
    }
    const base = r.peca ?? pecaDoTitulo(r.titulo);
    const aviso = [!r.roupa && "A leitura indica que isto não é roupa nem sapato.", r.aviso].filter(Boolean).join(" ") || undefined;
    atualizar(item.id, { etapa: "pronto", pecas: [{ ...base, ...fotos, chave: novaChave(), loja: r.loja, preco: r.preco, url: r.url, aviso }] });
  }

  /* ---------- c) Descrição rápida ---------- */
  async function lerDescricao() {
    const t = texto.trim();
    if (!t) return;
    setTexto("");
    const item = novo("descricao", t.length > 60 ? `${t.slice(0, 57)}…` : t);
    // Preço e loja saem do texto antes da leitura (a vírgula do preço separaria a peça em duas)
    const preco = /R\$\s?\d[\d.]*(,\d{2})?/i.exec(t)?.[0] ?? "";
    const loja = (LOJAS.find((l) => l !== "Outra loja" && t.toLowerCase().includes(l.toLowerCase())) ?? "Outra loja") as Loja;
    const limpo = t
      .replace(/R\$\s?\d[\d.]*(,\d{2})?/gi, "")
      .replace(/\b(d[aoe]s?|na|no|em)\s+(shopee|shein|mercado livre)\b/gi, "")
      .replace(/\b(shopee|shein|mercado livre)\b/gi, "")
      .replace(/\s*,\s*(,\s*)+/g, ", ")
      .replace(/\s{2,}/g, " ")
      .replace(/^[\s,]+|[\s,]+$/g, "");
    const ia = token ? await lerComIA("lista", t, token) : null;
    let lidas: NovaPeca[];
    let aviso: string | undefined;
    if (ia && !("erro" in ia) && ia.pecas.length) lidas = ia.pecas.map(({ caixa: _c, principal: _p, ...p }) => p);
    else {
      const local = lerListaLocal(limpo);
      lidas = expandir(local.itens);
      if (ia && "erro" in ia) aviso = `${ia.erro} Li pelo modo simples; confira.`;
    }
    if (!lidas.length) {
      setTexto(t);
      return atualizar(item.id, { etapa: "erro", aviso: "Não reconheci nenhuma roupa ou sapato. Tente algo como “vestido midi verde”." });
    }
    atualizar(item.id, { etapa: "pronto", aviso, pecas: lidas.map((p) => ({ ...p, chave: novaChave(), loja, preco })) });
  }

  /* ---------- Colar (Ctrl+V) e arrastar ---------- */
  const ref = useRef({ lerPrints, lerLink, setEntrada });
  ref.current = { lerPrints, lerLink, setEntrada };
  useEffect(() => {
    const colar = (e: ClipboardEvent) => {
      const imagens = [...(e.clipboardData?.items ?? [])]
        .filter((i) => i.kind === "file")
        .map((i) => i.getAsFile())
        .filter((f): f is File => !!f && ehImagem(f));
      if (imagens.length) {
        e.preventDefault();
        ref.current.setEntrada("print");
        ref.current.lerPrints(imagens);
        return;
      }
      // Link colado fora de um campo de texto vai direto para a busca
      const alvo = e.target as HTMLElement | null;
      if (alvo?.closest("input, textarea")) return;
      const t = e.clipboardData?.getData("text") ?? "";
      if (extrairLink(t)) {
        e.preventDefault();
        ref.current.setEntrada("link");
        ref.current.lerLink(t);
      }
    };
    const sobre = (e: DragEvent) => {
      if ([...(e.dataTransfer?.types ?? [])].includes("Files")) e.preventDefault();
    };
    const soltar = (e: DragEvent) => {
      if (!e.dataTransfer?.files.length) return;
      e.preventDefault();
      ref.current.setEntrada("print");
      ref.current.lerPrints([...e.dataTransfer.files]);
    };
    addEventListener("paste", colar);
    addEventListener("dragover", sobre);
    addEventListener("drop", soltar);
    return () => {
      removeEventListener("paste", colar);
      removeEventListener("dragover", sobre);
      removeEventListener("drop", soltar);
    };
  }, []);

  const mudarPeca = (itemId: string, chave: string, c: Partial<RascunhoDesejo>) =>
    atualizar(itemId, (i) => ({ pecas: i.pecas.map((p) => (p.chave === chave ? { ...p, ...c } : p)) }));
  const tirarPeca = (itemId: string, chave: string) =>
    setFila((f) => f.map((i) => (i.id === itemId ? { ...i, pecas: i.pecas.filter((p) => p.chave !== chave) } : i)).filter((i) => i.etapa !== "pronto" || i.pecas.length));
  const prontas = fila.filter((i) => i.etapa === "pronto").flatMap((i) => i.pecas);
  const pendentes = fila.filter((i) => i.etapa === "lendo" || i.etapa === "recortando").length;
  const salvarTudo = () => {
    salvar(prontas.map(({ chave: _c, fotos: _f, aviso: _a, ...p }) => ({ ...p, nome: nomeDaPeca(p), status: "no guarda-roupa" })));
    setFila([]);
  };

  return (
    <>
      <h1>Desejos</h1>
      <p className="lead">Seu provador de compras. Antes de fechar o carrinho, veja se cada peça conversa com o que já está no seu closet.</p>

      <nav className="subabas entrada-abas" aria-label="Como adicionar um desejo">
        {(["print", "link", "descricao"] as const).map((e) => (
          <button key={e} type="button" aria-current={entrada === e ? "page" : undefined} onClick={() => setEntrada(e)}>
            {e === "print" ? "Print do carrinho" : e === "link" ? "Colar link" : "Descrever"}
          </button>
        ))}
      </nav>

      {entrada === "print" && (
        <div className="desejo-entrada">
          <label className="drop" htmlFor="print-desejo">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round" aria-hidden>
              <path d="M3 4h2l2.2 10.5h11L20 7H6.2" />
              <circle cx="9" cy="19" r="1.3" />
              <circle cx="17" cy="19" r="1.3" />
            </svg>
            <b>Print do carrinho ou da loja</b>
            <p>Shein, Shopee, Mercado Livre… Cada peça do print vira uma miniatura recortada.</p>
            <span className="btn">Escolher print</span>
          </label>
          <input id="print-desejo" type="file" accept={ACEITOS} multiple hidden onChange={(e) => (lerPrints([...(e.target.files ?? [])]), (e.target.value = ""))} />
          <p className="note centro so-desktop">Ou cole o print aqui com Ctrl+V, ou arraste a imagem para esta tela.</p>
          {!token && (
            <p className="faixa">
              A leitura de prints é só para quem tem conta.{" "}
              <button className="link" onClick={entrar}>
                Entre
              </button>{" "}
              ou use o link e a descrição.
            </p>
          )}
        </div>
      )}

      {entrada === "link" && (
        <form
          className="desejo-entrada link-campo"
          onSubmit={(e) => {
            e.preventDefault();
            lerLink(link);
          }}
        >
          <label className="f">
            Link do produto
            <input
              type="text"
              inputMode="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://shopee.com.br/…"
              autoComplete="off"
            />
          </label>
          <button className="btn" type="submit" disabled={!extrairLink(link)}>
            Buscar peça
          </button>
          <p className="note">
            No app da loja, toque em Compartilhar → Copiar link e cole aqui. A foto, o nome e o preço vêm sozinhos.
            {!token && " Sem conta, só o nome que está no link."}
          </p>
        </form>
      )}

      {entrada === "descricao" && (
        <div className="desejo-entrada lista">
          <label className="lista-campo">
            <span>O que você quer comprar</span>
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Vestido midi verde-oliva da Shein, R$ 89,90"
              rows={3}
              maxLength={1000}
              onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && lerDescricao()}
            />
          </label>
          <div className="row">
            <button className="btn" onClick={lerDescricao} disabled={!texto.trim()}>
              Adicionar à lista
            </button>
          </div>
        </div>
      )}

      {!!fila.length && (
        <section className="fila" aria-label="Peças lidas">
          <h2 className="sec">{pendentes ? `Lendo ${pendentes} ${pendentes === 1 ? "item" : "itens"}` : "Confira antes de salvar"}</h2>
          {fila.map((item) =>
            item.etapa === "pronto" ? (
              <div key={item.id} className="fila-grupo">
                {item.pecas.map((p) => (
                  <CartaoRascunho
                    key={p.chave}
                    peca={p}
                    aviso={p.aviso ?? item.aviso}
                    semSituacao
                    mudar={(c) => mudarPeca(item.id, p.chave, c as Partial<RascunhoDesejo>)}
                    tirar={() => tirarPeca(item.id, p.chave)}
                  >
                    <div className="form compacto desejo-loja">
                      <label className="f">
                        Loja
                        <select value={p.loja} onChange={(e) => mudarPeca(item.id, p.chave, { loja: e.target.value as Loja })}>
                          {LOJAS.map((l) => (
                            <option key={l}>{l}</option>
                          ))}
                        </select>
                      </label>
                      <label className="f">
                        Preço
                        <input type="text" value={p.preco} placeholder="R$ 0,00" onChange={(e) => mudarPeca(item.id, p.chave, { preco: e.target.value })} />
                      </label>
                    </div>
                  </CartaoRascunho>
                ))}
              </div>
            ) : (
              <div key={item.id} className={`fila-item ${item.etapa === "erro" ? "erro" : ""}`}>
                <span className="fila-tipo">{ROTULO_ENTRADA[item.origem]}</span>
                <span className="fila-nome">{item.nome}</span>
                <span className="fila-etapa">
                  {item.etapa !== "erro" && <span className="dot" />}
                  {item.etapa === "erro" ? item.aviso : item.etapa === "lendo" ? "lendo" : (item.aviso ?? "recortando")}
                </span>
                {item.etapa === "erro" && (
                  <button className="tirar-item" aria-label="Tirar da fila" onClick={() => setFila((f) => f.filter((i) => i.id !== item.id))}>
                    ×
                  </button>
                )}
              </div>
            ),
          )}
          {!!prontas.length && (
            <div className="row salvar-tudo">
              <button className="btn" onClick={salvarTudo} disabled={!!pendentes}>
                Salvar {prontas.length} na lista
              </button>
              <button className="btn ghost" onClick={() => setFila([])}>
                Descartar
              </button>
            </div>
          )}
        </section>
      )}

      <Provador desejos={desejos} pecas={pecas} regras={regras} token={token} remover={remover} mover={mover} />
      <p className="note nota-afiliados">
        Curadoria independente: podemos receber comissão por compras realizadas nos links das lojas, sem custo adicional para você.
      </p>
    </>
  );
}

/* ---------------- Provador: análise de cada desejo ---------------- */

interface Parecer {
  chave: string;
  parecer: string;
  similares: string[];
  veredito?: Veredito;
}

const CHAVE_PARECERES = "vestille-provador";

function lerPareceres(): Record<string, Parecer> {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_PARECERES) ?? "{}");
  } catch {
    return {};
  }
}

function Provador({
  desejos,
  pecas,
  regras,
  token,
  remover,
  mover,
}: {
  desejos: Desejo[];
  pecas: Peca[];
  regras: RegraUsuaria[];
  token?: string;
  remover: (d: Desejo) => void;
  mover: (d: Desejo) => Promise<boolean>;
}) {
  const analises = useMemo(() => new Map(desejos.map((d) => [d.id, analisarDesejo(d, pecas, regras)])), [desejos, pecas, regras]);
  // Assinatura do closet: se ela mudar (peça nova, removida), o parecer da IA é refeito
  const assinatura = useMemo(() => `${pecas.length}:${pecas.map((p) => p.id.slice(0, 4)).join("").slice(0, 400)}`, [pecas]);
  const [pareceres, setPareceres] = useState<Record<string, Parecer>>({});
  const [pedindo, setPedindo] = useState<string | null>(null);
  const parou = useRef(false);

  useEffect(() => setPareceres(lerPareceres()), []);

  // Pede o parecer da IA para um desejo por vez (só com conta)
  useEffect(() => {
    if (!token || pedindo || parou.current) return;
    const d = desejos.find((x) => pareceres[x.id]?.chave !== `${assinatura}|${x.nome}|${x.cor}`);
    if (!d) return;
    const a = analises.get(d.id)!;
    const chave = `${assinatura}|${d.nome}|${d.cor}`;
    setPedindo(d.id);
    const resumo = (p: Peca) => ({ id: p.id, nome: p.nome, categoria: p.categoria, subcategoria: p.subcategoria, cor: p.cor, padrao: p.padrao });
    fetch("/api/provador", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        desejo: { ...resumo(d), preco: d.preco },
        closet: pecas.map(resumo),
        novos: a.novos,
        combinam: a.combinam,
        parecidas: a.parecidas.map((x) => x.peca.id),
      }),
    })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!r.ok) {
          // Cota da IA ou IA desligada: para de pedir nesta visita e fica com o resumo do motor
          parou.current = true;
          return;
        }
        setPareceres((atual) => {
          const novo = { ...atual, [d.id]: { chave, parecer: j.parecer ?? "", similares: j.similares ?? [], veredito: j.veredito } };
          try {
            localStorage.setItem(CHAVE_PARECERES, JSON.stringify(novo));
          } catch {}
          return novo;
        });
      })
      .catch(() => (parou.current = true))
      .finally(() => setPedindo(null));
  }, [token, pedindo, desejos, pareceres, assinatura, analises, pecas]);

  const total = desejos.length;
  return (
    <section className="provador" aria-label="Sua lista de desejos">
      <h2 className="sec">
        Sua lista {total ? `· ${total} ${total === 1 ? "peça" : "peças"}` : ""}
      </h2>
      {!total && <p className="empty">Nada por aqui ainda. Mande o print do carrinho, cole um link ou descreva a peça.</p>}
      {desejos.map((d) => (
        <CartaoDesejo
          key={d.id}
          desejo={d}
          analise={analises.get(d.id)!}
          pecas={pecas}
          parecer={pareceres[d.id]?.chave === `${assinatura}|${d.nome}|${d.cor}` ? pareceres[d.id] : undefined}
          pensando={pedindo === d.id}
          remover={() => remover(d)}
          mover={() => mover(d)}
        />
      ))}
      {!!total && <p className="note">Os looks são montados pelo motor de regras do Vestille com as peças do seu closet. O parecer escrito é a nota de curadoria.</p>}
    </section>
  );
}

function CartaoDesejo({
  desejo: d,
  analise: a,
  pecas,
  parecer,
  pensando,
  remover,
  mover,
}: {
  desejo: Desejo;
  analise: Analise;
  pecas: Peca[];
  parecer?: Parecer;
  pensando: boolean;
  remover: () => void;
  mover: () => Promise<boolean>;
}) {
  const [movendo, setMovendo] = useState(false);
  // Parecidas: as do motor mais as que a IA apontou
  const doMotor = new Set(a.parecidas.map((x) => x.peca.id));
  const daIA = (parecer?.similares ?? []).filter((id) => !doMotor.has(id)).flatMap((id) => pecas.filter((p) => p.id === id));
  const parecidas = [...a.parecidas.map((x) => x.peca), ...daIA].slice(0, 3);
  const veredito: Veredito = parecer?.veredito === "você já tem" && parecidas.length ? "você já tem" : a.veredito;
  const alerta = veredito === "você já tem" || veredito === "não combina";
  const texto = parecer?.parecer || resumoDaAnalise(a, d);
  return (
    <article className="desejo">
      <div className="desejo-topo">
        <div className="desejo-foto">
          <Thumb peca={d} />
        </div>
        <div className="desejo-info">
          <span className="store">
            {d.loja}
            {d.preco && <span className="price"> · {d.preco}</span>}
          </span>
          <b>{d.nome}</b>
          <span className="meta">
            {ROTULO_CATEGORIA[d.categoria]} · {d.cor}
            {d.padrao !== "liso" && ` ${d.padrao}`}
          </span>
        </div>
      </div>

      <div className="rx-numeros desejo-numeros">
        <div>
          <b>{a.novos}</b>
          <span>{a.novos === 1 ? "look novo" : "looks novos"}</span>
        </div>
        <div>
          <b>{a.combinam}</b>
          <span>peças do closet</span>
        </div>
        <div>
          <b>{parecidas.length}</b>
          <span>{parecidas.length === 1 ? "parecida" : "parecidas"}</span>
        </div>
      </div>

      <div className={`veredito ${alerta ? "evite" : "ok"}`}>
        <b>{ROTULO_VEREDITO[veredito]}</b>
        <p>
          {texto}
          {pensando && !parecer && (
            <span className="ai-inline">
              <span className="dot" /> preparando a análise de estilo
            </span>
          )}
        </p>
      </div>

      {!!parecidas.length && (
        <div className="repetida" role="note">
          <span className="repetida-rotulo">Atenção: peça repetida</span>
          <p>Você já tem {parecidas.length === 1 ? "uma peça muito parecida" : "peças muito parecidas"} no closet.</p>
          <div className="repetida-pecas">
            {parecidas.map((p) => (
              <div key={p.id} className="repetida-peca">
                <Thumb peca={p} />
                <span>{p.nome}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {!!a.combinacoes.length && (
        <div className="combos">
          <span className="combos-rotulo">Combinações prontas com o seu closet</span>
          {a.combinacoes.map((l, i) => (
            <div key={i} className="combo">
              <span className="combo-num">{String(i + 1).padStart(2, "0")}</span>
              <div className="combo-pecas">
                {pecasDoLook(l).map((p) => (
                  <div key={p.id} className={`combo-peca ${p.id === d.id ? "nova" : ""}`} title={p.nome}>
                    <Thumb peca={p.id === d.id ? d : p}>{p.id === d.id && <span className="missing">desejo</span>}</Thumb>
                  </div>
                ))}
              </div>
              <span className="combo-oc">{l.ocasioes.slice(0, 2).join(" · ")}</span>
            </div>
          ))}
        </div>
      )}

      <div className="row desejo-acoes">
        <button
          className="btn"
          disabled={movendo}
          onClick={async () => {
            setMovendo(true);
            const ok = await mover();
            if (!ok) setMovendo(false);
          }}
        >
          {movendo ? "Movendo…" : "Mover para o closet"}
        </button>
        {d.url ? (
          <a className="btn ghost" href={gerarLinkAfiliado(d.url)} target="_blank" rel="noopener noreferrer sponsored">
            VER NA LOJA ↗
          </a>
        ) : (
          <a className="btn ghost" href={lojaUrl(d.loja, `${d.nome} ${d.cor}`)} target="_blank" rel="noopener noreferrer">
            Buscar na loja
          </a>
        )}
        <button className="link pequeno" onClick={remover}>
          Remover
        </button>
      </div>
    </article>
  );
}
