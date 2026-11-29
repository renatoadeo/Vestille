"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CATEGORIAS,
  CORES,
  ESTACOES,
  FILTROS,
  OCASIOES,
  PADROES,
  ROTULO_CATEGORIA,
  SLOT_DA_CATEGORIA,
  STATUS,
  SUBCATEGORIAS,
  lojaUrl,
  type Categoria,
  type Desejo,
  type Estacao,
  type Loja,
  type NovaPeca,
  type Padrao,
  type Peca,
  type Status,
} from "@/lib/data";
import { REGRAS_EXEMPLO } from "@/lib/regrasExemplo";
import { supabase } from "@/lib/supabase";
import { useAcervo } from "@/lib/useAcervo";
import { Logo, LogoCompleto, Thumb } from "./Thumb";
import { Assinatura } from "./RegistrarSW";
import { Montar } from "./Montar";
import { prepararRecorte, removerFundo } from "@/lib/recorte";

type Aba = "guarda-roupa" | "looks" | "adicionar" | "desejos";
const ABAS: Aba[] = ["guarda-roupa", "looks", "adicionar", "desejos"];

function carregarImagem(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = reject;
    img.onload = () => resolve(img);
    img.src = url;
  });
}

/** Foto original reduzida (usada quando o recorte não dá certo ou a pessoa prefere). */
function fotoOriginal(img: HTMLImageElement): string {
  const escala = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * escala);
  c.height = Math.round(img.naturalHeight * escala);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.82);
}

export default function VestilleApp() {
  const acervo = useAcervo();
  const [aba, setAba] = useState<Aba>("guarda-roupa");
  const [aviso, setAviso] = useState<string | null>(null);
  const [aberta, setAberta] = useState<Peca | null>(null);
  const [foco, setFoco] = useState<Peca | null>(null);
  const [contaAberta, setContaAberta] = useState(false);

  useEffect(() => {
    const lerHash = () => {
      const h = location.hash.slice(1) as Aba;
      setAba(ABAS.includes(h) ? h : "guarda-roupa");
      window.scrollTo(0, 0);
    };
    lerHash();
    addEventListener("hashchange", lerHash);
    return () => removeEventListener("hashchange", lerHash);
  }, []);

  const avisar = useCallback((msg: string) => {
    setAviso(msg);
    setTimeout(() => setAviso(null), 2200);
  }, []);

  useEffect(() => {
    if (acervo.erro) {
      avisar(acervo.erro);
      acervo.limparErro();
    }
  }, [acervo.erro, acervo, avisar]);

  const logado = !!acervo.sessao;

  return (
    <>
      <div className="app">
        <header>
          <a className="brand" href="#guarda-roupa">
            <Logo />
          </a>
          <nav className="topo" aria-label="Seções">
            {ROTULOS.map(([a, rotulo]) => (
              <a key={a} href={`#${a}`} aria-current={a === aba ? "page" : undefined}>
                {rotulo}
              </a>
            ))}
          </nav>
          <button className="conta" onClick={() => setContaAberta(true)}>
            {logado ? "Minha conta" : "Entrar"}
          </button>
        </header>
        {!logado && acervo.pronto && (
          <p className="faixa">
            Você está vendo peças de exemplo, salvas só neste aparelho.{" "}
            <button className="link" onClick={() => setContaAberta(true)}>
              Entre
            </button>{" "}
            para guardar seu guarda-roupa na nuvem.
          </p>
        )}
        <main>
          {!acervo.pronto ? (
            <p className="empty">Carregando seu guarda-roupa…</p>
          ) : (
            <>
              {aba === "guarda-roupa" && <GuardaRoupa pecas={acervo.pecas} abrir={setAberta} />}
              {aba === "looks" && (
                <Montar
                  foco={foco}
                  limparFoco={() => setFoco(null)}
                  pecas={acervo.pecas}
                  desejos={acervo.desejos}
                  salvos={acervo.salvos}
                  regras={logado ? acervo.regras : REGRAS_EXEMPLO}
                  salvar={acervo.salvarLook}
                  remover={acervo.removerLook}
                  avisar={avisar}
                />
              )}
              {aba === "adicionar" && (
                <Adicionar
                  salvar={(novas) => {
                    acervo.adicionarPecas(novas);
                    avisar(novas.length === 1 ? "Peça salva" : `${novas.length} peças importadas`);
                    location.hash = "guarda-roupa";
                  }}
                />
              )}
              {aba === "desejos" && <Desejos desejos={acervo.desejos} remover={acervo.removerDesejo} />}
            </>
          )}
          <Assinatura />
        </main>
      </div>

      <nav className="abas" aria-label="Seções">
        <div className="in">
          <NavLink aba="guarda-roupa" atual={aba} rotulo="Guarda-roupa">
            <path d="M12 6V5a2 2 0 1 0-2-2" />
            <path d="M12 6 2 12h20z" />
            <path d="M5 12v8h14v-8" />
          </NavLink>
          <NavLink aba="looks" atual={aba} rotulo="Looks">
            <rect x="3" y="3" width="8" height="8" rx="1.5" />
            <rect x="13" y="3" width="8" height="8" rx="1.5" />
            <rect x="3" y="13" width="8" height="8" rx="1.5" />
            <rect x="13" y="13" width="8" height="8" rx="1.5" />
          </NavLink>
          <NavLink aba="adicionar" atual={aba} rotulo="Adicionar">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v8M8 12h8" />
          </NavLink>
          <NavLink aba="desejos" atual={aba} rotulo="Desejos">
            <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
          </NavLink>
        </div>
      </nav>

      {aberta && (
        <DetalhePeca
          peca={aberta}
          fechar={() => setAberta(null)}
          verLooks={() => {
            setFoco(aberta);
            setAberta(null);
            location.hash = "looks";
          }}
          remover={() => {
            acervo.removerPeca(aberta);
            setAberta(null);
            avisar("Peça removida");
          }}
          desejar={(loja, preco) => {
            acervo.adicionarDesejo({ ...aberta, loja, preco, nome: `${aberta.nome} (similar)` });
            avisar("Adicionada à lista de desejos");
          }}
        />
      )}
      {contaAberta && <Conta email={acervo.sessao?.user.email} fechar={() => setContaAberta(false)} />}
      {aviso && (
        <div className="toast" role="status">
          {aviso}
        </div>
      )}
    </>
  );
}

