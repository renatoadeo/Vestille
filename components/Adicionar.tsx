"use client";

/* Adicionar peças em lote: a pessoa escolhe várias fotos ou prints de pedido de uma vez.
   Cada arquivo entra numa fila e é processado um por vez:
   - foto: tira o fundo no aparelho e a IA preenche os campos da peça;
   - print de pedido: a IA lista as peças compradas, que entram como "a caminho".
   Kits e flat-lays com peças claramente separadas viram uma peça por cartão: a IA devolve a caixa de cada peça e o recorte
   é feito por caixa, com margem de respiro. Foto de alguém vestindo um conjunto vira um cartão só, sem fatiar.
   Os arquivos entram pelos botões, arrastando para a tela ou colando (Ctrl+V).
   No fim a pessoa revisa os cartões e salva tudo de uma vez. */
import { useEffect, useRef, useState } from "react";
import {
  CATEGORIAS,
  CORES,
  ESTACOES,
  OCASIOES,
  PADROES,
  ROTULO_CATEGORIA,
  SLOT_DA_CATEGORIA,
  STATUS,
  SUBCATEGORIAS,
  type Categoria,
  type Estacao,
  type NovaPeca,
  type Padrao,
  type Peca,
  type Status,
} from "@/lib/data";
import { planejarRecorte, type Caixa, type TipoFoto } from "@/lib/caixas";
import type { Foco } from "@/lib/fundo";
import { ACEITOS, abrirImagem, ehImagem, recortarCaixa } from "@/lib/imagem";
import { prepararRecorte, removerFundo } from "@/lib/recorte";
import { Thumb } from "./Thumb";

type Origem = "foto" | "print";
type Etapa = "na fila" | "tirando o fundo" | "lendo com IA" | "pronto" | "erro";

interface Rascunho extends NovaPeca {
  /** Chave local do cartão. */
  chave: string;
  /** Versões da foto, para a pessoa escolher. */
  fotos?: { recorte?: string; original: string };
}

interface Item {
  id: string;
  origem: Origem;
  arquivo: File;
  etapa: Etapa;
  aviso?: string;
  pecas: Rascunho[];
}

const PADRAO: Omit<NovaPeca, "status"> = {
  nome: "Nova peça",
  categoria: "parte de cima",
  tipo_slot: "top",
  subcategoria: "camiseta",
  cor: "preto",
  padrao: "liso",
  estacao: "todas",
  ocasioes: ["Dia a dia"],
};

let contador = 0;
const novaChave = () => `r${Date.now().toString(36)}${(contador++).toString(36)}`;

/** Reduz a imagem para JPEG com o lado maior em `lado` px. */
function reduzir(img: HTMLImageElement, lado: number, qualidade = 0.82): string {
  const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * escala);
  c.height = Math.round(img.naturalHeight * escala);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", qualidade);
}

type Lida = NovaPeca & { caixa?: number[]; principal?: boolean };
type Resposta = { pecas: Lida[]; tipo?: TipoFoto } | { erro: string; status: number };

async function lerComIA(modo: "peca" | "print", imagem: string, token: string): Promise<Resposta> {
  try {
    const r = await fetch("/api/analisar", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ modo, imagem }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { erro: j.erro ?? "A IA não respondeu.", status: r.status };
    return { pecas: j.pecas ?? [], tipo: j.tipo };
  } catch {
    return { erro: "Sem conexão com a IA agora.", status: 0 };
  }
}

