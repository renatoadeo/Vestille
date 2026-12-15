"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  type Categoria,
  type NovaPeca,
  CATEGORIAS,
  CORES,
  FILTROS,
  OCASIOES,
  ROTULO_CATEGORIA,
  SLOT_DA_CATEGORIA,
  SUBCATEGORIAS,
  lojaUrl,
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
import { Desejos } from "./Desejos";
import { CustoUso } from "./CustoUso";
import { BotaoUseiHoje, type UsarHoje } from "./UseiHoje";
import { useClima } from "@/lib/useClima";
import { formatarReais, lerPreco } from "@/lib/custoUso";

type Aba = "guarda-roupa" | "looks" | "adicionar" | "desejos";
const ABAS: Aba[] = ["guarda-roupa", "looks", "adicionar", "desejos"];
/** Dentro de Looks: montar, planejar a semana ou fazer a mala. */
type Vista = "montar" | "semana" | "mala" | "pecas" | "raio-x" | "custo-uso";

export default function VestilleApp() {
  const acervo = useAcervo();
  const clima = useClima(acervo.sessao?.user.id ?? null);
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
      } else if (h === "raio-x" || h === "custo-uso") {
        setAba("guarda-roupa");
        setVista(h);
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
  /** A peça aberta com os dados mais recentes (o contador de usos muda com o "Usei hoje"). */
  const abertaAtual = aberta ? (acervo.pecas.find((p) => p.id === aberta.id) ?? aberta) : null;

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
                  <a href="#guarda-roupa" aria-current={vista !== "raio-x" && vista !== "custo-uso" ? "page" : undefined}>
                    Peças
                  </a>
                  <a href="#raio-x" aria-current={vista === "raio-x" ? "page" : undefined}>
                    Raio-X
                  </a>
                  <a href="#custo-uso" aria-current={vista === "custo-uso" ? "page" : undefined}>
                    Custo por uso
                  </a>
                </nav>
              )}
              {aba === "guarda-roupa" && vista !== "raio-x" && vista !== "custo-uso" && (
                <GuardaRoupa
                  pecas={acervo.pecas}
                  abrir={setAberta}
                  usadasHoje={acervo.usadasHoje}
                  usar={acervo.usarHoje}
                  avisar={avisar}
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
              {aba === "guarda-roupa" && vista === "custo-uso" && (
                <CustoUso pecas={acervo.pecas} abrir={setAberta} usadasHoje={acervo.usadasHoje} usar={acervo.usarHoje} avisar={avisar} />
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
                  clima={clima}
                  usadasHoje={acervo.usadasHoje}
                  usar={acervo.usarHoje}
                  avisar={avisar}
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
                  clima={clima}
                  usadasHoje={acervo.usadasHoje}
                  usar={acervo.usarHoje}
                  sessao={acervo.sessao}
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
              {aba === "desejos" && (
                <Desejos
                  desejos={acervo.desejos}
                  pecas={acervo.pecas}
                  regras={logado ? acervo.regras : REGRAS_EXEMPLO}
                  token={acervo.sessao?.access_token}
                  entrar={() => abrirConta()}
                  salvar={(novos) => {
                    acervo.adicionarDesejos(novos);
                    avisar(novos.length === 1 ? "Adicionada à lista de desejos" : `${novos.length} peças na lista de desejos`);
                  }}
                  remover={(d) => {
                    acervo.removerDesejo(d);
                    avisar("Removida da lista");
                  }}
                  mover={async (d) => {
                    const ok = await acervo.moverParaCloset(d);
                    if (ok) avisar("Peça movida para o closet");
                    return ok;
                  }}
                />
              )}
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

      {abertaAtual && (
        <DetalhePeca
          peca={abertaAtual}
          usadasHoje={acervo.usadasHoje}
          usar={acervo.usarHoje}
          avisar={avisar}
          fechar={() => setAberta(null)}
          verLooks={() => {
            setFoco(abertaAtual);
            setAberta(null);
            location.hash = "looks";
          }}
          trocarFoto={async (arquivo) => {
            const { dataUrl, semFundo } = await fotoDaPeca(arquivo);
            const nova = await acervo.trocarFoto(abertaAtual, dataUrl);
            if (nova) {
              setAberta(nova);
              avisar(semFundo ? "Foto real aplicada" : "Foto aplicada (sem recorte de fundo)");
            }
          }}
          editar={async (dados) => {
            const nova = await acervo.editarPeca(abertaAtual, dados);
            if (!nova) return false;
            setAberta(nova);
            avisar("Alterações salvas");
            return true;
          }}
          remover={() => {
            acervo.removerPeca(abertaAtual);
            setAberta(null);
            avisar("Peça removida");
          }}
          desejar={(loja, preco) => {
            acervo.adicionarDesejo({ ...abertaAtual, loja, preco, nome: `${abertaAtual.nome} (similar)` });
            avisar("Adicionada à lista de desejos");
          }}
        />
      )}
      {contaAberta && <Conta email={acervo.sessao?.user.email} modoInicial={modoConta} clima={clima} fechar={() => setContaAberta(false)} />}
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
function GuardaRoupa({
  pecas,
  abrir,
  importar,
  usadasHoje,
  usar,
  avisar,
}: {
  pecas: Peca[];
  abrir: (p: Peca) => void;
  importar: (p: NovaPeca[]) => void;
  usadasHoje: Set<string>;
  usar: UsarHoje;
  avisar: (m: string) => void;
}) {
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
            <span>“1 blazer preto, 2 camisas brancas…” A leitura automática separa cada peça.</span>
          </a>
          <a className="comecar-op" href="#adicionar">
            <b>Enviar fotos ou prints</b>
            <span>O fundo sai sozinho e a leitura automática preenche os dados.</span>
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
            <div key={p.id} className="item-card">
              <button className="item" onClick={() => abrir(p)}>
                <Thumb peca={p}>{p.status === "a caminho" && <span className="missing">a caminho</span>}</Thumb>
                <span className="nm">{p.nome}</span>
                <span className="meta">
                  {p.cor}
                  {!!p.vezes_usada && ` · ${p.vezes_usada} ${p.vezes_usada === 1 ? "uso" : "usos"}`}
                </span>
              </button>
              {p.status !== "a caminho" && <BotaoUseiHoje pecas={[p]} usadasHoje={usadasHoje} usar={usar} avisar={avisar} />}
            </div>
          ))}
        </div>
      ) : (
        <p className="empty">Nenhuma peça nesse filtro ainda.</p>
      )}
    </>
  );
}

