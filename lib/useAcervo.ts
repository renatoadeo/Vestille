"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { DESEJOS_EXEMPLO, PECAS_EXEMPLO, type Desejo, type NovaPeca, type Ocasiao, type Peca, type PecaNoLook, type RegraUsuaria } from "./data";
import { daPecaAntiga } from "./normalizar";
import { supabase } from "./supabase";

export interface LookSalvo {
  id: string;
  pecas: PecaNoLook[];
}

interface Acervo {
  pecas: Peca[];
  desejos: Desejo[];
  salvos: LookSalvo[];
  regras: RegraUsuaria[];
}

/** Converte dados gravados no modelo antigo (campo "tipo"); peças já no modelo novo passam direto. */
function atualizar<T extends Peca>(lista: T[]): T[] {
  return lista.flatMap((p) => {
    if ((p as Partial<Peca>).tipo_slot) return [p];
    const nova = daPecaAntiga(p as unknown as Parameters<typeof daPecaAntiga>[0]);
    return nova ? [nova as unknown as T] : [];
  });
}

/** Colunas comuns a peças e desejos. */
function paraLinha(p: NovaPeca) {
  return {
    nome: p.nome,
    categoria: p.categoria,
    tipo_slot: p.tipo_slot,
    subcategoria: p.subcategoria,
    cor: p.cor,
    padrao: p.padrao,
    estacao: p.estacao,
    ocasioes: p.ocasioes,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function daLinha(x: any): Peca {
  return {
    id: x.id,
    nome: x.nome,
    categoria: x.categoria,
    tipo_slot: x.tipo_slot,
    subcategoria: x.subcategoria ?? "",
    cor: x.cor,
    padrao: x.padrao ?? "liso",
    estacao: x.estacao ?? "todas",
    ocasioes: (x.ocasioes ?? []) as Ocasiao[],
    status: x.status ?? "no guarda-roupa",
    observacoes: x.observacoes ?? undefined,
  };
}

const CHAVE_LOCAL = "vestille";
const vazio: Acervo = { pecas: [], desejos: [], salvos: [], regras: [] };
const exemplos: Acervo = { pecas: PECAS_EXEMPLO, desejos: DESEJOS_EXEMPLO, salvos: [], regras: [] };

function lerLocal(): Acervo {
  try {
    const raw = localStorage.getItem(CHAVE_LOCAL);
    if (raw) {
      const d = JSON.parse(raw);
      const salvos = (d.salvos ?? []).map((s: PecaNoLook[] | LookSalvo, i: number) =>
        Array.isArray(s) ? { id: `local-${i}`, pecas: s } : s,
      );
      return {
        pecas: d.pecas ? atualizar<Peca>(d.pecas) : PECAS_EXEMPLO,
        desejos: d.desejos ? atualizar<Desejo>(d.desejos) : DESEJOS_EXEMPLO,
        salvos: salvos.map((l: LookSalvo) => ({ ...l, pecas: atualizar(l.pecas) })),
        regras: d.regras ?? [],
      };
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

  const [iniciado, setIniciado] = useState(false);
  const [origem, setOrigem] = useState<"local" | "nuvem" | null>(null);
  const uid = sessao?.user.id ?? null;

  // Sessão
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSessao(data.session);
      setIniciado(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  // Carregar da nuvem
  const carregarNuvem = useCallback(async () => {
    const [p, d, l, r] = await Promise.all([
      supabase.from("pecas").select("*").order("created_at", { ascending: false }),
      supabase.from("desejos").select("*").order("created_at", { ascending: false }),
      supabase.from("looks").select("*").order("created_at", { ascending: false }),
      supabase.from("user_rules").select("*").order("created_at"),
    ]);
    if (p.error || d.error || l.error || r.error) {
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
        ...daLinha(x),
        foto: x.foto_path ? assinadas[x.foto_path] : undefined,
        fotoPath: x.foto_path ?? undefined,
      })),
      desejos: d.data.map((x) => ({ ...daLinha(x), loja: x.loja, preco: x.preco ?? "" })),
      salvos: l.data.map((x) => ({ id: x.id, pecas: atualizar(x.pecas as PecaNoLook[]) })),
      regras: r.data.map((x) => ({
        id: x.id,
        ocasiao: x.ocasiao,
        acao: x.acao,
        alvo: x.alvo,
        mensagem: x.mensagem ?? undefined,
        ativa: x.ativa,
      })),
    });
    setErro(null);
  }, []);

  // Troca de conta: sem login usa o que está no aparelho; com login, a nuvem.
  // Depende só do id do usuário, para a renovação automática da sessão não recarregar tudo.
  useEffect(() => {
    if (!iniciado) return;
    if (!uid) {
      setAcervo(lerLocal());
      setOrigem("local");
      setPronto(true);
      return;
    }
    setOrigem("nuvem");
    setPronto(false);
    setAcervo(vazio);
    carregarNuvem().finally(() => setPronto(true));
  }, [iniciado, uid, carregarNuvem]);

  // Grava no aparelho só o acervo local (nunca o da nuvem, nem o vazio da troca de conta)
  useEffect(() => {
    if (pronto && origem === "local") gravarLocal(acervo);
  }, [acervo, pronto, origem]);

  const nuvem = !!sessao;
  const falhou = (msg: string) => {
    setErro(msg);
    if (nuvem) carregarNuvem();
  };

  const adicionarPecas = async (novas: NovaPeca[]) => {
    const comId = novas.map((n) => ({ ...n, id: novoId() }));
    setAcervo((a) => ({ ...a, pecas: [...comId, ...a.pecas] }));
    if (!nuvem) return;
    for (const p of comId) {
      let foto_path: string | null = null;
      if (p.foto?.startsWith("data:")) {
        const tipo = p.foto.slice(5, p.foto.indexOf(";")) || "image/jpeg"; // webp/png (sem fundo) ou jpeg
        foto_path = `${sessao!.user.id}/${p.id}.${tipo.split("/")[1] ?? "jpg"}`;
        const { error } = await supabase.storage.from("fotos").upload(foto_path, await dataUrlParaBlob(p.foto), { contentType: tipo });
        if (error) return falhou("A foto não foi enviada. Tente de novo.");
      }
      const { error } = await supabase
        .from("pecas")
        .insert({ id: p.id, ...paraLinha(p), status: p.status, observacoes: p.observacoes ?? null, foto_path });
      if (error) return falhou("A peça não foi salva. Tente de novo.");
    }
  };

  /** Troca a ilustração (ou a foto antiga) por uma foto real. Devolve a peça atualizada, ou null se falhar. */
  const trocarFoto = async (peca: Peca, dataUrl: string): Promise<Peca | null> => {
    const aplicar = (p: Peca) => setAcervo((a) => ({ ...a, pecas: a.pecas.map((x) => (x.id === p.id ? p : x)) }));
    if (!nuvem) {
      const nova = { ...peca, foto: dataUrl };
      aplicar(nova);
      return nova;
    }
    const tipo = dataUrl.slice(5, dataUrl.indexOf(";")) || "image/jpeg";
    // Nome novo a cada troca: evita a foto antiga presa no cache da URL assinada
    const caminho = `${sessao!.user.id}/${peca.id}-${Date.now().toString(36)}.${tipo.split("/")[1] ?? "jpg"}`;
    const { error: erroEnvio } = await supabase.storage.from("fotos").upload(caminho, await dataUrlParaBlob(dataUrl), { contentType: tipo });
    if (erroEnvio) {
      setErro("A foto não foi enviada. Tente de novo.");
      return null;
    }
    const { error } = await supabase.from("pecas").update({ foto_path: caminho }).eq("id", peca.id);
    if (error) {
      await supabase.storage.from("fotos").remove([caminho]);
      setErro("A foto não foi salva. Tente de novo.");
      return null;
    }
    if (peca.fotoPath) await supabase.storage.from("fotos").remove([peca.fotoPath]);
    const { data } = await supabase.storage.from("fotos").createSignedUrl(caminho, 60 * 60 * 24);
    const nova = { ...peca, foto: data?.signedUrl ?? dataUrl, fotoPath: caminho };
    aplicar(nova);
    return nova;
  };

  const removerPeca = async (peca: Peca) => {
    setAcervo((a) => ({ ...a, pecas: a.pecas.filter((p) => p.id !== peca.id) }));
    if (!nuvem) return;
    const { error } = await supabase.from("pecas").delete().eq("id", peca.id);
    if (error) return falhou("A peça não foi removida. Tente de novo.");
    if (peca.fotoPath) await supabase.storage.from("fotos").remove([peca.fotoPath]);
  };

  const adicionarDesejo = async (d: Omit<Desejo, "id">) => {
    const novo: Desejo = { ...d, id: novoId(), foto: undefined, fotoPath: undefined, status: "no guarda-roupa" };
    setAcervo((a) => ({ ...a, desejos: [...a.desejos, novo] }));
    if (!nuvem) return;
    const { error } = await supabase
      .from("desejos")
      .insert({ id: novo.id, ...paraLinha(novo), loja: novo.loja, preco: novo.preco });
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
    trocarFoto,
    adicionarDesejo,
    removerDesejo,
    salvarLook,
    removerLook,
  };
}
