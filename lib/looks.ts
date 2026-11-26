import { GRUPO, NEUTRAS, type Ocasiao, type PecaNoLook } from "./data";

const sortear = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

function combinam(cores: string[]) {
  const fortes = new Set(cores.filter((c) => !NEUTRAS.includes(c)));
  return fortes.size <= 1;
}

/** Monta até 3 looks com regras simples de estrutura, cor e ocasião. */
export function gerarLooks(pool: PecaNoLook[], ocasiao: Ocasiao): PecaNoLook[][] {
  const daOcasiao = pool.filter((p) => p.occ.includes(ocasiao));
  const por = (g: string) => daOcasiao.filter((p) => GRUPO[p.tipo] === g);
  const tops = por("top"), baixos = por("bottom"), vestidos = por("dress");
  const calcados = por("shoe"), casacos = por("casaco"), acessorios = por("acc");

  const looks: PecaNoLook[][] = [];
  const vistos = new Set<string>();
  for (let t = 0; t < 60 && looks.length < 3; t++) {
    let pecas: PecaNoLook[];
    if (vestidos.length && (Math.random() < 0.35 || !tops.length || !baixos.length)) pecas = [sortear(vestidos)];
    else if (tops.length && baixos.length) pecas = [sortear(tops), sortear(baixos)];
    else break;
    if (calcados.length) pecas.push(sortear(calcados));
    if (casacos.length && Math.random() < 0.5) pecas.push(sortear(casacos));
    else if (acessorios.length && Math.random() < 0.6) pecas.push(sortear(acessorios));

    const chave = pecas.map((p) => p.id).sort().join("-");
    if (vistos.has(chave) || !combinam(pecas.map((p) => p.cor))) continue;
    vistos.add(chave);
    looks.push(pecas);
  }
  return looks;
}

export function explicarLook(pecas: PecaNoLook[], ocasiao: Ocasiao) {
  const fortes = pecas.filter((p) => !NEUTRAS.includes(p.cor));
  const faltam = pecas.filter((p) => p.falta);
  let texto = fortes.length
    ? `O ${fortes[0].cor} é o destaque e o resto fica em tons neutros, então nada briga.`
    : `Tudo em tons neutros: combina fácil e funciona para ${ocasiao.toLowerCase()}.`;
  if (faltam.length) texto += ` Usa ${faltam.length === 1 ? "uma peça" : "peças"} da sua lista de desejos.`;
  return texto;
}