/* ---------------- Detalhe ---------------- */
function DetalhePeca({
  peca,
  usadasHoje,
  usar,
  avisar,
  fechar,
  verLooks,
  remover,
  desejar,
  trocarFoto,
  editar,
}: {
  peca: Peca;
  usadasHoje: Set<string>;
  usar: UsarHoje;
  avisar: (m: string) => void;
  fechar: () => void;
  verLooks: () => void;
  remover: () => void;
  editar: (dados: Partial<NovaPeca>) => Promise<boolean>;
  trocarFoto: (arquivo: File) => Promise<void>;
  desejar: (loja: Loja, preco: string) => void;
}) {
  const [estadoBusca, setEstadoBusca] = useState<"nada" | "buscando" | "pronto">("nada");
  const [trocando, setTrocando] = useState(false);
  const [editando, setEditando] = useState(false);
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
        {editando ? (
          <EditarPeca peca={peca} cancelar={() => setEditando(false)} salvar={async (d) => (await editar(d)) && setEditando(false)} />
        ) : (
          <>
        <h2>{peca.nome}</h2>
        <p className="lead">
          {peca.subcategoria} · {peca.cor}
          {peca.padrao !== "liso" && ` ${peca.padrao}`} · {peca.ocasioes.join(", ")}
          {peca.status === "a caminho" && " · a caminho"}
        </p>
        <p className="uso-peca">
          {peca.vezes_usada ? `Usada ${peca.vezes_usada} ${peca.vezes_usada === 1 ? "vez" : "vezes"}` : "Ainda sem usos registrados"}
          {peca.preco_pago != null && peca.preco_pago > 0
            ? ` · paga ${formatarReais(peca.preco_pago)}${peca.vezes_usada ? ` · ${formatarReais(peca.preco_pago / peca.vezes_usada)} por uso` : ""}`
            : " · sem preço informado"}
        </p>
        <div className="row">
          <button className="btn" onClick={verLooks}>
            Looks com esta peça
          </button>
          {peca.status !== "a caminho" && <BotaoUseiHoje pecas={[peca]} usadasHoje={usadasHoje} usar={usar} avisar={avisar} pequeno={false} />}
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
          <button className="btn ghost" onClick={() => setEditando(true)}>
            Editar peça
          </button>
          <button className="btn ghost" onClick={remover}>
            Tirar do guarda-roupa
          </button>
          <button className="btn ghost" onClick={fechar}>
            Fechar
          </button>
        </div>
          </>
        )}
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

/* ---------------- Edição inline da peça ---------------- */
function EditarPeca({
  peca,
  cancelar,
  salvar,
}: {
  peca: Peca;
  cancelar: () => void;
  salvar: (dados: Partial<NovaPeca>) => Promise<unknown>;
}) {
  const [nome, setNome] = useState(peca.nome);
  const [categoria, setCategoria] = useState<Categoria>(peca.categoria);
  const [subcategoria, setSubcategoria] = useState(peca.subcategoria);
  const [cor, setCor] = useState(peca.cor);
  const [ocasioes, setOcasioes] = useState(peca.ocasioes);
  const [preco, setPreco] = useState(peca.preco_pago != null ? peca.preco_pago.toFixed(2).replace(".", ",") : "");
  const [salvando, setSalvando] = useState(false);
  // Ocasiões do app mais as que a peça já tem (texto livre de cada pessoa)
  const opcoes = [...OCASIOES, ...peca.ocasioes.filter((o) => !OCASIOES.includes(o))];
  const cores = CORES[cor] ? Object.keys(CORES) : [cor, ...Object.keys(CORES)];
  return (
    <form
      className="editar-peca"
      onSubmit={async (e) => {
        e.preventDefault();
        setSalvando(true);
        try {
          await salvar({
            nome: nome.trim(),
            categoria,
            tipo_slot: SLOT_DA_CATEGORIA[categoria],
            subcategoria: subcategoria.trim(),
            cor,
            ocasioes,
            preco_pago: lerPreco(preco),
          });
        } finally {
          setSalvando(false);
        }
      }}
    >
      <input type="text" className="rascunho-nome" aria-label="Nome" placeholder="Nome da peça" value={nome} onChange={(e) => setNome(e.target.value)} />
      <div className="form compacto">
        <label className="f">
          Categoria
          <select
            value={categoria}
            onChange={(e) => {
              const c = e.target.value as Categoria;
              setCategoria(c);
              if (!SUBCATEGORIAS[c].includes(subcategoria)) setSubcategoria(SUBCATEGORIAS[c][0]);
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
          <input type="text" list="editar-subs" value={subcategoria} onChange={(e) => setSubcategoria(e.target.value)} />
          <datalist id="editar-subs">
            {SUBCATEGORIAS[categoria].map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>
        <label className="f">
          Cor
          <select value={cor} onChange={(e) => setCor(e.target.value)}>
            {cores.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label className="f">
          Preço pago (R$)
          <input
            type="text"
            inputMode="decimal"
            placeholder="Ex.: 89,90"
            value={preco}
            onChange={(e) => setPreco(e.target.value)}
            aria-describedby="preco-ajuda"
          />
          <small id="preco-ajuda" className="note">
            Opcional. Usado no custo por uso.
          </small>
        </label>
        <fieldset className="f full ocs">
          <legend>Ocasião</legend>
          <div className="chips">
            {opcoes.map((o) => {
              const marcada = ocasioes.includes(o);
              return (
                <button
                  key={o}
                  type="button"
                  className="chip"
                  aria-pressed={marcada}
                  onClick={() => setOcasioes(marcada ? ocasioes.filter((x) => x !== o) : [...ocasioes, o])}
                >
                  {o}
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>
      <div className="row">
        <button className="btn" type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : "Salvar alterações"}
        </button>
        <button className="btn ghost" type="button" onClick={cancelar} disabled={salvando}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
