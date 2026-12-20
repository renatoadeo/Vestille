/* Valida o motor de regras com um catálogo real anonimizado (81 peças) e 32 looks curados por uma consultora.
   Rodar: npm run validar */
import fs from "fs";
import path from "path";
import type { Peca } from "../lib/data";
import { avaliar, combinacoes, looksComPeca, looksComPecas, looksValidos, ocasioesDoLook, REGRAS_UNIVERSAIS, sugerirBolsa, sugerirSapatos, vetosUniversais, vetoPessoal, type Palco } from "../lib/motor";
import { REGRAS_EXEMPLO } from "../lib/regrasExemplo";

const fx = JSON.parse(fs.readFileSync(path.join(__dirname, "../tests/fixtures/catalogo-validacao.json"), "utf8"));
const pecas: Peca[] = fx.pecas;
const porId = new Map(pecas.map((p) => [p.id, p]));
const pega = (id: string | null) => (id ? porId.get(id) ?? null : null);

let falhas = 0;
for (const l of fx.looks) {
  const palco = { top: pega(l.top), bot: pega(l.bot), bl: pega(l.bl), shoe: pega(l.shoe) };
  const vetos = vetosUniversais(palco);
  const pessoal = vetoPessoal(palco, l.ocasiao, REGRAS_EXEMPLO);
  const oc = ocasioesDoLook(palco, REGRAS_EXEMPLO);
  const ok = !vetos.length && !pessoal && oc.includes(l.ocasiao);
  if (!ok) {
    falhas++;
    console.log(`✗ ${l.nome} (${l.ocasiao}): ${vetos[0] ?? pessoal ?? `ocasiões calculadas: ${oc.join(", ") || "nenhuma"}`}`);
  }
}
console.log(`Looks curados aprovados: ${fx.looks.length - falhas}/${fx.looks.length}`);

let total = 0, validas = 0;
for (const c of combinacoes(pecas)) {
  total++;
  if (!REGRAS_UNIVERSAIS.some((r) => r(c))) validas++;
}
console.log(`Combinações testadas: ${total}, aprovadas pelas regras universais: ${validas}`);

const looks = looksValidos(pecas, REGRAS_EXEMPLO);
const porOc: Record<string, number> = {};
looks.forEach((l) => l.ocasioes.forEach((o) => (porOc[o] = (porOc[o] ?? 0) + 1)));
console.log(`Looks completos (com sapato e ocasião): ${looks.length}`, porOc);

const usados = new Set(looks.map((l) => l.palco.shoe!.id));
const sapatos = pecas.filter((p) => p.tipo_slot === "shoe");
console.log(`Sapatos usados como principal: ${usados.size}/${sapatos.length}`);

const exemplo = pecas.find((p) => p.id === "bot-saia-pdp")!;
console.log(`\nLooks com "${exemplo.nome}":`);
for (const l of looksComPeca(exemplo, pecas, REGRAS_EXEMPLO))
  console.log(" •", [l.palco.top, l.palco.bot, l.palco.bl, l.palco.shoe].filter(Boolean).map((p) => p!.nome).join(" + "), "|", l.ocasioes.join(", "));

const v = avaliar({ top: pega("top-polo-azul"), bot: pega("bot-azulmarinho") }, pecas, REGRAS_EXEMPLO);
console.log(`\nPolo marinho + calça marinho → ${v.estado}: ${v.motivo}`);

