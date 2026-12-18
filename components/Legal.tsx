/* Moldura das páginas públicas /termos e /privacidade: mesmo topo, tipografia e rodapé dos guias. */
import { GuiaTopo } from "./GuiaTopo";
import { Rodape } from "./Rodape";
import { MARCA_MAE } from "@/lib/seo";

/** Data de vigência dos Termos de Uso e da Política de Privacidade. */
export const VIGENCIA_LEGAL = "18 de dezembro de 2026";

/** Identificação da empresa responsável, usada nos textos legais. */
export const EMPRESA_LEGAL = `${MARCA_MAE.legalName}, inscrita no CNPJ sob o nº ${MARCA_MAE.taxID}, com sede em ${MARCA_MAE.address.addressLocality}/${MARCA_MAE.address.addressRegion}`;

/** Canal de contato: a página de contato da Mercadoria Livre (o Vestille não tem canal próprio). */
export const CONTATO_URL = "https://mercadorialivre.com.br/#contato";

export function PaginaLegal({ titulo, intro, children }: { titulo: string; intro: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="landing guia-pagina">
      <GuiaTopo />
      <main className="guia">
        <article>
          <p className="guia-trilha">
            <a href="/">Vestille</a> / Vigente a partir de {VIGENCIA_LEGAL}
          </p>
          <h1>{titulo}</h1>
          <p className="guia-intro">{intro}</p>
          {children}
        </article>
      </main>
      <Rodape />
    </div>
  );
}
