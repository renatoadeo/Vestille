"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { DESEJOS_EXEMPLO, PECAS_EXEMPLO, type Desejo, type Ocasiao, type Peca, type PecaNoLook, type Tipo } from "./data";
import { supabase } from "./supabase";

export interface LookSalvo {
  id: string;
  pecas: PecaNoLook[];
}

interface Acervo {
  pecas: Peca[];
  desejos: Desejo[];
  salvos: LookSalvo[];
}

const CHAVE_LOCAL = "vestille";
const vazio: Acervo = { pecas: [], desejos: [], salvos: [] };
const exemplos: Acervo = { pecas: PECAS_EXEMPLO, desejos: DESEJOS_EXEMPLO, salvos: [] };

function lerLocal(): Acervo {
  try {
    const raw = localStorage.getItem(CHAVE_LOCAL);
    if (raw) {
      const d = JSON.parse(raw);
      const salvos = (d.salvos ?? []).map((s: PecaNoLook[] | LookSalvo, i: number) =>
        Array.isArray(s) ? { id: `local-${i}`, pecas: s } : s,
      );
      return { pecas: d.pecas ?? PECAS_EXEMPLO, desejos: d.desejos ?? DESEJOS_EXEMPLO, salvos };
    }
  } catch {}
  return exemplos;
}

function gravarLocal(a: Acervo) {
  try {
    localStorage.setItem(CHAVE_LOCAL, JSON.stringify(a));
  } catch {}
}

const novoId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now() + Math.random()));

async function dataUrlParaBlob(dataUrl: string) {
  return (await fetch(dataUrl)).blob();
}

