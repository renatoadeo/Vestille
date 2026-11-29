import type { RegraUsuaria } from "./data";

/* Regras pessoais de exemplo: mostram no modo visitante como funcionam as regras por usuária
   e servem de base para a validação do motor. Cada pessoa pode criar as suas. */

const SAPATO_FECHADO = { tipo_slot: ["shoe" as const], subcategoria: ["scarpin", "slingback", "mocassim", "bota", "sapatilha", "oxford"] };

export const REGRAS_EXEMPLO: RegraUsuaria[] = [
  {
    id: "ex-r1",
    ocasiao: "Igreja",
    acao: "vetar",
    alvo: [{ tipo_slot: ["bot"], subcategoria: ["calça", "legging", "pantalona", "bermuda", "short"] }],
    mensagem: "Igreja: use saia ou vestido, não calça.",
    ativa: true,
  },
  {
    id: "ex-r2",
    ocasiao: "Reunião executiva",
    acao: "exigir",
    alvo: [{ tipo_slot: ["bl"], subcategoria: ["blazer"] }],
    mensagem: "Reunião executiva pede blazer estruturado.",
    ativa: true,
  },
  {
    id: "ex-r3",
    ocasiao: "Reunião executiva",
    acao: "exigir",
    alvo: [{ tipo_slot: ["dress"] }, { tipo_slot: ["bot"], subcategoria: ["calça", "saia", "pantalona"], exceto: ["jeans", "legging"] }],
    mensagem: "Reunião executiva pede alfaiataria ou vestido.",
    ativa: true,
  },
  {
    id: "ex-r4",
    ocasiao: "Reunião executiva",
    acao: "exigir",
    alvo: [SAPATO_FECHADO],
    mensagem: "Reunião executiva pede sapato fechado.",
    ativa: true,
  },
];
