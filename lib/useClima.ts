"use client";

import { useCallback, useEffect, useState } from "react";
import { buscarPrevisao, type Cidade, type PrevisaoDia } from "./clima";
import { supabase } from "./supabase";

/* Cidade da pessoa e previsão do tempo dos próximos dias.
   Com login, a cidade fica no perfil (tabela "perfis") e também neste aparelho, para abrir rápido;
   sem login, só neste aparelho. Se a tabela ainda não existir ou falhar, o aparelho segura sozinho. */

const chaveLocal = (conta: string) => `vestille:cidade:${conta}`;

function lerLocal(conta: string): Cidade | null {
  try {
    const c = JSON.parse(localStorage.getItem(chaveLocal(conta)) ?? "null") as Cidade | null;
    return c && typeof c.latitude === "number" && typeof c.longitude === "number" && c.nome ? c : null;
  } catch {
    return null;
  }
}
function gravarLocal(conta: string, c: Cidade | null) {
  try {
    if (c) localStorage.setItem(chaveLocal(conta), JSON.stringify(c));
    else localStorage.removeItem(chaveLocal(conta));
  } catch {}
}

export type EstadoClima = "sem-cidade" | "carregando" | "pronto" | "erro";

export interface ClimaReal {
  cidade: Cidade | null;
  previsao: PrevisaoDia[] | null;
  estado: EstadoClima;
  salvarCidade: (c: Cidade | null) => Promise<void>;
}

export function useClima(uid: string | null): ClimaReal {
  const conta = uid ?? "visitante";
  const [cidade, setCidade] = useState<Cidade | null>(null);
  const [previsao, setPrevisao] = useState<PrevisaoDia[] | null>(null);
  const [estado, setEstado] = useState<EstadoClima>("sem-cidade");

  // Cidade: primeiro a do aparelho, depois a do perfil na nuvem (que vale mais)
  useEffect(() => {
    setCidade(lerLocal(conta));
    if (!uid) return;
    let ativo = true;
    supabase
      .from("perfis")
      .select("cidade, regiao, latitude, longitude")
      .eq("user_id", uid)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!ativo || error || !data?.cidade || data.latitude == null || data.longitude == null) return;
        const c: Cidade = { nome: data.cidade, regiao: data.regiao ?? undefined, latitude: Number(data.latitude), longitude: Number(data.longitude) };
        setCidade(c);
        gravarLocal(conta, c);
      });
    return () => {
      ativo = false;
    };
  }, [uid, conta]);

  // Previsão da cidade escolhida
  useEffect(() => {
    if (!cidade) {
      setPrevisao(null);
      setEstado("sem-cidade");
      return;
    }
    const ctrl = new AbortController();
    setEstado("carregando");
    buscarPrevisao(cidade, ctrl.signal)
      .then((dias) => {
        setPrevisao(dias);
        setEstado("pronto");
      })
      .catch(() => {
        if (ctrl.signal.aborted) return;
        setPrevisao(null);
        setEstado("erro");
      });
    return () => ctrl.abort();
  }, [cidade]);

  const salvarCidade = useCallback(
    async (c: Cidade | null) => {
      setCidade(c);
      gravarLocal(conta, c);
      if (!uid) return;
      // Falha aqui não atrapalha: a cidade já está guardada neste aparelho.
      if (c)
        await supabase
          .from("perfis")
          .upsert({ user_id: uid, cidade: c.nome, regiao: c.regiao ?? null, latitude: c.latitude, longitude: c.longitude, atualizado_em: new Date().toISOString() });
      else await supabase.from("perfis").update({ cidade: null, regiao: null, latitude: null, longitude: null }).eq("user_id", uid);
    },
    [uid, conta],
  );

  return { cidade, previsao, estado, salvarCidade };
}