export function Adicionar({ salvar, token, entrar }: { salvar: (p: NovaPeca[]) => void; token?: string; entrar: () => void }) {
  const [fila, setFila] = useState<Item[]>([]);
  const processando = useRef(false);
  /** Lembra se a IA está desligada no servidor, para não tentar de novo a cada foto. */
  const iaDesligada = useRef(false);

  useEffect(() => prepararRecorte(), []);

  const atualizar = (id: string, mudanca: Partial<Item> | ((i: Item) => Partial<Item>)) =>
    setFila((f) => f.map((i) => (i.id === id ? { ...i, ...(typeof mudanca === "function" ? mudanca(i) : mudanca) } : i)));

  const adicionarArquivos = (files: FileList | File[] | null | undefined, origem: Origem) => {
    if (!files?.length) return;
    const novos: Item[] = [...files]
      .filter(ehImagem)
      .map((arquivo, i) => ({
        id: novaChave(),
        origem,
        // Imagem colada vem sem nome
        arquivo: arquivo.name && arquivo.name !== "image.png" ? arquivo : new File([arquivo], `${origem === "print" ? "print" : "foto"} colado ${i + 1}.png`, { type: arquivo.type }),
        etapa: "na fila",
        pecas: [],
      }));
    setFila((f) => [...f, ...novos]);
  };

  // Arrastar e soltar em qualquer ponto da tela, e colar com Ctrl+V
  const [arrastando, setArrastando] = useState(false);
  const [alvo, setAlvo] = useState<Origem>("foto");
  const adicionarRef = useRef(adicionarArquivos);
  adicionarRef.current = adicionarArquivos;
  useEffect(() => {
    let profundidade = 0;
    const temArquivos = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].includes("Files");
    const zona = (e: Event): Origem => ((e.target as Element | null)?.closest?.("[data-origem]")?.getAttribute("data-origem") as Origem) ?? "foto";
    const entrar = (e: DragEvent) => {
      if (!temArquivos(e)) return;
      e.preventDefault();
      profundidade++;
      setArrastando(true);
    };
    const sobre = (e: DragEvent) => {
      if (!temArquivos(e)) return;
      e.preventDefault(); // sem isso o navegador abre a imagem numa aba
      e.dataTransfer!.dropEffect = "copy";
      setAlvo(zona(e));
    };
    const sair = (e: DragEvent) => {
      if (!temArquivos(e)) return;
      profundidade = Math.max(0, profundidade - 1);
      if (!profundidade) setArrastando(false);
    };
    const soltar = (e: DragEvent) => {
      if (!temArquivos(e)) return;
      e.preventDefault();
      profundidade = 0;
      setArrastando(false);
      adicionarRef.current(e.dataTransfer?.files, zona(e));
    };
    const colar = (e: ClipboardEvent) => {
      const arquivos = [...(e.clipboardData?.items ?? [])]
        .filter((i) => i.kind === "file")
        .map((i) => i.getAsFile())
        .filter((f): f is File => !!f && ehImagem(f));
      if (!arquivos.length) return; // texto colado num campo segue normal
      e.preventDefault();
      // Colar costuma ser print de pedido
      adicionarRef.current(arquivos, "print");
    };
    window.addEventListener("dragenter", entrar);
    window.addEventListener("dragover", sobre);
    window.addEventListener("dragleave", sair);
    window.addEventListener("drop", soltar);
    window.addEventListener("paste", colar);
    return () => {
      window.removeEventListener("dragenter", entrar);
      window.removeEventListener("dragover", sobre);
      window.removeEventListener("dragleave", sair);
      window.removeEventListener("drop", soltar);
      window.removeEventListener("paste", colar);
    };
  }, []);

  // Processa a fila um arquivo por vez (o recorte e a IA são pesados)
  useEffect(() => {
    if (processando.current) return;
    const proximo = fila.find((i) => i.etapa === "na fila");
    if (!proximo) return;
    processando.current = true;
    processar(proximo).finally(() => {
      processando.current = false;
      setFila((f) => [...f]); // acorda o efeito para pegar o próximo
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fila]);

  async function processar(item: Item) {
    let img: HTMLImageElement;
    try {
      img = await abrirImagem(item.arquivo);
    } catch {
      atualizar(item.id, { etapa: "erro", aviso: "Não consegui abrir este arquivo. Tente JPG, PNG ou HEIC." });
      return;
    }
    try {
      if (item.origem === "foto") await processarFoto(item, img);
      else await processarPrint(item, img);
    } finally {
      URL.revokeObjectURL(img.src);
    }
  }

  /** Tira o fundo de uma imagem (a foto inteira ou o trecho de uma peça). */
  async function fotosDe(img: HTMLImageElement, foco?: Foco): Promise<{ fotos: Rascunho["fotos"] & {}; aviso?: string }> {
    const original = reduzir(img, 800);
    try {
      const recorte = (await removerFundo(img, foco))?.dataUrl;
      return { fotos: { original, recorte }, aviso: recorte ? undefined : "Não achei a peça com clareza, mantive a foto original." };
    } catch {
      return { fotos: { original }, aviso: "Não deu para tirar o fundo agora, mantive a foto original." };
    }
  }

  async function processarFoto(item: Item, img: HTMLImageElement) {
    const original = reduzir(img, 800);
    const base: Rascunho = { ...PADRAO, status: "no guarda-roupa", chave: novaChave(), foto: original, fotos: { original } };
    atualizar(item.id, { pecas: [base], etapa: token && !iaDesligada.current ? "lendo com IA" : "tirando o fundo" });

    // 1) A IA primeiro: ela diz quantas peças há e onde cada uma está
    const lida = await tentarIA(item, "peca", reduzir(img, 1024));
    const lidas = "erro" in lida ? [] : lida.pecas;
    atualizar(item.id, { etapa: "tirando o fundo" });

    // 2) Quantos cartões e onde recortar: só divide kits com peças separadas; repetições da mesma peça saem
    const plano = planejarRecorte(lidas, "erro" in lida ? undefined : lida.tipo);

    const montar = async (p: Lida | null, caixa: Caixa | null) => {
      let trecho: { img: HTMLImageElement; foco: Foco } | null = null;
      try {
        if (caixa) trecho = await recortarCaixa(img, caixa).catch(() => null);
        const { fotos, aviso } = await fotosDe(trecho?.img ?? img, trecho?.foco);
        const { caixa: _c, principal: _p, ...dados } = p ?? ({} as Lida);
        return { peca: { ...base, ...dados, status: "no guarda-roupa" as Status, chave: novaChave(), foto: fotos.recorte ?? fotos.original, fotos }, aviso };
      } finally {
        if (trecho) URL.revokeObjectURL(trecho.img.src);
      }
    };

    // Um recorte por vez: o removedor de fundo é pesado no celular
    const feitas: Awaited<ReturnType<typeof montar>>[] = [];
    for (const c of plano.cartoes) feitas.push(await montar(c.peca, c.caixa));
    const avisos = [
      plano.aviso,
      feitas.find((f) => f.aviso)?.aviso,
      "erro" in lida ? lida.erro : !lidas.length ? "A IA não reconheceu uma peça nesta foto. Preencha os campos." : undefined,
    ];
    atualizar(item.id, { etapa: "pronto", pecas: feitas.map((f) => f.peca), aviso: avisos.filter(Boolean).join(" ") || undefined });
  }

  async function processarPrint(item: Item, img: HTMLImageElement) {
    const lida = await tentarIA(item, "print", reduzir(img, 1600, 0.85));
    if ("erro" in lida) {
      atualizar(item.id, { etapa: "erro", aviso: lida.erro });
      return;
    }
    if (!lida.pecas.length) {
      atualizar(item.id, { etapa: "erro", aviso: "Não encontrei roupas ou sapatos neste print." });
      return;
    }
    atualizar(item.id, { etapa: "pronto", pecas: lida.pecas.map(({ caixa: _c, principal: _p, ...p }) => ({ ...p, status: "a caminho" as Status, chave: novaChave() })) });
  }

  async function tentarIA(item: Item, modo: "peca" | "print", imagem: string): Promise<Resposta> {
    if (!token) return { erro: modo === "print" ? "Entre na sua conta para a IA ler prints." : "", status: 401 };
    if (iaDesligada.current) return { erro: "A leitura por IA ainda não está ativa. Preencha os campos.", status: 503 };
    atualizar(item.id, { etapa: "lendo com IA" });
    const r = await lerComIA(modo, imagem, token);
    if ("erro" in r && r.status === 503) iaDesligada.current = true;
    return r;
  }

  const mudarPeca = (itemId: string, chave: string, campo: Partial<Rascunho>) =>
    atualizar(itemId, (i) => ({ pecas: i.pecas.map((p) => (p.chave === chave ? { ...p, ...campo } : p)) }));
  const tirarPeca = (itemId: string, chave: string) =>
    setFila((f) => f.map((i) => (i.id === itemId ? { ...i, pecas: i.pecas.filter((p) => p.chave !== chave) } : i)).filter((i) => i.etapa !== "pronto" || i.pecas.length));

  const prontas = fila.filter((i) => i.etapa === "pronto").flatMap((i) => i.pecas);
  const pendentes = fila.filter((i) => i.etapa !== "pronto" && i.etapa !== "erro").length;

  const salvarTudo = () => {
    salvar(prontas.map(({ chave: _c, fotos: _f, ...p }) => ({ ...p, nome: p.nome.trim() || "Peça" })));
    setFila([]);
  };

  return (
    <>
      <h1>Adicionar peças</h1>
      <p className="lead">
        Escolha várias fotos ou prints de uma vez. O fundo sai sozinho e a IA preenche os dados; você só confere.
        <span className="so-desktop"> Também dá para arrastar os arquivos para esta tela ou colar um print com Ctrl+V.</span>
      </p>

      {!token && (
        <p className="faixa">
          A IA preenche os campos só para quem tem conta.{" "}
          <button className="link" onClick={entrar}>
            Entre
          </button>{" "}
          para usar. Sem conta, o fundo ainda sai sozinho e você preenche à mão.
        </p>
      )}

      <div className="entradas">
        <label className="drop" htmlFor="fotos" data-origem="foto">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round">
            <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
          <b>Fotos de peças</b>
          <p>Vestindo, no cabide ou esticada. Pode escolher várias.</p>
          <span className="btn">Escolher fotos</span>
        </label>
        <input id="fotos" type="file" accept={ACEITOS} multiple hidden onChange={(e) => (adicionarArquivos(e.target.files, "foto"), (e.target.value = ""))} />
        <label className="drop" htmlFor="prints" data-origem="print">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round">
            <rect x="6" y="2.5" width="12" height="19" rx="2" />
            <path d="M9 7h6M9 10.5h6M9 14h4" />
          </svg>
          <b>Prints de pedidos</b>
          <p>Shein, Shopee, Mercado Livre… As peças entram como “a caminho”.</p>
          <span className="btn ghost">Escolher prints</span>
        </label>
        <input id="prints" type="file" accept={ACEITOS} multiple hidden onChange={(e) => (adicionarArquivos(e.target.files, "print"), (e.target.value = ""))} />
      </div>
      <label className="camera">
        <input type="file" accept={ACEITOS} capture="environment" hidden onChange={(e) => (adicionarArquivos(e.target.files, "foto"), (e.target.value = ""))} />
        Ou tire uma foto agora
      </label>

      {arrastando && (
        <div className="soltar" aria-hidden>
          <p className="soltar-titulo">Solte suas fotos ou prints aqui</p>
          <div className="soltar-zonas">
            <div className={`soltar-zona ${alvo === "foto" ? "ativa" : ""}`} data-origem="foto">
              <b>Fotos de peças</b>
              <span>O fundo sai sozinho</span>
            </div>
            <div className={`soltar-zona ${alvo === "print" ? "ativa" : ""}`} data-origem="print">
              <b>Prints de pedidos</b>
              <span>As peças entram como “a caminho”</span>
            </div>
          </div>
        </div>
      )}

      {!!fila.length && (
        <section className="fila" aria-label="Fila de processamento">
          <h2 className="sec">
            {pendentes ? `Processando ${pendentes} ${pendentes === 1 ? "arquivo" : "arquivos"}` : "Confira as peças"}
          </h2>
          {fila.map((item) =>
            item.etapa === "pronto" ? (
              item.pecas.map((p) => (
                <CartaoRascunho key={p.chave} peca={p} aviso={item.aviso} mudar={(c) => mudarPeca(item.id, p.chave, c)} tirar={() => tirarPeca(item.id, p.chave)} />
              ))
            ) : (
              <div key={item.id} className={`fila-item ${item.etapa === "erro" ? "erro" : ""}`}>
                <span className="fila-tipo">{item.origem === "foto" ? "Foto" : "Print"}</span>
                <span className="fila-nome">{item.arquivo.name}</span>
                <span className="fila-etapa">
                  {item.etapa !== "erro" && <span className="dot" />}
                  {item.etapa === "erro" ? item.aviso : item.etapa}
                </span>
                {(item.etapa === "erro" || item.etapa === "na fila") && (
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
                Salvar {prontas.length} {prontas.length === 1 ? "peça" : "peças"}
              </button>
              <button className="btn ghost" onClick={() => setFila([])}>
                Descartar
              </button>
              {!!pendentes && <span className="note">Espere terminar a fila para salvar.</span>}
            </div>
          )}
        </section>
      )}
    </>
  );
}

function CartaoRascunho({ peca, aviso, mudar, tirar }: { peca: Rascunho; aviso?: string; mudar: (c: Partial<Rascunho>) => void; tirar: () => void }) {
  const [aberto, setAberto] = useState(false);
  const vista = { ...peca, id: peca.chave } as Peca;
  return (
    <article className="rascunho">
      <div className="rascunho-foto">
        <div className="preview recorte">
          <Thumb peca={vista}>{peca.status === "a caminho" && <span className="missing">a caminho</span>}</Thumb>
        </div>
        {peca.fotos?.recorte && (
          <button className="link pequeno" onClick={() => mudar({ foto: peca.foto === peca.fotos!.recorte ? peca.fotos!.original : peca.fotos!.recorte })}>
            {peca.foto === peca.fotos.recorte ? "Usar foto original" : "Usar sem fundo"}
          </button>
        )}
      </div>
      <div className="rascunho-campos">
        <input type="text" className="rascunho-nome" aria-label="Nome" value={peca.nome} onChange={(e) => mudar({ nome: e.target.value })} />
        <div className="form compacto">
          <label className="f">
            Categoria
            <select
              value={peca.categoria}
              onChange={(e) => {
                const categoria = e.target.value as Categoria;
                mudar({ categoria, tipo_slot: SLOT_DA_CATEGORIA[categoria], subcategoria: SUBCATEGORIAS[categoria][0] });
              }}
            >
              {CATEGORIAS.map((c) => (
                <option key={c} value={c}>
                  {ROTULO_CATEGORIA[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="f">
            Cor
            <select value={peca.cor} onChange={(e) => mudar({ cor: e.target.value })}>
              {Object.keys(CORES).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          {aberto && (
            <>
              <label className="f">
                Tipo de peça
                <input type="text" list={`subs-${peca.chave}`} value={peca.subcategoria} onChange={(e) => mudar({ subcategoria: e.target.value })} />
                <datalist id={`subs-${peca.chave}`}>
                  {SUBCATEGORIAS[peca.categoria].map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </label>
              <label className="f">
                Padrão
                <select value={peca.padrao} onChange={(e) => mudar({ padrao: e.target.value as Padrao })}>
                  {PADROES.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label className="f">
                Estação
                <select value={peca.estacao} onChange={(e) => mudar({ estacao: e.target.value as Estacao })}>
                  {ESTACOES.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label className="f">
                Situação
                <select value={peca.status} onChange={(e) => mudar({ status: e.target.value as Status })}>
                  {STATUS.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <fieldset className="f full ocs">
                <legend>Ocasiões</legend>
                <div className="chips">
                  {OCASIOES.map((o) => {
                    const marcada = peca.ocasioes.includes(o);
                    return (
                      <button
                        key={o}
                        type="button"
                        className="chip"
                        aria-pressed={marcada}
                        onClick={() => mudar({ ocasioes: marcada ? peca.ocasioes.filter((x) => x !== o) : [...peca.ocasioes, o] })}
                      >
                        {o}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </>
          )}
        </div>
        {!aberto && (
          <p className="resumo">
            {peca.subcategoria} · {peca.padrao} · {peca.estacao} · {peca.ocasioes.join(", ")}
          </p>
        )}
        {aviso && <p className="note">{aviso}</p>}
        <div className="row">
          <button className="link pequeno" onClick={() => setAberto(!aberto)}>
            {aberto ? "Menos detalhes" : "Editar detalhes"}
          </button>
          <button className="link pequeno" onClick={tirar}>
            Tirar
          </button>
        </div>
      </div>
    </article>
  );
}
