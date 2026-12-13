"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { DESEJOS_EXEMPLO, nomeDaPeca, PECAS_EXEMPLO, type Desejo, type NovaPeca, type Ocasiao, type Peca, type PecaNoLook, type RegraUsuaria } from "./data";
import { daPecaAntiga } from "./normalizar";
import { supabase } from "./supabase";
import { dataLocal } from "./clima";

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
    if ((p as Partial<Peca>).tipo_slot) return [{ ...p, nome: nomeDaPeca(p) }];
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
    nome: nomeDaPeca({ nome: x.nome, categoria: x.categoria, subcategoria: x.subcategoria ?? "", cor: x.cor }),
    categoria: x.categoria,
    tipo_slot: x.tipo_slot,
    subcategoria: x.subcategoria ?? "",
    cor: x.cor,
    padrao: x.padrao ?? "liso",
    estacao: x.estacao ?? "todas",
    ocasioes: (x.ocasioes ?? []) as Ocasiao[],
    status: x.status ?? "no guarda-roupa",
    observacoes: x.observacoes ?? undefined,
    preco_pago: x.preco_pago == null ? null : Number(x.preco_pago),
    vezes_usada: x.vezes_usada ?? 0,
  };
}

/* ---------- "Usei hoje" ---------- */

const chaveUsos = (conta: string, data: string) => `vestille:usos:${conta}:${data}`;
/** Ids das peças marcadas como usadas hoje neste aparelho: o mesmo toque não conta duas vezes no dia. */
function lerUsosDeHoje(conta: string): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(chaveUsos(conta, dataLocal())) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}
function gravarUsosDeHoje(conta: string, ids: Set<string>) {
  try {
    const hoje = dataLocal();
    localStorage.setItem(chaveUsos(conta, hoje), JSON.stringify([...ids]));
    // Limpa as marcas de dias anteriores
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith(`vestille:usos:${conta}:`) && !k.endsWith(hoje)) localStorage.removeItem(k);
    }
  } catch {}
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
  const [usadasHoje, setUsadasHoje] = useState<Set<string>>(new Set());
  useEffect(() => setUsadasHoje(lerUsosDeHoje(uid ?? "visitante")), [uid]);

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
    const caminhos = [...p.data, ...d.data].map((x) => x.foto_path).filter(Boolean) as string[];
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
      desejos: d.data.map((x) => ({
        ...daLinha(x),
        loja: x.loja,
        preco: x.preco ?? "",
        url: x.url ?? undefined,
        foto: x.foto_path ? assinadas[x.foto_path] : undefined,
        fotoPath: x.foto_path ?? undefined,
      })),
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

  /** Edita os dados de uma peça (nome, categoria, cor, ocasiões...). A foto não muda. Devolve a peça atualizada, ou null se falhar. */
  const editarPeca = async (peca: Peca, dados: Partial<NovaPeca>): Promise<Peca | null> => {
    const { foto: _f, fotoPath: _fp, ...campos } = dados;
    const mesclada = { ...peca, ...campos };
    const nova: Peca = { ...mesclada, nome: nomeDaPeca(mesclada), foto: peca.foto, fotoPath: peca.fotoPath };
    setAcervo((a) => ({ ...a, pecas: a.pecas.map((x) => (x.id === peca.id ? nova : x)) }));
    if (!nuvem) return nova;
    // O preço só vai junto quando mudou: edições comuns continuam funcionando mesmo antes da migração do custo por uso.
    const preco = "preco_pago" in campos && (campos.preco_pago ?? null) !== (peca.preco_pago ?? null) ? { preco_pago: campos.preco_pago ?? null } : {};
    const { error } = await supabase
      .from("pecas")
      .update({ ...paraLinha(nova), status: nova.status, observacoes: nova.observacoes ?? null, ...preco })
      .eq("id", peca.id)
      .eq("user_id", sessao!.user.id);
    if (error) {
      falhou("As alterações não foram salvas. Tente de novo.");
      return null;
    }
    return nova;
  };

  /** "Usei hoje": soma um uso em cada peça do closet (peças da lista de desejos ficam de fora).
      Se todas já estavam marcadas hoje, o mesmo toque desfaz. Devolve o que aconteceu, ou null se falhou. */
  const usarHoje = async (lista: PecaNoLook[]): Promise<"registrado" | "desfeito" | null> => {
    const conta = uid ?? "visitante";
    const doCloset = new Set(acervo.pecas.map((p) => p.id));
    const ids = [...new Set(lista.filter((p) => !p.falta && doCloset.has(p.id)).map((p) => p.id))];
    if (!ids.length) return null;
    const desfazer = ids.every((id) => usadasHoje.has(id));
    const alvo = desfazer ? ids : ids.filter((id) => !usadasHoje.has(id));
    const delta = desfazer ? -1 : 1;
    const aplicar = (d: number) =>
      setAcervo((a) => ({
        ...a,
        pecas: a.pecas.map((p) => (alvo.includes(p.id) ? { ...p, vezes_usada: Math.max(0, (p.vezes_usada ?? 0) + d) } : p)),
      }));
    const marcar = (ligar: boolean) => {
      const nova = new Set(usadasHoje);
      alvo.forEach((id) => (ligar ? nova.add(id) : nova.delete(id)));
      setUsadasHoje(nova);
      gravarUsosDeHoje(conta, nova);
    };
    aplicar(delta);
    marcar(!desfazer);
    if (nuvem) {
      const { data, error } = await supabase.rpc("registrar_uso", { ids: alvo, delta });
      if (error) {
        aplicar(-delta);
        marcar(desfazer);
        setErro("O uso não foi registrado. Tente de novo.");
        return null;
      }
      // Acerta com o número da nuvem (outro aparelho pode ter marcado também)
      const total = new Map((data as { peca_id: string; vezes: number }[] | null)?.map((r) => [r.peca_id, r.vezes]) ?? []);
      if (total.size) setAcervo((a) => ({ ...a, pecas: a.pecas.map((p) => (total.has(p.id) ? { ...p, vezes_usada: total.get(p.id)! } : p)) }));
    }
    return desfazer ? "desfeito" : "registrado";
  };

  const removerPeca = async (peca: Peca) => {
    setAcervo((a) => ({ ...a, pecas: a.pecas.filter((p) => p.id !== peca.id) }));
    if (!nuvem) return;
    const { error } = await supabase.from("pecas").delete().eq("id", peca.id);
    if (error) return falhou("A peça não foi removida. Tente de novo.");
    if (peca.fotoPath) await supabase.storage.from("fotos").remove([peca.fotoPath]);
  };

  /** Envia a foto (data URL) para o bucket e devolve o caminho, ou null se não havia foto nova. */
  const enviarFoto = async (dataUrl: string | undefined, nome: string): Promise<string | null | false> => {
    if (!dataUrl?.startsWith("data:")) return null;
    const tipo = dataUrl.slice(5, dataUrl.indexOf(";")) || "image/jpeg";
    const caminho = `${sessao!.user.id}/${nome}.${tipo.split("/")[1] ?? "jpg"}`;
    const { error } = await supabase.storage.from("fotos").upload(caminho, await dataUrlParaBlob(dataUrl), { contentType: tipo });
    return error ? false : caminho;
  };

  /** Lista de desejos: peças que a pessoa pensa em comprar (print do carrinho, link ou descrição). */
  const adicionarDesejos = async (novos: Omit<Desejo, "id">[]) => {
    const comId: Desejo[] = novos.map((d) => ({ ...d, id: novoId(), fotoPath: undefined, status: "no guarda-roupa" }));
    setAcervo((a) => ({ ...a, desejos: [...comId, ...a.desejos] }));
    if (!nuvem) return;
    for (const d of comId) {
      const foto_path = await enviarFoto(d.foto, `desejos/${d.id}`);
      if (foto_path === false) return falhou("A foto do desejo não foi enviada. Tente de novo.");
      const { error } = await supabase.from("desejos").insert({
        id: d.id,
        ...paraLinha(d),
        loja: d.loja,
        preco: d.preco || null,
        url: d.url ?? null,
        observacoes: d.observacoes ?? null,
        foto_path,
      });
      if (error) return falhou("O desejo não foi salvo. Tente de novo.");
      if (foto_path) setAcervo((a) => ({ ...a, desejos: a.desejos.map((x) => (x.id === d.id ? { ...x, fotoPath: foto_path } : x)) }));
    }
  };

  const adicionarDesejo = (d: Omit<Desejo, "id">) => adicionarDesejos([{ ...d, foto: d.foto?.startsWith("data:") ? d.foto : undefined }]);

  const removerDesejo = async (d: Desejo) => {
    setAcervo((a) => ({ ...a, desejos: a.desejos.filter((x) => x.id !== d.id) }));
    if (!nuvem) return;
    const { error } = await supabase.from("desejos").delete().eq("id", d.id);
    if (error) return falhou("O desejo não foi removido. Tente de novo.");
    if (d.fotoPath) await supabase.storage.from("fotos").remove([d.fotoPath]);
  };

  /** "Já comprei": a peça sai da lista de desejos e entra no closet, com a mesma foto. */
  const moverParaCloset = async (d: Desejo): Promise<boolean> => {
    const { loja: _l, preco: _p, url: _u, ...dados } = d;
    const peca: Peca = { ...dados, id: novoId(), status: "no guarda-roupa" };
    if (!nuvem) {
      setAcervo((a) => ({ ...a, pecas: [peca, ...a.pecas], desejos: a.desejos.filter((x) => x.id !== d.id) }));
      return true;
    }
    // Foto ainda só no aparelho (desejo recém-salvo): envia agora
    let foto_path = d.fotoPath ?? null;
    if (!foto_path && d.foto?.startsWith("data:")) {
      const enviado = await enviarFoto(d.foto, peca.id);
      if (enviado === false) {
        setErro("A foto não foi enviada. Tente de novo.");
        return false;
      }
      foto_path = enviado;
    }
    const { error } = await supabase
      .from("pecas")
      .insert({ id: peca.id, ...paraLinha(peca), status: peca.status, observacoes: peca.observacoes ?? null, foto_path });
    if (error) {
      setErro("A peça não foi para o closet. Tente de novo.");
      return false;
    }
    // A foto continua no mesmo lugar do bucket: agora pertence à peça
    await supabase.from("desejos").delete().eq("id", d.id);
    setAcervo((a) => ({ ...a, pecas: [{ ...peca, fotoPath: foto_path ?? undefined }, ...a.pecas], desejos: a.desejos.filter((x) => x.id !== d.id) }));
    return true;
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
    usadasHoje,
    usarHoje,
    erro,
    limparErro: () => setErro(null),
    adicionarPecas,
    removerPeca,
    trocarFoto,
    editarPeca,
    adicionarDesejo,
    adicionarDesejos,
    removerDesejo,
    moverParaCloset,
    salvarLook,
    removerLook,
  };
}
