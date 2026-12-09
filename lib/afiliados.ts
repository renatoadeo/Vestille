// Links de afiliado: acrescenta os parâmetros de cada programa ao endereço original da loja.
// Função pura: domínio fora da lista ou endereço inválido volta exatamente como veio.

const ML_WORD = process.env.NEXT_PUBLIC_AFILIADO_ML_WORD || "renatoadeo";
const ML_TOOL = process.env.NEXT_PUBLIC_AFILIADO_ML_TOOL || "64834638";
const SHEIN_ID = process.env.NEXT_PUBLIC_AFILIADO_SHEIN_ID || "5035037045";
const SHOPEE_ID = process.env.NEXT_PUBLIC_AFILIADO_SHOPEE_ID || "18364490713";

const DOMINIOS_ML = ["mercadolivre.com.br", "produto.mercadolivre.com.br"];
const DOMINIOS_SHEIN = ["shein.com", "br.shein.com", "m.shein.com"];
const DOMINIOS_SHOPEE = ["shopee.com.br"];

export function gerarLinkAfiliado(urlOriginal: string): string {
  try {
    const url = new URL(urlOriginal);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");

    if (DOMINIOS_ML.includes(host)) {
      url.searchParams.set("matt_word", ML_WORD);
      url.searchParams.set("matt_tool", ML_TOOL);
      return url.toString();
    }
    if (DOMINIOS_SHEIN.includes(host)) {
      url.searchParams.set("affiliateID", SHEIN_ID);
      url.searchParams.set("aff_id", SHEIN_ID);
      return url.toString();
    }
    if (DOMINIOS_SHOPEE.includes(host) && SHOPEE_ID) {
      url.searchParams.set("af_siteid", SHOPEE_ID);
      return url.toString();
    }
    return urlOriginal;
  } catch {
    return urlOriginal;
  }
}
