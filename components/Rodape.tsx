/* Rodapé institucional da página inicial, dos guias e das páginas legais: marca, links, guias de estilo,
   links jurídicos e a identificação da empresa.
   `nav` recebe os links próprios de cada página (na inicial são botões que rolam a tela ou abrem o acesso). */
import { GUIAS } from "@/lib/dicas";
import { Logo } from "./Thumb";

/** Contato: a página de contato da Mercadoria Livre (o Vestille não tem canal próprio). */
export const CONTATO_URL = "https://mercadorialivre.com.br/#contato";

export function Rodape({ nav }: { nav?: React.ReactNode }) {
  return (
    <footer className="l-rodape">
      <div className="l-rodape-marca">
        <a href="/" aria-label="Vestille, página inicial" className="brand">
          <Logo />
        </a>
        <p>Monte seu look</p>
      </div>
      <nav aria-label="Rodapé">
        {nav}
        <a className="l-link" href="/dicas">
          Dicas de estilo
        </a>
      </nav>
      <nav className="l-rodape-guias" aria-label="Guias de estilo">
        <p className="l-sobre">Guias</p>
        <ul>
          {GUIAS.map((g) => (
            <li key={g.slug}>
              <a href={`/dicas/${g.slug}`}>{g.curto}</a>
            </li>
          ))}
        </ul>
      </nav>
      <p className="l-legal">
        <a href="/termos">Termos de Uso</a> · <a href="/privacidade">Política de Privacidade</a> ·{" "}
        <a href={CONTATO_URL} target="_blank" rel="noopener">
          Contato
        </a>
      </p>
      <p className="l-copy">
        © 2026 Vestille · Um produto{" "}
        <a href="https://mercadorialivre.com.br" target="_blank" rel="noopener">
          Mercadoria Livre
        </a>{" "}
        · CNPJ 70.757.974/0001-08 · Presidente Prudente/SP
      </p>
    </footer>
  );
}
