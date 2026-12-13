/* Previsão do tempo real pela Open-Meteo (gratuita, sem chave). Roda no aparelho:
   a API aceita chamadas do navegador e não recebe nada da pessoa além das coordenadas da cidade.
   Sem cidade cadastrada, ou se a API falhar, o app volta ao palpite pelo mês (climaDoMes). */
import { climaDoMes, type Clima } from "./looks";

export interface Cidade {
  nome: string;
  /** Estado ou região, para diferenciar cidades com o mesmo nome. */
  regiao?: string;
  latitude: number;
  longitude: number;
}

export type Condicao = "sol" | "nublado" | "neblina" | "chuva" | "tempestade" | "neve";

export interface PrevisaoDia {
  /** AAAA-MM-DD no fuso da cidade. */
  data: string;
  min: number;
  max: number;
  /** Código WMO devolvido pela Open-Meteo. */
  codigo: number;
  /** Maior chance de chuva no dia, em %. */
  chuva: number;
  condicao: Condicao;
  /** Calor, ameno ou frio, no vocabulário do motor de looks. */
  clima: Clima;
}

/** Texto curto da condição, para mostrar ao lado da temperatura. */
export const ROTULO_CONDICAO: Record<Condicao, string> = {
  sol: "Sol",
  nublado: "Nublado",
  neblina: "Neblina",
  chuva: "Chuva",
  tempestade: "Tempestade",
  neve: "Neve",
};

/** Agrupa os códigos WMO nas condições que importam para escolher roupa. */
export function condicaoDoCodigo(codigo: number): Condicao {
  if (codigo <= 2) return "sol";
  if (codigo === 3) return "nublado";
  if (codigo === 45 || codigo === 48) return "neblina";
  if (codigo >= 95) return "tempestade";
  if ((codigo >= 71 && codigo <= 77) || codigo === 85 || codigo === 86) return "neve";
  return "chuva"; // garoa (51-57), chuva (61-67) e pancadas (80-82)
}

/** Converte a temperatura do dia em calor, ameno ou frio. Usa a média ponderada para a máxima (o dia útil). */
export function climaDaTemperatura(min: number, max: number): Clima {
  const sensacao = max * 0.65 + min * 0.35;
  if (sensacao >= 25) return "calor";
  if (sensacao <= 17 || max <= 19) return "frio";
  return "ameno";
}

/** Rótulo completo: "Sol · 31° / 21°", com "chuva 70%" quando a chance é relevante e "frio" quando esfria. */
export function descreverPrevisao(p: PrevisaoDia): string {
  const partes = [`${ROTULO_CONDICAO[p.condicao]}`, `${Math.round(p.max)}° / ${Math.round(p.min)}°`];
  if (p.condicao !== "chuva" && p.condicao !== "tempestade" && p.chuva >= 50) partes.push(`chuva ${p.chuva}%`);
  if (p.clima === "frio") partes.push("frio");
  return partes.join(" · ");
}

/** Frase para a sugestão de looks: "Hoje em Presidente Prudente: sol, máxima de 31° e mínima de 21°." */
export function fraseDoDia(p: PrevisaoDia, cidade: Cidade, quando = "Hoje"): string {
  const cond = ROTULO_CONDICAO[p.condicao].toLowerCase();
  const chuva = p.condicao !== "chuva" && p.condicao !== "tempestade" && p.chuva >= 50 ? `, ${p.chuva}% de chance de chuva` : "";
  return `${quando} em ${cidade.nome}: ${cond}, máxima de ${Math.round(p.max)}° e mínima de ${Math.round(p.min)}°${chuva}.`;
}

const GEO = "https://geocoding-api.open-meteo.com/v1/search";
const PREVISAO = "https://api.open-meteo.com/v1/forecast";

/** Busca cidades pelo nome (Brasil primeiro). */
export async function buscarCidades(nome: string, sinal?: AbortSignal): Promise<Cidade[]> {
  const q = nome.trim();
  if (q.length < 2) return [];
  const url = `${GEO}?name=${encodeURIComponent(q)}&count=6&language=pt&format=json`;
  const res = await fetch(url, { signal: sinal });
  if (!res.ok) throw new Error(`geocoding ${res.status}`);
  const dados = (await res.json()) as {
    results?: { name: string; admin1?: string; country_code?: string; country?: string; latitude: number; longitude: number }[];
  };
  const lista = (dados.results ?? []).map((r) => ({
    nome: r.name,
    regiao: [r.admin1, r.country_code && r.country_code !== "BR" ? r.country : undefined].filter(Boolean).join(", ") || undefined,
    latitude: r.latitude,
    longitude: r.longitude,
    br: r.country_code === "BR",
  }));
  lista.sort((a, b) => Number(b.br) - Number(a.br));
  return lista.map(({ br: _br, ...c }) => c);
}

const CACHE_MS = 60 * 60 * 1000; // a previsão muda pouco em uma hora
const chaveCache = (c: Cidade) => `vestille:previsao:${c.latitude.toFixed(2)},${c.longitude.toFixed(2)}`;

/** Previsão diária dos próximos 7 dias, com cache de uma hora no aparelho. */
export async function buscarPrevisao(cidade: Cidade, sinal?: AbortSignal): Promise<PrevisaoDia[]> {
  try {
    const salvo = JSON.parse(localStorage.getItem(chaveCache(cidade)) ?? "null") as { em: number; dias: PrevisaoDia[] } | null;
    if (salvo && Date.now() - salvo.em < CACHE_MS && salvo.dias?.length) return salvo.dias;
  } catch {}
  const url =
    `${PREVISAO}?latitude=${cidade.latitude}&longitude=${cidade.longitude}` +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=7";
  const res = await fetch(url, { signal: sinal });
  if (!res.ok) throw new Error(`previsao ${res.status}`);
  const d = (await res.json()) as {
    daily?: {
      time: string[];
      weather_code: (number | null)[];
      temperature_2m_max: (number | null)[];
      temperature_2m_min: (number | null)[];
      precipitation_probability_max?: (number | null)[];
    };
  };
  const daily = d.daily;
  if (!daily?.time?.length) throw new Error("previsao vazia");
  const dias: PrevisaoDia[] = daily.time.flatMap((data, i) => {
    const max = daily.temperature_2m_max[i];
    const min = daily.temperature_2m_min[i];
    if (max == null || min == null) return [];
    const codigo = daily.weather_code[i] ?? 0;
    return [
      {
        data,
        min,
        max,
        codigo,
        chuva: Math.round(daily.precipitation_probability_max?.[i] ?? 0),
        condicao: condicaoDoCodigo(codigo),
        clima: climaDaTemperatura(min, max),
      },
    ];
  });
  try {
    localStorage.setItem(chaveCache(cidade), JSON.stringify({ em: Date.now(), dias }));
  } catch {}
  return dias;
}

/** Data local do aparelho no formato AAAA-MM-DD (toISOString usa UTC e vira o dia às 21h no Brasil). */
export function dataLocal(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Clima de uma data: da previsão quando há, senão o palpite pelo mês. */
export function climaDaData(previsao: PrevisaoDia[] | null, data: string): Clima {
  return previsao?.find((p) => p.data === data)?.clima ?? climaDoMes(new Date(`${data}T12:00:00`));
}
