"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
  type Ocasiao,
  type Padrao,
  type Peca,
  type PecaNoLook,
  type RegraUsuaria,
  type Status,
} from "@/lib/data";
import { explicarLook, gerarLooks, pecasDoLook } from "@/lib/looks";
import type { Look } from "@/lib/motor";
import { REGRAS_EXEMPLO } from "@/lib/regrasExemplo";
import { supabase } from "@/lib/supabase";
import { useAcervo, type LookSalvo } from "@/lib/useAcervo";
import { Logo, Thumb } from "./Thumb";
import { Assinatura } from "./RegistrarSW";

type Aba = "guarda-roupa" | "looks" | "adicionar" | "desejos";
const ABAS: Aba[] = ["guarda-roupa", "looks", "adicionar", "desejos"];

function reduzirFoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onerror = reject;
    leitor.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const escala = 360 / Math.max(img.width, img.height);
        const c = document.createElement("canvas");
        c.width = img.width * escala;
        c.height = img.height * escala;
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.75));
      };
      img.src = leitor.result as string;
    };
    leitor.readAsDataURL(file);
  });
}

export default function VestilleApp() {
  const acervo = useAcervo();
  const [aba, setAba] = useState<Aba>("guarda-roupa");
  const [aviso, setAviso] = useState<string | null>(null);
  const [aberta, setAberta] = useState<Peca | null>(null);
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
          <div className="brand">
            <Logo />
            <div>
              <b>VESTILLE</b>
              <small>MONTE SEU LOOK</small>
            </div>
          </div>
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
                <Looks
                  pecas={acervo.pecas}
                  desejos={acervo.desejos}
                  salvos={acervo.salvos}
                  regras={logado ? acervo.regras : REGRAS_EXEMPLO}
                  salvar={(l, o) => {
                    acervo.salvarLook(l, o);
                    avisar("Look salvo");
                  }}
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

      <nav aria-label="Seções">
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

function NavLink({ aba, atual, rotulo, children }: { aba: Aba; atual: Aba; rotulo: string; children: React.ReactNode }) {
  return (
    <a href={`#${aba}`} aria-current={aba === atual ? "page" : undefined}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
      {rotulo}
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
      <p className="lead">Toque numa peça para ver detalhes e onde comprar parecidas.</p>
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

/* ---------------- Looks ---------------- */
function Looks({
  pecas,
  desejos,
  salvos,
  regras,
  salvar,
  remover,
  avisar,
}: {
  pecas: Peca[];
  desejos: Desejo[];
  salvos: LookSalvo[];
  regras: RegraUsuaria[];
  salvar: (l: PecaNoLook[], o: Ocasiao) => void;
  remover: (id: string) => void;
  avisar: (m: string) => void;
}) {
  const [ocasiao, setOcasiao] = useState<Ocasiao>("Dia a dia");
  const pool = useMemo<PecaNoLook[]>(() => [...pecas, ...desejos.map((d) => ({ ...d, falta: true }))], [pecas, desejos]);
  const porId = useMemo(() => new Map(pecas.map((p) => [p.id, p])), [pecas]);
  const [looks, setLooks] = useState<Look[]>([]);
  useEffect(() => setLooks(gerarLooks(pool, ocasiao, regras)), [pool, ocasiao, regras]);

  return (
    <>
      <h1>Looks para hoje</h1>
      <p className="lead">Escolha a ocasião. As sugestões misturam o que você tem com o que está na sua lista de desejos.</p>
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
                setLooks((ls) => ls.filter((_, k) => k !== i));
              }}
            >
              Salvar look
            </button>
            <button
              className="btn small ghost"
              onClick={() => {
                setLooks((ls) => ls.filter((_, k) => k !== i));
                avisar("Ok, vamos sugerir outros");
              }}
            >
              Não curti
            </button>
          </CartaoLook>
        ))
      ) : (
        <p className="empty">Faltam peças para montar um look nessa ocasião. Adicione mais roupas.</p>
      )}
      <div className="row">
        <button className="btn ghost" onClick={() => setLooks(gerarLooks(pool, ocasiao, regras))}>
          Gerar outros looks
        </button>
      </div>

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

function CartaoLook({ pecas, texto, tags, children }: { pecas: PecaNoLook[]; texto?: string; tags?: Ocasiao[]; children: React.ReactNode }) {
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

/* ---------------- Adicionar ---------------- */
function Adicionar({ salvar }: { salvar: (p: NovaPeca[]) => void }) {
  const [rascunho, setRascunho] = useState<Peca | null>(null);
  const [analisando, setAnalisando] = useState(false);
  const [lendoPrint, setLendoPrint] = useState(false);

  const aoEscolherFoto = async (file?: File) => {
    if (!file) return;
    const foto = await reduzirFoto(file);
    setRascunho({
      id: "rascunho",
      foto,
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
    // TODO: trocar pela análise real com IA (fase 1b)
    setTimeout(() => setAnalisando(false), 1200);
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
            Identificando tipo, cor e ocasião
          </div>
        </>
      );
    const mudar = (campo: Partial<Peca>) => setRascunho({ ...rascunho, ...campo });
    return (
      <>
        <h1>Confira a peça</h1>
        <p className="lead">Ajuste os campos se precisar.</p>
        <div className="preview">
          <Thumb peca={rascunho} />
        </div>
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
      <p className="lead">Tire uma foto e confira os dados. Use um fundo liso.</p>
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
  remover,
  desejar,
}: {
  peca: Peca;
  fechar: () => void;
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
          <button
            className="btn"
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
