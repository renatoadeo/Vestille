/* Topo das páginas de guias: mesma linguagem da página inicial, com links de volta para o app. */
import { Logo } from "./Thumb";

export function GuiaTopo() {
  return (
    <header className="l-topo">
      <a className="brand" href="/" aria-label="Vestille, página inicial">
        <Logo />
      </a>
      <nav aria-label="Guias">
        <a className="l-link so-largo" href="/dicas">
          Dicas de estilo
        </a>
        <a className="l-link" href="/">
          Testar o Vestille
        </a>
      </nav>
    </header>
  );
}

export function ChamadaGuia({ texto }: { texto: string }) {
  return (
    <aside className="guia-cta" aria-label="Teste o Vestille">
      <p>{texto}</p>
      <a className="btn" href="/">
        Criar meu closet grátis
      </a>
      <a className="l-link" style={{ color: "var(--ivory)" }} href="/#guarda-roupa">
        Ver a demonstração
      </a>
    </aside>
  );
}
