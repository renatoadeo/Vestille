import VestilleApp from "@/components/VestilleApp";
import { JSONLD_FAQ, jsonLd } from "@/lib/seo";

export default function Home() {
  return (
    <>
      {/* Mesmas perguntas da seção "Perguntas frequentes" da página inicial */}
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(JSONLD_FAQ)} />
      <VestilleApp />
    </>
  );
}