/** Guarda-roupa, desejos e looks: na nuvem quando há login, no aparelho quando não há. */
export function useAcervo() {
  const [sessao, setSessao] = useState<Session | null>(null);
  const [pronto, setPronto] = useState(false);
  const [acervo, setAcervo] = useState<Acervo>(exemplos);
  const [erro, setErro] = useState<string | null>(null);

  // Sessão
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSessao(data.session);
      if (!data.session) {
        setAcervo(lerLocal());
        setPronto(true);
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  // Carregar da nuvem
  const carregarNuvem = useCallback(async () => {
    const [p, d, l] = await Promise.all([
      supabase.from("pecas").select("*").order("created_at", { ascending: false }),
      supabase.from("desejos").select("*").order("created_at", { ascending: false }),
      supabase.from("looks").select("*").order("created_at", { ascending: false }),
    ]);
    if (p.error || d.error || l.error) {
      setErro("Não foi possível carregar seus dados. Verifique a internet e tente de novo.");
      return;
    }
    const caminhos = p.data.map((x) => x.foto_path).filter(Boolean) as string[];
    const assinadas: Record<string, string> = {};
    if (caminhos.length) {
      const { data } = await supabase.storage.from("fotos").createSignedUrls(caminhos, 60 * 60 * 24);
      data?.forEach((s) => s.path && s.signedUrl && (assinadas[s.path] = s.signedUrl));
    }
    setAcervo({
      pecas: p.data.map((x) => ({
        id: x.id,
        nome: x.nome,
        tipo: x.tipo as Tipo,
        cor: x.cor,
        occ: x.ocasioes as Ocasiao[],
        foto: x.foto_path ? assinadas[x.foto_path] : undefined,
        fotoPath: x.foto_path ?? undefined,
      })),
      desejos: d.data.map((x) => ({
        id: x.id,
        nome: x.nome,
        tipo: x.tipo as Tipo,
        cor: x.cor,
        occ: x.ocasioes as Ocasiao[],
        loja: x.loja,
        preco: x.preco ?? "",
      })),
      salvos: l.data.map((x) => ({ id: x.id, pecas: x.pecas as PecaNoLook[] })),
    });
    setErro(null);
  }, []);

  useEffect(() => {
    if (!sessao) return;
    setPronto(false);
    setAcervo(vazio);
    carregarNuvem().finally(() => setPronto(true));
  }, [sessao, carregarNuvem]);

  // Grava no aparelho quando não há login
  useEffect(() => {
    if (pronto && !sessao) gravarLocal(acervo);
  }, [acervo, pronto, sessao]);

  const nuvem = !!sessao;
  const falhou = (msg: string) => {
    setErro(msg);
    if (nuvem) carregarNuvem();
  };

  const adicionarPecas = async (novas: Omit<Peca, "id">[]) => {
    const comId = novas.map((n) => ({ ...n, id: novoId() }));
    setAcervo((a) => ({ ...a, pecas: [...comId, ...a.pecas] }));
    if (!nuvem) return;
    for (const p of comId) {
      let foto_path: string | null = null;
      if (p.foto?.startsWith("data:")) {
        foto_path = `${sessao!.user.id}/${p.id}.jpg`;
        const { error } = await supabase.storage.from("fotos").upload(foto_path, await dataUrlParaBlob(p.foto), { contentType: "image/jpeg" });
        if (error) return falhou("A foto não foi enviada. Tente de novo.");
      }
      const { error } = await supabase.from("pecas").insert({ id: p.id, nome: p.nome, tipo: p.tipo, cor: p.cor, ocasioes: p.occ, foto_path });
      if (error) return falhou("A peça não foi salva. Tente de novo.");
    }
  };

  const removerPeca = async (peca: Peca) => {
    setAcervo((a) => ({ ...a, pecas: a.pecas.filter((p) => p.id !== peca.id) }));
    if (!nuvem) return;
    const { error } = await supabase.from("pecas").delete().eq("id", peca.id);
    if (error) return falhou("A peça não foi removida. Tente de novo.");
    if (peca.fotoPath) await supabase.storage.from("fotos").remove([peca.fotoPath]);
  };

  const adicionarDesejo = async (d: Omit<Desejo, "id">) => {
    const novo = { ...d, id: novoId(), foto: undefined, fotoPath: undefined };
    setAcervo((a) => ({ ...a, desejos: [...a.desejos, novo] }));
    if (!nuvem) return;
    const { error } = await supabase
      .from("desejos")
      .insert({ id: novo.id, nome: novo.nome, tipo: novo.tipo, cor: novo.cor, ocasioes: novo.occ, loja: novo.loja, preco: novo.preco });
    if (error) falhou("O desejo não foi salvo. Tente de novo.");
  };

  const removerDesejo = async (id: string) => {
    setAcervo((a) => ({ ...a, desejos: a.desejos.filter((d) => d.id !== id) }));
    if (!nuvem) return;
    const { error } = await supabase.from("desejos").delete().eq("id", id);
    if (error) falhou("O desejo não foi removido. Tente de novo.");
  };

  const salvarLook = async (pecas: PecaNoLook[], ocasiao: Ocasiao) => {
    // Guarda só os dados da peça; a foto é buscada pela peça atual ao exibir.
    const leve = pecas.map(({ foto: _f, ...resto }) => resto);
    const look = { id: novoId(), pecas: leve };
    setAcervo((a) => ({ ...a, salvos: [look, ...a.salvos] }));
    if (!nuvem) return;
    const { error } = await supabase.from("looks").insert({ id: look.id, ocasiao, pecas: leve });
    if (error) falhou("O look não foi salvo. Tente de novo.");
  };

  const removerLook = async (id: string) => {
    setAcervo((a) => ({ ...a, salvos: a.salvos.filter((l) => l.id !== id) }));
    if (!nuvem) return;
    const { error } = await supabase.from("looks").delete().eq("id", id);
    if (error) falhou("O look não foi removido. Tente de novo.");
  };

  return {
    ...acervo,
    sessao,
    pronto,
    erro,
    limparErro: () => setErro(null),
    adicionarPecas,
    removerPeca,
    adicionarDesejo,
    removerDesejo,
    salvarLook,
    removerLook,
  };
}