/* Pacote da Lígia (19/12/2026) */
const confere = (nome: string, ok: boolean) => {
  if (!ok) falhas++;
  console.log(`${ok ? "✓" : "✗"} ${nome}`);
};
const vetado = (ids: Partial<Record<keyof Palco, string>>) => {
  const p: Palco = {};
  for (const [k, id] of Object.entries(ids)) p[k as keyof Palco] = pega(id!);
  return vetosUniversais(p).length > 0;
};
const ocs = (ids: Partial<Record<keyof Palco, string>>) => {
  const p: Palco = {};
  for (const [k, id] of Object.entries(ids)) p[k as keyof Palco] = pega(id!);
  return ocasioesDoLook(p, REGRAS_EXEMPLO);
};
console.log("\nPacote da Lígia:");
confere("Igreja nunca com calça (alfaiataria)", !ocs({ top: "top-branca", bot: "bot-preta" }).includes("Igreja"));
confere("Igreja nunca com jeans barrel", !ocs({ top: "top-branca", bot: "bot-barrel-marrom" }).includes("Igreja"));
confere("Barrel serve para trabalho e passeio", ["Trabalho", "Passeio"].every((o) => ocs({ top: "top-branca", bot: "bot-barrel-marrom" }).includes(o)));
confere("Igreja com saia continua valendo", ocs({ top: "top-branca", bot: "bot-saia-xadrez" }).includes("Igreja"));
confere("Legging só passeio", ocs({ top: "top-branca", bot: "bot-legging" }).join() === "Passeio");
confere("Legging pede tênis", vetado({ top: "top-branca", bot: "bot-legging", shoe: "sap-mocassim" }) && !vetado({ top: "top-branca", bot: "bot-legging", shoe: "sap-fila" }));
confere("Polo sem blazer e sem saia", vetado({ top: "top-polo-azul", bot: "bot-preta", bl: "bl-cinza" }) && vetado({ top: "top-polo-azul", bot: "bot-saia-xadrez" }));
confere("Veto blazer preto + marinho", vetado({ top: "top-branca", bot: "bot-azulmarinho", bl: "bl-preto" }));
confere("Veto blazer cinza + grafite/chumbo", vetado({ top: "top-branca", bot: "bot-chumbo", bl: "bl-cinza" }) && vetado({ top: "top-branca", bot: "bot-grafite", bl: "bl-cinza" }));
confere("Veto calça marrom/barrel + príncipe-de-gales café", vetado({ top: "top-branca", bot: "bot-marrom", bl: "bl-xadrez" }) && vetado({ top: "top-branca", bot: "bot-barrel-marrom", bl: "bl-xadrez" }));
confere("Veto tudo preto sem ponto de cor", vetado({ top: "top-preta", bot: "bot-preta", bl: "bl-preto", shoe: "sap-scarpin-preto" }));
confere("Veto saia estampada + blazer estampado", vetado({ top: "top-branca", bot: "bot-saia-xadrez", bl: "bl-tweed" }));
confere("Veto saia pied-de-poule cinza + blazer cinza", vetado({ top: "top-branca", bot: "bot-saia-pdp", bl: "bl-cinza" }));
confere("Vestido listrado só com blazer liso cinza ou preto", vetado({ top: "vest-listrado", bl: "bl-xadrez" }) && !vetado({ top: "vest-listrado", bl: "bl-preto" }));
confere("Off-white bloqueado com jeans, polo e midi preto", vetado({ top: "top-branca", bot: "bot-jeans", shoe: "sap-slingback-offwhite" }) && vetado({ top: "top-polo-azul", bot: "bot-preta", shoe: "sap-slingback-offwhite" }) && vetado({ top: "vest-midi", shoe: "sap-slingback-offwhite" }));
const sap = (ids: Partial<Record<keyof Palco, string>>, oc: string) => {
  const p: Palco = {};
  for (const [k, id] of Object.entries(ids)) p[k as keyof Palco] = pega(id!);
  return sugerirSapatos(p, pecas, REGRAS_EXEMPLO, oc).map((s) => s.id);
};
confere("Vestido azul liso → sapatilha caramelo", sap({ top: "vest-azul-liso" }, "Passeio")[0] === "sap-sapatilha-caramelo");
confere("Vestido listrado → sandália prata", sap({ top: "vest-listrado" }, "Passeio")[0] === "sap-sandalia-prata");
const quente = sap({ top: "top-branca", bot: "bot-caramelo", bl: "bl-preto" }, "Trabalho");
confere(`Look quente: café 1º, off-white 2º (${quente.join(", ")})`, quente[0] === "sap-slingback-cafe" && quente[1] === "sap-slingback-offwhite");
const bolsa = (ids: Partial<Record<keyof Palco, string>>, oc: string) => {
  const p: Palco = {};
  for (const [k, id] of Object.entries(ids)) p[k as keyof Palco] = pega(id!);
  return sugerirBolsa(p, pecas, oc)?.id;
};
confere("Bolsa: crossbody no jeans/passeio", bolsa({ top: "top-branca", bot: "bot-jeans" }, "Passeio") === "bag-crossbody-preta");
confere("Bolsa: tote preta em look escuro", bolsa({ top: "top-branca", bot: "bot-preta", bl: "bl-preto" }, "Trabalho") === "bag-tote-preta");
confere("Bolsa: bege estruturada em tons quentes", bolsa({ top: "top-branca", bot: "bot-caramelo" }, "Trabalho") === "bag-bege");
const aposentadas = new Set(["bag-hobo", "bag-tote-monograma", "bag-crossbody-monograma", "bag-mochila"]);
confere("Bolsas removidas nunca aparecem", !looks.some((l) => aposentadas.has(l.palco.bag?.id ?? "")));
const duas = looksComPecas([pega("top-branca")!, pega("bl-preto")!], pecas, REGRAS_EXEMPLO);
confere(`Looks com 2 peças ao mesmo tempo (${duas.length})`, duas.length > 0 && duas.every((l) => l.palco.top?.id === "top-branca" && l.palco.bl?.id === "bl-preto"));

if (falhas) process.exit(1);
