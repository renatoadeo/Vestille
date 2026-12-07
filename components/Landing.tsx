"use client";

/* Página inicial para quem chega sem conta: jornada de conversão (hero com o app, manifesto, três passos,
   chamada final e rodapé) na linguagem de galeria do Vestille: cantos retos, linhas de 1px, papel e champagne.
   As fotos de campanha ficam em /public/images/landing/. Enquanto um arquivo não existir, o quadro mostra
   um fallback editorial (moldura fina com o monograma), então a página nunca aparece quebrada.
   Proporção 3:4 (sugestão: 1200×1600 ou maior). */
import { useState } from "react";
import type { Peca } from "@/lib/data";
import { FAQ } from "@/lib/seo";
import { Logo, Monograma, Thumb } from "./Thumb";
import { Rodape } from "./Rodape";

function Quadro({ src, legenda, alt, className }: { src: string; legenda: string; alt: string; className?: string }) {
  const [falhou, setFalhou] = useState(false);
  return (
    <figure className={`quadro ${className ?? ""}`}>
      {falhou ? (
        <div className="quadro-vazio" role="img" aria-label={legenda}>
          <Monograma traco={1} />
          <span>{legenda}</span>
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFalhou(true)} />
      )}
    </figure>
  );
}

/** Miniatura do app num celular desenhado em linhas finas, com as peças de exemplo. */
function Mockup({ pecas }: { pecas: Peca[] }) {
  const amostra = pecas.slice(0, 9);
  return (
    <div className="mockup" aria-hidden="true">
      <div className="mockup-topo">
        <Monograma traco={2} />
        <span>VESTILLE</span>
      </div>
      <p className="mockup-titulo">Seu closet</p>
      <div className="mockup-filtros">
        <span className="on">Tudo</span>
        <span>Cima</span>
        <span>Baixo</span>
        <span>Sapatos</span>
      </div>
      <div className="mockup-grade">
        {amostra.map((p) => (
          <Thumb key={p.id} peca={p} />
        ))}
      </div>
      <div className="mockup-abas">
        <span className="on">Closet</span>
        <span>Looks</span>
        <span>Adicionar</span>
        <span>Desejos</span>
      </div>
    </div>
  );
}

const PASSOS = [
  {
    n: "01",
    titulo: "Fotografe o que já é seu",
    texto: "Fotos, prints de pedidos ou kits inteiros. O fundo sai sozinho e a leitura automática preenche cor, categoria e ocasião. Você só confere.",
    src: "/images/landing/step-flatlay.jpg",
    legenda: "Flat-lay",
    alt: "Flat-lay de alfaiataria sobre uma mesa de pedra: blazer, calça, camisa, camiseta e sapatos",
  },
  {
    n: "02",
    titulo: "Monte looks com critério",
    texto: "Um motor de regras próprio combina cores, ocasiões e clima. Peça um look para hoje ou parta da peça que você quer usar.",
    src: "/images/landing/step-editorial.jpg",
    legenda: "Editorial",
    alt: "Retrato editorial numa galeria de pedra: blazer bege, camisa branca e calça marinho",
  },
  {
    n: "03",
    titulo: "Planeje a semana e a mala",
    texto: "Sete dias sem repetir peças e uma mala enxuta com checklist. O Raio-X mostra o que trabalha e o que está parado.",
    src: "/images/landing/step-luggage.jpg",
    legenda: "Mala",
    alt: "Mala de bordo aberta com peças dobradas e um par de sapatos ao lado",
  },
];

