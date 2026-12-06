/* Links de produto: o nome da peça costuma estar no próprio endereço.
   Shopee:  shopee.com.br/Camisa-Linho-Feminina-Bege-i.123.456
   Shein:   br.shein.com/Vestido-Midi-Floral-p-123456.html
   ML:      produto.mercadolivre.com.br/MLB-123456-calca-alfaiataria-preta-_JM
            www.mercadolivre.com.br/blazer-alfaiataria/p/MLB123456
   Serve de plano B quando a loja bloqueia a leitura da página, e para quem está sem conta. */

/** Tira um endereço de dentro do texto de compartilhar ("Olha isso na Shopee! https://…"). */
export function extrairLink(texto: string): string | null {
  return /https?:\/\/[^\s"'<>]+/i.exec(texto)?.[0] ?? null;
}

export function tituloDoEndereco(url: string): string {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return "";
  }
  const trechos = u.pathname
    .split("/")
    .map((t) => {
      try {
        return decodeURIComponent(t);
      } catch {
        return t;
      }
    })
    .map((t) =>
      t
        .replace(/\.html?$/i, "")
        .replace(/-i\.\d+\.\d+$/i, "") // Shopee
        .replace(/-p-\d+(-cat-\d+)?$/i, "") // Shein
        .replace(/^MLB-?\d+-?/i, "") // Mercado Livre
        .replace(/-_J[MP]$/i, "")
        .replace(/_[A-Z]{2,}.*$/, ""),
    )
    .filter((t) => /[a-zà-ú]{3,}/i.test(t) && /[-_ ]/.test(t) && !/^(p|item|produto|product)$/i.test(t));
  const melhor = trechos.sort((a, b) => b.length - a.length)[0];
  if (!melhor) return "";
  const texto = melhor.replace(/[-_+]+/g, " ").replace(/\s+/g, " ").trim();
  return texto.charAt(0).toUpperCase() + texto.slice(1).toLowerCase();
}
