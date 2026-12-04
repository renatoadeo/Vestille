"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  type NovaPeca,
  FILTROS,
  ROTULO_CATEGORIA,
  lojaUrl,
  type Desejo,
  type Loja,
  type Peca,
} from "@/lib/data";
import { REGRAS_EXEMPLO } from "@/lib/regrasExemplo";
import { supabase, veioRedefinirSenha } from "@/lib/supabase";
import { useAcervo } from "@/lib/useAcervo";
import { Logo, Thumb } from "./Thumb";
import { Assinatura } from "./RegistrarSW";
import { Montar } from "./Montar";
import { Adicionar, type ModoAdicionar } from "./Adicionar";
import { Basicas } from "./Basicas";
import { fotoDaPeca } from "@/lib/fotoReal";
import { prepararRecorte } from "@/lib/recorte";
import { ACEITOS } from "@/lib/imagem";
import { Planejar } from "./Planejar";
import { RaioX } from "./RaioX";
import { Landing } from "./Landing";
import { Conta, type ModoConta } from "./Conta";

type Aba = "guarda-roupa" | "looks" | "adicionar" | "desejos";
const ABAS: Aba[] = ["guarda-roupa", "looks", "adicionar", "desejos"];
/** Dentro de Looks: montar, planejar a semana ou fazer a mala. */
type Vista = "montar" | "semana" | "mala" | "pecas" | "raio-x";

