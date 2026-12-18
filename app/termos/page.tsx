import type { Metadata } from "next";
import { CONTATO_URL, EMPRESA_LEGAL, PaginaLegal } from "@/components/Legal";
import { MARCA_MAE } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Termos de Uso",
  description: "Condições de uso do Vestille, o guarda-roupa virtual da Mercadoria Livre.",
  alternates: { canonical: "/termos" },
};

export default function Termos() {
  return (
    <PaginaLegal
      titulo="Termos de Uso"
      intro={
        <>
          Estes Termos regulam o uso do Vestille, plataforma oferecida por {EMPRESA_LEGAL} (“Mercadoria Livre”, “nós”). Ao
          usar o Vestille, com ou sem conta, você (“Usuário”) declara que leu e concorda com estes Termos e com a nossa{" "}
          <a href="/privacidade">Política de Privacidade</a>.
        </>
      }
    >
      <section>
        <h2>1. O serviço</h2>
        <p>
          O Vestille é uma plataforma digital de guarda-roupa virtual. Com ele, o Usuário cadastra as peças que tem, monta
          looks, planeja o que vestir na semana com a previsão do tempo, acompanha o custo por uso das peças e organiza uma
          lista de desejos. Alguns recursos usam inteligência artificial para identificar peças em fotos e listas e para dar
          sugestões, que podem conter erros e servem apenas como apoio.
        </p>
      </section>

      <section>
        <h2>2. Uso sem conta e com conta</h2>
        <ul>
          <li>Sem conta, como visitante, o closet fica salvo só no aparelho e no navegador usados, e alguns recursos não ficam disponíveis.</li>
          <li>Com conta, o closet é guardado na nuvem e pode ser acessado em outros aparelhos. O Usuário responde pela guarda da sua senha e pelo uso da conta.</li>
        </ul>
      </section>

      <section>
        <h2>3. Imagens enviadas pelo Usuário</h2>
        <ul>
          <li>O Usuário declara ter o direito de usar as fotos e os prints que envia.</li>
          <li>
            As imagens continuam sendo do Usuário. Ele nos autoriza a armazená-las e processá-las apenas para o funcionamento
            do seu closet pessoal, como recortar o fundo, identificar a peça, montar looks e gerar a prévia do Provador
            Virtual.
          </li>
          <li>Não usamos as imagens do Usuário para publicidade nem as tornamos públicas.</li>
          <li>O Usuário pode apagar uma peça e a respectiva foto a qualquer momento, no próprio app.</li>
        </ul>
      </section>

      <section>
        <h2>4. Lista de desejos, lojas e links de afiliados</h2>
        <ul>
          <li>
            Links de lojas na lista de desejos podem ser links de afiliados: podemos receber comissão por compras feitas a
            partir deles, sem custo adicional para o Usuário.
          </li>
          <li>
            As compras são feitas diretamente nas lojas, que são terceiras. Preço, estoque, pagamento, entrega, troca e
            garantia são de responsabilidade de cada loja, e não do Vestille.
          </li>
          <li>Preços e dados de produtos exibidos no Vestille vêm das lojas e podem mudar ou estar desatualizados.</li>
        </ul>
      </section>

      <section>
        <h2>5. Uso adequado</h2>
        <p>O Usuário se compromete a não:</p>
        <ul>
          <li>enviar conteúdo ilícito, ofensivo, com nudez ou que viole direitos de terceiros, inclusive imagem e direitos autorais;</li>
          <li>enviar fotos de outras pessoas sem autorização delas;</li>
          <li>tentar acessar dados de outros usuários, burlar limites técnicos ou sobrecarregar a plataforma;</li>
          <li>copiar, revender ou fazer engenharia reversa do software.</li>
        </ul>
        <p>O descumprimento pode levar à remoção do conteúdo e à suspensão ou ao encerramento da conta.</p>
      </section>

      <section>
        <h2>6. Disponibilidade</h2>
        <p>
          O Vestille é oferecido como está. Trabalhamos para mantê-lo disponível, mas ele pode passar por manutenções,
          mudanças de recursos ou interrupções de terceiros, como hospedagem, previsão do tempo e provedores de inteligência
          artificial.
        </p>
      </section>

      <section>
        <h2>7. Propriedade intelectual</h2>
        <p>
          O software, a marca Vestille, as ilustrações e os textos da plataforma pertencem à Mercadoria Livre. As fotos e os
          dados do closet pertencem ao Usuário.
        </p>
      </section>

      <section>
        <h2>8. Limitação de responsabilidade</h2>
        <p>
          Na extensão permitida pela lei, a Mercadoria Livre não responde por compras feitas em lojas terceiras, por
          sugestões de looks ou de compra seguidas pelo Usuário, nem por danos indiretos ou lucros cessantes.
        </p>
      </section>

      <section>
        <h2>9. Dados pessoais</h2>
        <p>
          O tratamento de dados pessoais segue a nossa <a href="/privacidade">Política de Privacidade</a> e a Lei Geral de
          Proteção de Dados Pessoais (LGPD).
        </p>
      </section>

      <section>
        <h2>10. Alterações destes Termos</h2>
        <p>
          Podemos atualizar estes Termos. A data de vigência fica no topo da página, e mudanças relevantes serão avisadas no
          app. Continuar usando o Vestille depois da vigência significa concordar com a nova versão.
        </p>
      </section>

      <section>
        <h2>11. Lei aplicável e foro</h2>
        <p>
          Estes Termos seguem as leis brasileiras. Fica eleito o foro do domicílio do Usuário quando ele for consumidor; nos
          demais casos, o foro da comarca de {MARCA_MAE.address.addressLocality}/{MARCA_MAE.address.addressRegion}.
        </p>
      </section>

      <section>
        <h2>12. Contato</h2>
        <p>
          Dúvidas sobre estes Termos podem ser enviadas pela <a href={CONTATO_URL}>página de contato da Mercadoria Livre</a>.
        </p>
      </section>
    </PaginaLegal>
  );
}