const ROTULOS: [Aba, string][] = [
  ["guarda-roupa", "Guarda-roupa"],
  ["looks", "Looks"],
  ["adicionar", "Adicionar"],
  ["desejos", "Desejos"],
];

function NavLink({ aba, atual, rotulo, children }: { aba: Aba; atual: Aba; rotulo: string; children: React.ReactNode }) {
  return (
    <a href={`#${aba}`} aria-current={aba === atual ? "page" : undefined}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
      <span>{rotulo}</span>
    </a>
  );
}

/* ---------------- Conta ---------------- */
function Conta({ email, fechar }: { email?: string; fechar: () => void }) {
  const [valor, setValor] = useState("");
  const [estado, setEstado] = useState<"form" | "enviando" | "enviado" | "erro">("form");

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEstado("enviando");
    const { error } = await supabase.auth.signInWithOtp({
      email: valor.trim(),
      options: { emailRedirectTo: location.origin },
    });
    setEstado(error ? "erro" : "enviado");
  };

  return (
    <div className="sheet-bg" onClick={(e) => e.target === e.currentTarget && fechar()}>
      <div className="sheet" role="dialog" aria-label="Conta">
        {email ? (
          <>
            <h2>Minha conta</h2>
            <p className="lead">Conectado como {email}. Seu guarda-roupa fica salvo na nuvem.</p>
            <div className="row">
              <button
                className="btn ghost"
                onClick={async () => {
                  await supabase.auth.signOut();
                  fechar();
                }}
              >
                Sair
              </button>
              <button className="btn" onClick={fechar}>
                Fechar
              </button>
            </div>
          </>
        ) : estado === "enviado" ? (
          <>
            <h2>Confira seu e-mail</h2>
            <p className="lead">Enviamos um link de acesso para {valor}. Abra o link neste aparelho para entrar.</p>
            <button className="btn" onClick={fechar}>
              Ok
            </button>
          </>
        ) : (
          <form onSubmit={entrar}>
            <LogoCompleto />
            <h2>Entrar na Vestille</h2>
            <p className="lead">Sem senha: mandamos um link de acesso para o seu e-mail.</p>
            <label className="f full">
              E-mail
              <input id="email" type="email" required autoComplete="email" value={valor} onChange={(e) => setValor(e.target.value)} />
            </label>
            {estado === "erro" && <p className="erro">Não foi possível enviar o link. Confira o e-mail e tente de novo em alguns minutos.</p>}
            <div className="row" style={{ marginTop: 14 }}>
              <button className="btn" type="submit" disabled={estado === "enviando"}>
                {estado === "enviando" ? "Enviando…" : "Enviar link"}
              </button>
              <button className="btn ghost" type="button" onClick={fechar}>
                Cancelar
              </button>
            </div>
            <Assinatura />
          </form>
        )}
      </div>
    </div>
  );
}