export function Landing({ pecas, entrar, criar }: { pecas: Peca[]; entrar: () => void; criar: () => void }) {
  const irPara = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="landing">
      <header className="l-topo">
        <a className="brand" href="#" aria-label="Vestille, início">
          <Logo />
        </a>
        <nav aria-label="Página inicial">
          <button className="l-link so-largo" onClick={() => irPara("como-funciona")}>
            Como funciona
          </button>
          <a className="l-link so-largo" href="#guarda-roupa">
            Demonstração
          </a>
          <a className="l-link so-largo" href="/dicas">
            Dicas
          </a>
          <button className="l-link" onClick={entrar}>
            Entrar
          </button>
        </nav>
      </header>

      <main>
        <section className="l-hero">
          <div className="l-hero-texto">
            <p className="l-sobre">Guarda-roupa virtual com curadoria inteligente</p>
            <h1>Monte e organize seus looks com curadoria inteligente, usando o que você já tem.</h1>
            <p className="l-sub">
              Fotografe suas peças, deixe a curadoria inteligente catalogar o seu guarda-roupa e receba combinações de roupas pensadas para o seu
              dia, o seu clima e a sua agenda.
            </p>
            <div className="l-acoes">
              <button className="btn" onClick={criar}>
                Criar meu closet
              </button>
              <a className="btn ghost" href="#guarda-roupa">
                Ver demonstração
              </a>
            </div>
            <p className="l-nota">Grátis. Entrada sem senha, por link no e-mail.</p>
          </div>
          <div className="l-hero-arte">
            <Quadro
              src="/images/landing/hero-closet.jpg"
              legenda="Closet"
              alt="Closet arquitetônico em tons de pedra, com roupas neutras penduradas e sapatos alinhados"
              className="l-hero-foto"
            />
            <Mockup pecas={pecas} />
          </div>
        </section>

        <section className="l-manifesto" aria-label="Manifesto">
          <p className="l-sobre">Manifesto</p>
          <blockquote>
            Vestir bem não depende de comprar mais. Depende de enxergar o que já está no armário, com calma, critério e um pouco de método.
          </blockquote>
          <ul className="l-pilares">
            <li>
              <b>Menos</b>
              <span>peças paradas</span>
            </li>
            <li>
              <b>Mais</b>
              <span>combinações reais</span>
            </li>
            <li>
              <b>Nenhum</b>
              <span>look repetido sem querer</span>
            </li>
          </ul>
        </section>

        <section className="l-passos" id="como-funciona" aria-label="Como funciona">
          <p className="l-sobre">Como funciona</p>
          <ol>
            {PASSOS.map((p, i) => (
              <li key={p.n} className={i % 2 ? "inverso" : undefined}>
                <Quadro src={p.src} legenda={p.legenda} alt={p.alt} />
                <div className="l-passo-texto">
                  <span className="l-num">{p.n}</span>
                  <h2>{p.titulo}</h2>
                  <p>{p.texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="l-faq" id="perguntas" aria-labelledby="faq-titulo">
          <p className="l-sobre">Perguntas frequentes</p>
          <h2 id="faq-titulo">Tudo o que você precisa saber antes de começar.</h2>
          <div className="l-faq-lista">
            {FAQ.map((f, i) => (
              <details key={f.pergunta} open={i === 0}>
                <summary>{f.pergunta}</summary>
                <p>{f.resposta}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="l-chamada" aria-label="Comece agora">
          <Monograma traco={1} />
          <h2>Seu closet, finalmente em ordem.</h2>
          <p>Comece com cinco peças. Em minutos você já tem os primeiros looks.</p>
          <div className="l-acoes">
            <button className="btn inverso" onClick={criar}>
              Criar meu closet
            </button>
            <a className="btn ghost inverso" href="#guarda-roupa">
              Explorar a demonstração
            </a>
          </div>
        </section>
      </main>

      <Rodape
        nav={
          <>
            <button className="l-link" onClick={() => irPara("como-funciona")}>
              Como funciona
            </button>
            <button className="l-link" onClick={() => irPara("perguntas")}>
              Perguntas
            </button>
            <a className="l-link" href="#guarda-roupa">
              Demonstração
            </a>
            <button className="l-link" onClick={entrar}>
              Entrar
            </button>
          </>
        }
      />
    </div>
  );
}
