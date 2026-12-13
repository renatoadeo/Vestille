"use client";

import { useEffect, useState } from "react";
import { buscarCidades, dataLocal, descreverPrevisao, fraseDoDia, type Cidade, type PrevisaoDia } from "@/lib/clima";
import type { ClimaReal } from "@/lib/useClima";

/** Dica curta quando o tempo pede atenção na escolha da roupa. */
export function dicaDoTempo(p: PrevisaoDia): string | null {
  if (p.condicao === "chuva" || p.condicao === "tempestade" || p.chuva >= 60) return "Vai chover: prefira sapato fechado e tecidos que secam rápido.";
  if (p.clima === "frio") return "Dia frio: os looks com terceira peça aparecem primeiro.";
  if (p.max >= 32) return "Dia muito quente: tecidos leves e cores claras ajudam.";
  return null;
}

/** Previsão de hoje (ou o convite para cadastrar a cidade) com o atalho para trocar a cidade. */
export function FaixaClima({ clima, data = dataLocal(), quando = "Hoje" }: { clima: ClimaReal; data?: string; quando?: string }) {
  const [editando, setEditando] = useState(false);
  const dia = clima.previsao?.find((p) => p.data === data);

  if (editando) return <EscolherCidade atual={clima.cidade} salvar={clima.salvarCidade} fechar={() => setEditando(false)} />;

  let texto: string;
  if (clima.estado === "sem-cidade") texto = "Informe sua cidade para o Vestille usar a previsão do tempo real. Por enquanto, o clima é um palpite pelo mês.";
  else if (clima.estado === "carregando") texto = `Buscando a previsão para ${clima.cidade?.nome}…`;
  else if (clima.estado === "erro" || !dia || !clima.cidade) texto = "A previsão não está disponível agora. O clima segue o palpite pelo mês; você pode ajustar abaixo.";
  else texto = fraseDoDia(dia, clima.cidade, quando);
  const dica = dia ? dicaDoTempo(dia) : null;

  return (
    <div className={`faixa-clima${dia ? ` ${dia.condicao}` : ""}`} role="status">
      <p>
        {texto}{" "}
        <button type="button" className="link pequeno" onClick={() => setEditando(true)}>
          {clima.cidade ? "Trocar cidade" : "Informar cidade"}
        </button>
      </p>
      {dica && <p className="note">{dica}</p>}
    </div>
  );
}

/** Previsão compacta de um dia ("Sol · 31° / 21°"), para o cabeçalho de cada dia do planejador. */
export function PrevisaoCurta({ dia }: { dia?: PrevisaoDia }) {
  if (!dia) return null;
  return <span className={`previsao-curta ${dia.condicao}`}>{descreverPrevisao(dia)}</span>;
}

export function EscolherCidade({ atual, salvar, fechar }: { atual: Cidade | null; salvar: (c: Cidade | null) => Promise<void>; fechar: () => void }) {
  const [busca, setBusca] = useState("");
  const [opcoes, setOpcoes] = useState<Cidade[]>([]);
  const [estado, setEstado] = useState<"parado" | "buscando" | "vazio" | "erro">("parado");

  useEffect(() => {
    if (busca.trim().length < 2) {
      setOpcoes([]);
      setEstado("parado");
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setEstado("buscando");
      buscarCidades(busca, ctrl.signal)
        .then((l) => {
          setOpcoes(l);
          setEstado(l.length ? "parado" : "vazio");
        })
        .catch(() => !ctrl.signal.aborted && setEstado("erro"));
    }, 350);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [busca]);

  return (
    <div className="escolher-cidade">
      <label className="f full">
        Sua cidade
        <input
          type="search"
          autoFocus
          placeholder="Ex.: Presidente Prudente"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          autoComplete="address-level2"
        />
      </label>
      {estado === "buscando" && <p className="note">Procurando…</p>}
      {estado === "vazio" && <p className="note">Nenhuma cidade com esse nome. Confira a grafia.</p>}
      {estado === "erro" && <p className="note">Não foi possível procurar agora. Tente de novo em instantes.</p>}
      {!!opcoes.length && (
        <ul className="cidades">
          {opcoes.map((c) => (
            <li key={`${c.latitude},${c.longitude}`}>
              <button
                type="button"
                onClick={async () => {
                  await salvar(c);
                  fechar();
                }}
              >
                {c.nome}
                {c.regiao && <small>{c.regiao}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="row">
        {atual && (
          <button
            type="button"
            className="btn small ghost"
            onClick={async () => {
              await salvar(null);
              fechar();
            }}
          >
            Remover cidade
          </button>
        )}
        <button type="button" className="btn small ghost" onClick={fechar}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
