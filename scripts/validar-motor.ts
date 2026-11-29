/* Valida o motor de regras com um catálogo real anonimizado (81 peças) e 32 looks curados por uma consultora.
   Rodar: npm run validar */
import fs from "fs";
import path from "path";
import type { Peca } from "../lib/data";
import { avaliar, combinacoes, looksComPeca, looksValidos, ocasioesDoLook, REGRAS_UNIVERSAIS, vetosUniversais, vetoPessoal } from "../lib/motor";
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

if (falhas) process.exit(1);