/* ---------------- Guarda-roupa ---------------- */
function GuardaRoupa({ pecas, abrir }: { pecas: Peca[]; abrir: (p: Peca) => void }) {
  const [filtro, setFiltro] = useState("Tudo");
  const lista = pecas.filter((p) => filtro === "Tudo" || ROTULO_CATEGORIA[p.categoria] === filtro);
  if (!pecas.length)
    return (
      <>
        <h1>Seu guarda-roupa</h1>
        <p className="empty">
          Ainda não há peças aqui. <a href="#adicionar">Adicione a primeira</a> com uma foto.
        </p>
      </>
    );
  return (
    <>
      <h1>Seu guarda-roupa</h1>
      <p className="lead">Toque numa peça para ver os looks com ela e onde comprar parecidas.</p>
      <div className="chips" role="group" aria-label="Filtrar">
        {FILTROS.map((f) => (
          <button key={f} className="chip" aria-pressed={filtro === f} onClick={() => setFiltro(f)}>
            {f}
          </button>
        ))}
      </div>
      <p className="count">
        {lista.length} {lista.length === 1 ? "peça" : "peças"}
      </p>
      {lista.length ? (
        <div className="grid">
          {lista.map((p) => (
            <button key={p.id} className="item" onClick={() => abrir(p)}>
              <Thumb peca={p}>{p.status === "a caminho" && <span className="missing">a caminho</span>}</Thumb>
              <span className="nm">{p.nome}</span>
              <span className="meta">{p.cor}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="empty">Nenhuma peça nesse filtro ainda.</p>
      )}
    </>
  );
}

/* ---------------- Adicionar ---------------- */
function Adicionar({ salvar }: { salvar: (p: NovaPeca[]) => void }) {
  const [rascunho, setRascunho] = useState<Peca | null>(null);
  const [analisando, setAnalisando] = useState(false);
  const [lendoPrint, setLendoPrint] = useState(false);
  /** Versões da foto: recortada (sem fundo) e original. */
  const [fotos, setFotos] = useState<{ recorte?: string; original: string } | null>(null);
  const [avisoRecorte, setAvisoRecorte] = useState<string | null>(null);

  // Os modelos de recorte começam a baixar assim que a tela abre
  useEffect(() => prepararRecorte(), []);

  const aoEscolherFoto = async (file?: File) => {
    if (!file) return;
    const img = await carregarImagem(file);
    const original = fotoOriginal(img);
    setFotos({ original });
    setAvisoRecorte(null);
    setRascunho({
      id: "rascunho",
      foto: original,
      nome: "Nova peça",
      categoria: "parte de cima",
      tipo_slot: "top",
      subcategoria: "camiseta",
      cor: "preto",
      padrao: "liso",
      estacao: "todas",
      ocasioes: ["Dia a dia"],
      status: "no guarda-roupa",
    });
    setAnalisando(true);
    try {
      const r = await removerFundo(img);
      if (r) {
        setFotos({ original, recorte: r.dataUrl });
        setRascunho((x) => (x ? { ...x, foto: r.dataUrl } : x));
      } else setAvisoRecorte("Não encontrei a peça com clareza, então mantive a foto original. Um fundo liso ajuda.");
    } catch {
      setAvisoRecorte("Não deu para tirar o fundo agora (sem internet?). A foto original foi mantida.");
    } finally {
      URL.revokeObjectURL(img.src);
      setAnalisando(false);
    }
    // TODO: identificar categoria, cor e ocasião com IA (fase 3)
  };

  if (rascunho) {
    if (analisando)
      return (
        <>
          <h1>Analisando…</h1>
          <div className="preview">
            <Thumb peca={rascunho} />
          </div>
          <div className="ai">
            <span className="dot" />
            Tirando o fundo da foto (na primeira vez demora um pouco mais)
          </div>
        </>
      );
    const mudar = (campo: Partial<Peca>) => setRascunho({ ...rascunho, ...campo });

    return (
      <>
        <h1>Confira a peça</h1>
        <p className="lead">Ajuste os campos se precisar.</p>
        <div className="preview recorte">
          <Thumb peca={rascunho} />
        </div>
        {fotos?.recorte && (
          <div className="chips centro" role="group" aria-label="Foto">
            <button className="chip" aria-pressed={rascunho.foto === fotos.recorte} onClick={() => mudar({ foto: fotos.recorte })}>
              Sem fundo
            </button>
            <button className="chip" aria-pressed={rascunho.foto === fotos.original} onClick={() => mudar({ foto: fotos.original })}>
              Foto original
            </button>
          </div>
        )}
        {avisoRecorte && <p className="note centro">{avisoRecorte}</p>}
        <div className="form">
          <label className="f full">
            Nome
            <input type="text" id="d-nome" value={rascunho.nome} onChange={(e) => mudar({ nome: e.target.value })} />
          </label>
          <label className="f">
            Categoria
            <select
              id="d-categoria"
              value={rascunho.categoria}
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
            Tipo de peça
            <input
              type="text"
              id="d-sub"
              list="subcategorias"
              value={rascunho.subcategoria}
              onChange={(e) => mudar({ subcategoria: e.target.value })}
            />
            <datalist id="subcategorias">
              {SUBCATEGORIAS[rascunho.categoria].map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>
          <label className="f">
            Cor
            <select id="d-cor" value={rascunho.cor} onChange={(e) => mudar({ cor: e.target.value })}>
              {Object.keys(CORES).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label className="f">
            Padrão
            <select id="d-padrao" value={rascunho.padrao} onChange={(e) => mudar({ padrao: e.target.value as Padrao })}>
              {PADROES.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label className="f">
            Estação
            <select id="d-estacao" value={rascunho.estacao} onChange={(e) => mudar({ estacao: e.target.value as Estacao })}>
              {ESTACOES.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label className="f">
            Situação
            <select id="d-status" value={rascunho.status} onChange={(e) => mudar({ status: e.target.value as Status })}>
              {STATUS.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <fieldset className="f full ocs">
            <legend>Ocasiões</legend>
            <div className="chips">
              {OCASIOES.map((o) => {
                const marcada = rascunho.ocasioes.includes(o);
                return (
                  <button
                    key={o}
                    type="button"
                    className="chip"
                    aria-pressed={marcada}
                    onClick={() => mudar({ ocasioes: marcada ? rascunho.ocasioes.filter((x) => x !== o) : [...rascunho.ocasioes, o] })}
                  >
                    {o}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>
        <div className="row">
          <button className="btn" onClick={() => {
            const { id: _id, ...dados } = rascunho;
            salvar([{ ...dados, nome: dados.nome || "Peça" }]);
          }}>
            Salvar no guarda-roupa
          </button>
          <button className="btn ghost" onClick={() => setRascunho(null)}>
            Cancelar
          </button>
        </div>
        <p className="note">A identificação automática por IA entra na próxima etapa. Por enquanto, preencha os campos.</p>
      </>
    );
  }

  return (
    <>
      <h1>Adicionar peças</h1>
      <p className="lead">Tire uma foto e o fundo sai sozinho. Vale foto vestindo a peça, no cabide ou esticada numa superfície lisa.</p>
      <label className="drop" htmlFor="foto">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round">
          <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
          <circle cx="12" cy="13" r="3.5" />
        </svg>
        <b>Fotografar uma peça</b>
        <p>Abre a câmera ou a galeria do celular.</p>
        <span className="btn">Abrir câmera ou galeria</span>
      </label>
      <input id="foto" type="file" accept="image/*" capture="environment" hidden onChange={(e) => aoEscolherFoto(e.target.files?.[0])} />
      <div className="opts">
        <label className="opt" htmlFor="printfile">
          <span className="ic">P</span>
          <div>
            <span className="tagp">Demonstração</span>
            <b>Importar print de pedido</b>
            <span>Mande o print de uma compra na Shein, Shopee ou Mercado Livre e a IA cria as peças.</span>
          </div>
        </label>
        <input
          id="printfile"
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            if (!e.target.files?.[0]) return;
            setLendoPrint(true);
            // TODO: leitura real do print com IA (fase 1b). Hoje importa peças de exemplo.
            setTimeout(() => {
              // Peças de pedido entram como "a caminho" até chegarem.
              const base = { padrao: "liso", estacao: "todas", status: "a caminho" } as const;
              salvar([
                { ...base, nome: "Blusa canelada", categoria: "parte de cima", tipo_slot: "top", subcategoria: "blusa", cor: "preto", ocasioes: ["Dia a dia", "Trabalho"] },
                { ...base, nome: "Calça wide leg", categoria: "parte de baixo", tipo_slot: "bot", subcategoria: "calça", cor: "bege", ocasioes: ["Trabalho"] },
                { ...base, nome: "Tênis casual", categoria: "sapato", tipo_slot: "shoe", subcategoria: "tênis", cor: "preto", ocasioes: ["Dia a dia"] },
              ]);
            }, 1400);
          }}
        />
        <div className="opt" aria-disabled="true">
          <span className="ic">V</span>
          <div>
            <span className="tagp">Em breve</span>
            <b>Várias peças numa foto</b>
            <span>Espalhe as roupas na cama e a IA recorta cada uma.</span>
          </div>
        </div>
      </div>
      {lendoPrint && (
        <div className="ai">
          <span className="dot" />
          Lendo o print do pedido
        </div>
      )}
    </>
  );
}

/* ---------------- Desejos ---------------- */
function Desejos({ desejos, remover }: { desejos: Desejo[]; remover: (id: string) => void }) {
  return (
    <>
      <h1>Lista de desejos</h1>
      <p className="lead">Peças que você quer comprar. Elas já aparecem nos looks sugeridos.</p>
      {desejos.length ? (
        desejos.map((d) => (
          <div className="wish" key={d.id}>
            <Thumb peca={d} />
            <div className="info">
              <span className="store">{d.loja}</span>
              <b>{d.nome}</b>
              <span className="price">{d.preco}</span> <span>· preço de exemplo</span>
            </div>
            <div className="row col">
              <a className="btn small" href={lojaUrl(d.loja, `${d.nome} ${d.cor}`)} target="_blank" rel="noopener">
                Comprar
              </a>
              <button className="btn small ghost" onClick={() => remover(d.id)}>
                Remover
              </button>
            </div>
          </div>
        ))
      ) : (
        <p className="empty">Sua lista está vazia. Abra uma peça e toque em &quot;Encontrar parecidas&quot;.</p>
      )}
      <p className="note">Em breve o botão Comprar usará link de afiliado: a Vestille recebe uma comissão, sem custo extra para você.</p>
    </>
  );
}

/* ---------------- Detalhe ---------------- */
function DetalhePeca({
  peca,
  fechar,
  verLooks,
  remover,
  desejar,
}: {
  peca: Peca;
  fechar: () => void;
  verLooks: () => void;
  remover: () => void;
  desejar: (loja: Loja, preco: string) => void;
}) {
  const [estadoBusca, setEstadoBusca] = useState<"nada" | "buscando" | "pronto">("nada");
  const busca = `${peca.nome.toLowerCase()} ${peca.cor}`;
  const ofertas: [Loja, string][] = [
    ["Shopee", "R$ 49,90"],
    ["Mercado Livre", "R$ 67,00"],
    ["Shopee", "R$ 79,90"],
  ];
  return (
    <div className="sheet-bg" onClick={(e) => e.target === e.currentTarget && fechar()}>
      <div className="sheet" role="dialog" aria-label={peca.nome}>
        <div className="big">
          <Thumb peca={peca} />
        </div>
        <h2>{peca.nome}</h2>
        <p className="lead">
          {peca.subcategoria} · {peca.cor}
          {peca.padrao !== "liso" && ` ${peca.padrao}`} · {peca.ocasioes.join(", ")}
          {peca.status === "a caminho" && " · a caminho"}
        </p>
        <div className="row">
          <button className="btn" onClick={verLooks}>
            Looks com esta peça
          </button>
          <button
            className="btn ghost"
            onClick={() => {
              setEstadoBusca("buscando");
              // TODO: busca real nas APIs de afiliados (Shopee/Mercado Livre)
              setTimeout(() => setEstadoBusca("pronto"), 900);
            }}
          >
            Encontrar parecidas
          </button>
          <button className="btn ghost" onClick={remover}>
            Tirar do guarda-roupa
          </button>
          <button className="btn ghost" onClick={fechar}>
            Fechar
          </button>
        </div>
        {estadoBusca === "buscando" && (
          <div className="ai">
            <span className="dot" />
            Buscando &quot;{busca}&quot;
          </div>
        )}
        {estadoBusca === "pronto" && (
          <>
            <p className="note">Busca: &quot;{busca}&quot;. Preços de exemplo.</p>
            <div className="offers">
              {ofertas.map(([loja, preco], k) => (
                <div className="offer" key={k}>
                  <Thumb peca={peca} />
                  <div className="info">
                    <span className="store">{loja}</span>
                    <br />
                    {peca.nome} <span className="price">{preco}</span>
                  </div>
                  <div className="row col">
                    <a href={lojaUrl(loja, busca)} target="_blank" rel="noopener">
                      Ver na loja
                    </a>
                    <button className="btn small ghost" onClick={() => desejar(loja, preco)}>
                      Desejo
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
