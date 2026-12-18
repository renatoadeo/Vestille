/* Rodapé institucional da página inicial e dos guias: marca, links, guias de estilo e o selo da marca mãe.
   `nav` recebe os links próprios de cada página (na inicial são botões que rolam a tela ou abrem o acesso). */
import { GUIAS } from "@/lib/dicas";
import { Logo } from "./Thumb";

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
      <a className="l-selo" href="https://mercadorialivre.com.br" target="_blank" rel="noopener">
        <span>Um produto</span>
        <b>Mercadoria Livre</b>
      </a>
      <p className="l-copy">
        © {new Date().getFullYear()} MERCADORIA LIVRE TECNOLOGIA E SERVICOS DIGITAIS LTDA · CNPJ 70.757.974/0001-08 · Presidente
        Prudente/SP. Todos os direitos reservados.
      </p>
    </footer>
  );
}