export default function VestilleApp() {
  const acervo = useAcervo();
  const [aba, setAba] = useState<Aba>("guarda-roupa");
  const [vista, setVista] = useState<Vista>("montar");
  const [modoAdicionar, setModoAdicionar] = useState<ModoAdicionar>("fotos");
  const [aviso, setAviso] = useState<string | null>(null);
  const [aberta, setAberta] = useState<Peca | null>(null);
  const [foco, setFoco] = useState<Peca | null>(null);
  const [contaAberta, setContaAberta] = useState(false);
  /** Modo do modal de acesso: "nova-senha" quando a pessoa chega pelo link de redefinição. */
  const [modoConta, setModoConta] = useState<ModoConta>(veioRedefinirSenha ? "nova-senha" : "entrar");

  useEffect(() => {
    if (veioRedefinirSenha) setContaAberta(true);
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === "PASSWORD_RECOVERY") {
        setModoConta("nova-senha");
        setContaAberta(true);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const abrirConta = (modo: ModoConta = "entrar") => {
    setModoConta(modo);
    setContaAberta(true);
  };
  /** Endereço sem seção (vestille.com.br puro): visitante vê a página inicial.
      Começa como true para a página inicial sair pronta do servidor (é o que o Google lê). */
  const [inicio, setInicio] = useState(true);

  useEffect(() => {
    const lerHash = () => {
      const h = location.hash.slice(1);
      setInicio(h === "");
      if (h === "semana" || h === "mala") {
        setAba("looks");
        setVista(h);
      } else if (h === "lista" || h === "basicos") {
        setAba("adicionar");
        setModoAdicionar(h);
      } else if (h === "raio-x") {
        setAba("guarda-roupa");
        setVista("raio-x");
      } else {
        const a = ABAS.includes(h as Aba) ? (h as Aba) : "guarda-roupa";
        setAba(a);
        if (a === "adicionar") setModoAdicionar("fotos");
        setVista(a === "guarda-roupa" ? "pecas" : "montar");
      }
      setAberta(null); // mudar de seção fecha a peça aberta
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

  // O script do <head> esconde a página inicial de quem tem sessão salva ou abriu uma seção;
  // depois que a sessão foi conferida, a decisão passa a ser só daqui.
  useEffect(() => {
    if (acervo.pronto) delete document.documentElement.dataset.app;
  }, [acervo.pronto]);

  // Quem chega sem conta vê a página inicial; quem já entrou vai direto para o closet
  if (inicio && (!acervo.pronto || !logado))
    return (
      <>
        <Landing pecas={acervo.pecas} entrar={() => abrirConta()} criar={() => abrirConta("criar")} />
        {contaAberta && <Conta modoInicial={modoConta} fechar={() => setContaAberta(false)} />}
      </>
    );

  return (
    <>
      <div className="app">
        <header>
          <a className="brand" href={logado ? "#guarda-roupa" : "#"}>
            <Logo />
          </a>
          <nav className="topo" aria-label="Seções">
            {ROTULOS.map(([a, rotulo]) => (
              <a key={a} href={`#${a}`} aria-current={a === aba ? "page" : undefined}>
                {rotulo}
              </a>
            ))}
          </nav>
          <button className="conta" onClick={() => abrirConta()}>
            {logado ? "Minha conta" : "Entrar"}
          </button>
        </header>
        {!logado && acervo.pronto && (
          <p className="faixa">
            Você está vendo peças de exemplo, salvas só neste aparelho.{" "}
            <button className="link" onClick={() => abrirConta()}>
              Entre
            </button>{" "}
            para guardar seu closet na nuvem.
          </p>
        )}
        <main>
          {!acervo.pronto ? (
            <p className="empty">Carregando seu closet…</p>
          ) : (
            <>
              {aba === "guarda-roupa" && (
                <nav className="subabas" aria-label="Closet">
                  <a href="#guarda-roupa" aria-current={vista !== "raio-x" ? "page" : undefined}>
                    Peças
                  </a>
                  <a href="#raio-x" aria-current={vista === "raio-x" ? "page" : undefined}>
                    Raio-X
                  </a>
                </nav>
              )}
              {aba === "guarda-roupa" && vista !== "raio-x" && (
                <GuardaRoupa
                  pecas={acervo.pecas}
                  abrir={setAberta}
                  importar={(novas) => {
                    acervo.adicionarPecas(novas);
                    avisar(novas.length === 1 ? "Peça importada" : `${novas.length} peças importadas`);
                    window.scrollTo(0, 0);
                  }}
                />
              )}
              {aba === "guarda-roupa" && vista === "raio-x" && (
                <RaioX
                  pecas={acervo.pecas}
                  regras={logado ? acervo.regras : REGRAS_EXEMPLO}
                  salvos={acervo.salvos}
                  conta={acervo.sessao?.user.id ?? "visitante"}
                  abrir={setAberta}
                />
              )}
              {aba === "looks" && (
                <nav className="subabas" aria-label="Looks">
                  {(
                    [
                      ["looks", "montar", "Montar"],
                      ["semana", "semana", "Semana"],
                      ["mala", "mala", "Mala"],
                    ] as const
                  ).map(([h, v, r]) => (
                    <a key={v} href={`#${h}`} aria-current={vista === v ? "page" : undefined}>
                      {r}
                    </a>
                  ))}
                </nav>
              )}
              {aba === "looks" && (vista === "semana" || vista === "mala") && (
                <Planejar
                  vista={vista}
                  pecas={acervo.pecas}
                  regras={logado ? acervo.regras : REGRAS_EXEMPLO}
                  conta={acervo.sessao?.user.id ?? "visitante"}
                />
              )}
              {aba === "looks" && vista !== "semana" && vista !== "mala" && (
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
                  modo={modoAdicionar}
                  token={acervo.sessao?.access_token}
                  entrar={() => abrirConta()}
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
          <NavLink aba="guarda-roupa" atual={aba} rotulo="Closet">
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
          trocarFoto={async (arquivo) => {
            const { dataUrl, semFundo } = await fotoDaPeca(arquivo);
            const nova = await acervo.trocarFoto(aberta, dataUrl);
            if (nova) {
              setAberta(nova);
              avisar(semFundo ? "Foto real aplicada" : "Foto aplicada (sem recorte de fundo)");
            }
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
      {contaAberta && <Conta email={acervo.sessao?.user.email} modoInicial={modoConta} fechar={() => setContaAberta(false)} />}
      {aviso && (
        <div className="toast" role="status">
          {aviso}
        </div>
      )}
    </>
  );
}

const ROTULOS: [Aba, string][] = [
  ["guarda-roupa", "Closet"],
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

/* ---------------- Guarda-roupa ---------------- */
function GuardaRoupa({ pecas, abrir, importar }: { pecas: Peca[]; abrir: (p: Peca) => void; importar: (p: NovaPeca[]) => void }) {
  const [filtro, setFiltro] = useState("Tudo");
  const lista = pecas.filter((p) => filtro === "Tudo" || ROTULO_CATEGORIA[p.categoria] === filtro);
  if (!pecas.length)
    return (
      <>
        <h1>Seu closet</h1>
        <p className="lead">Seu closet está vazio. Comece em segundos, sem tirar nenhuma foto: marque as peças que você já tem ou escreva uma lista.</p>
        <div className="comecar">
          <a className="comecar-op" href="#lista">
            <b>Escrever lista</b>
            <span>“1 blazer preto, 2 camisas brancas…” A IA separa cada peça.</span>
          </a>
          <a className="comecar-op" href="#adicionar">
            <b>Enviar fotos ou prints</b>
            <span>O fundo sai sozinho e a IA preenche os dados.</span>
          </a>
        </div>
        <h2 className="sec">Começar com peças básicas</h2>
        <Basicas importar={importar} />
      </>
    );
  return (
    <>
      <h1>Seu closet</h1>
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
  trocarFoto,
}: {
  peca: Peca;
  fechar: () => void;
  verLooks: () => void;
  remover: () => void;
  trocarFoto: (arquivo: File) => Promise<void>;
  desejar: (loja: Loja, preco: string) => void;
}) {
  const [estadoBusca, setEstadoBusca] = useState<"nada" | "buscando" | "pronto">("nada");
  const [trocando, setTrocando] = useState(false);
  const campoFoto = useRef<HTMLInputElement>(null);
  const escolherFoto = () => {
    prepararRecorte(); // começa a baixar o removedor de fundo enquanto a pessoa escolhe
    campoFoto.current?.click();
  };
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
          <Thumb peca={peca}>{trocando && <span className="trocando"><span className="dot" />tirando o fundo</span>}</Thumb>
        </div>
        <input
          ref={campoFoto}
          type="file"
          accept={ACEITOS}
          hidden
          onChange={async (e) => {
            const arquivo = e.target.files?.[0];
            e.target.value = "";
            if (!arquivo) return;
            setTrocando(true);
            try {
              await trocarFoto(arquivo);
            } finally {
              setTrocando(false);
            }
          }}
        />
        {!peca.foto && (
          <div className="foto-real">
            <span>Ilustração. Troque por uma foto sua quando quiser.</span>
            <button className="btn small" onClick={escolherFoto} disabled={trocando}>
              Substituir por foto real
            </button>
          </div>
        )}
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
          {peca.foto && (
            <button className="btn ghost" onClick={escolherFoto} disabled={trocando}>
              Trocar foto
            </button>
          )}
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
