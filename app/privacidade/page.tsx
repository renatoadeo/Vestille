import type { Metadata } from "next";
import { CONTATO_URL, EMPRESA_LEGAL, PaginaLegal } from "@/components/Legal";

export const metadata: Metadata = {
  title: "Política de Privacidade",
  description: "Como o Vestille trata fotos e dados pessoais, de acordo com a LGPD.",
  alternates: { canonical: "/privacidade" },
};

export default function Privacidade() {
  return (
    <PaginaLegal
      titulo="Política de Privacidade"
      intro={
        <>
          Esta Política explica como {EMPRESA_LEGAL} (“Mercadoria Livre”, “nós”) trata dados pessoais no Vestille, de acordo
          com a Lei Geral de Proteção de Dados Pessoais (LGPD, Lei nº 13.709/2018). Ela complementa os{" "}
          <a href="/termos">Termos de Uso</a>.
        </>
      }
    >
      <section>
        <h2>1. Modo visitante e conta</h2>
        <ul>
          <li>
            <b>Visitante (sem conta):</b> as peças, os looks e as preferências ficam guardados só no aparelho, no
            armazenamento local do navegador. Não recebemos esse closet em nossos servidores. Limpar os dados do navegador
            apaga o closet.
          </li>
          <li>
            <b>Conta:</b> com e-mail e senha (ou link de acesso por e-mail), o closet é guardado na nuvem, ligado à conta, e
            fica disponível em outros aparelhos.
          </li>
        </ul>
      </section>

      <section>
        <h2>2. Quais dados tratamos</h2>
        <ul>
          <li><b>Cadastro:</b> e-mail e senha. A senha é guardada de forma criptografada pelo serviço de autenticação.</li>
          <li><b>Closet:</b> fotos de peças e prints enviados, já com o fundo recortado, e os dados de cada peça, como categoria, cor, ocasiões, preço pago e quantas vezes foi usada.</li>
          <li><b>Looks, planejamento e lista de desejos:</b> combinações salvas, agenda da semana e links de lojas.</li>
          <li><b>Provador Virtual:</b> a foto de corpo inteiro que o Usuário escolhe enviar como foto base e as prévias geradas a partir dela.</li>
          <li><b>Cidade:</b> a cidade escolhida para a previsão do tempo.</li>
          <li><b>Registros técnicos:</b> registros de acesso necessários para segurança e para cumprir o Marco Civil da Internet.</li>
        </ul>
      </section>

      <section>
        <h2>3. Para que usamos</h2>
        <ul>
          <li>Organizar o closet, montar looks, planejar a semana e mostrar o custo por uso (execução do serviço).</li>
          <li>Manter a conta, a segurança e o suporte (execução do serviço e legítimo interesse).</li>
          <li>Cumprir obrigações legais.</li>
        </ul>
        <p>Não vendemos dados pessoais e não usamos as fotos do Usuário para publicidade.</p>
      </section>

      <section>
        <h2>4. Fotos, recorte de fundo e inteligência artificial</h2>
        <ul>
          <li>
            O recorte do fundo das fotos é feito no próprio aparelho do Usuário, com modelos abertos de inteligência
            artificial executados no navegador, antes de qualquer envio.
          </li>
          <li>
            Para quem tem conta, fotos, prints e listas podem ser enviados a um provedor de inteligência artificial (Google
            Gemini) para identificar as peças e seus atributos. O parecer do provador de compras usa só os atributos das
            peças, sem fotos.
          </li>
          <li>
            No Provador Virtual, a foto base e as fotos das peças são enviadas ao mesmo provedor para gerar a prévia do look.
            A foto base e as prévias ficam em armazenamento privado, acessível só pela conta do Usuário.
          </li>
          <li>O conteúdo é enviado apenas para processar o pedido do Usuário e prestar o serviço.</li>
        </ul>
      </section>

      <section>
        <h2>5. Onde guardamos e com quem compartilhamos</h2>
        <p>Somente com fornecedores necessários para o serviço funcionar, que tratam os dados em nosso nome:</p>
        <ul>
          <li>Supabase: autenticação, banco de dados e armazenamento das fotos, com regras que só deixam cada conta ler e gravar o que é dela;</li>
          <li>Vercel: hospedagem do site;</li>
          <li>Google: inteligência artificial;</li>
          <li>Open-Meteo: busca de cidades e previsão do tempo, consultadas direto do aparelho com o nome da cidade e suas coordenadas.</li>
        </ul>
        <p>
          Ao abrir um link da lista de desejos, o Usuário vai para o site da loja, que segue a sua própria política de
          privacidade. Também podemos compartilhar dados quando a lei ou uma ordem judicial exigir.
        </p>
      </section>

      <section>
        <h2>6. Transferência internacional</h2>
        <p>
          Alguns fornecedores podem processar dados fora do Brasil. Nesses casos, adotamos as garantias previstas na LGPD,
          como cláusulas contratuais com padrões adequados de proteção.
        </p>
      </section>

      <section>
        <h2>7. Por quanto tempo guardamos</h2>
        <p>
          Guardamos os dados enquanto a conta estiver ativa. Uma peça apagada no app tem a foto removida do armazenamento.
          Quando a conta é excluída, apagamos o closet e as imagens, salvo o que a lei obrigar a guardar.
        </p>
      </section>

      <section>
        <h2>8. Cookies e armazenamento local</h2>
        <p>
          Usamos o armazenamento local do navegador para manter a sessão, o closet do visitante e preferências como a cidade
          e a previsão em cache. Não usamos cookies de publicidade.
        </p>
      </section>

      <section>
        <h2>9. Seus direitos</h2>
        <p>Pela LGPD, o titular pode pedir, a qualquer momento:</p>
        <ul>
          <li>confirmação de que tratamos seus dados e acesso a eles;</li>
          <li>correção de dados incompletos, inexatos ou desatualizados;</li>
          <li>exclusão da conta, do closet e de todas as imagens;</li>
          <li>portabilidade e informações sobre com quem compartilhamos;</li>
          <li>revogação do consentimento, quando o tratamento depender dele.</li>
        </ul>
        <p>
          Peças e fotos podem ser apagadas pelo próprio Usuário no app. A exclusão da conta inteira e os demais pedidos são
          feitos pelo canal de contato abaixo.
        </p>
      </section>

      <section>
        <h2>10. Crianças e adolescentes</h2>
        <p>O Vestille não é destinado a menores de 18 anos.</p>
      </section>

      <section>
        <h2>11. Alterações desta Política</h2>
        <p>Podemos atualizar esta Política. A data de vigência fica no topo da página, e mudanças relevantes serão avisadas no app.</p>
      </section>

      <section>
        <h2>12. Contato e encarregado de dados</h2>
        <p>
          Pedidos sobre dados pessoais e dúvidas sobre esta Política podem ser enviados pela{" "}
          <a href={CONTATO_URL}>página de contato da Mercadoria Livre</a>.
        </p>
      </section>
    </PaginaLegal>
  );
}
