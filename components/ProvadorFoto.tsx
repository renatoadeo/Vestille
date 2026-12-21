"use client";

/* Provador Virtual com foto real: botão "MINHA FOTO BASE" (envio/troca da foto de corpo inteiro)
   e "VER EM MIM" (veste o look montado na foto base). Só aparece para quem está logado. */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { abrirImagem, ACEITOS, ehImagem } from "@/lib/imagem";
import { assinaturaDe, pastaProvador } from "@/lib/provadorFoto";
import type { PecaNoLook } from "@/lib/data";

const VALIDADE = 60 * 60 * 24;
/** Geração de prévias novas pausada por ora: mostra só a foto base e as prévias já salvas. Religar com NEXT_PUBLIC_PROVADOR_GERAR=1. */
const GERAR = process.env.NEXT_PUBLIC_PROVADOR_GERAR === "1";

export interface Provador {
  sessao: Session;
  temFoto: boolean;
  /** Prévias já geradas: assinatura das peças → URL assinada. */
  previas: Map<string, string>;
  guardar: (assinatura: string, url: string) => void;
  /** Abre o seletor de arquivo para enviar ou trocar a foto base. */
  escolherFoto: () => void;
  enviando: boolean;
  input: React.ReactNode;
}

async function paraJpeg(arquivo: File): Promise<Blob> {
  const img = await abrirImagem(arquivo); // HEIC, EXIF e 1600 px, igual ao resto do app
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0);
  URL.revokeObjectURL(img.src);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9));
  if (!blob) throw new Error("canvas vazio");
  return blob;
}

/** Estado do provador da conta: foto base e prévias já geradas (lidas direto do Supabase, com RLS). */
export function useProvadorFoto(sessao: Session | null | undefined, avisar: (m: string) => void): Provador | null {
  const uid = sessao?.user.id;
  const [caminhoFoto, setCaminhoFoto] = useState<string | null>(null);
  const [previas, setPrevias] = useState<Map<string, string>>(new Map());
  const [enviando, setEnviando] = useState(false);
  const campo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!uid) return;
    let vivo = true;
    (async () => {
      const [{ data: m }, { data: linhas }] = await Promise.all([
        supabase.from("provador_modelos").select("foto_modelo_url").eq("user_id", uid).maybeSingle(),
        supabase.from("looks_provador_fotos").select("assinatura_pecas, imagem_url").order("created_at", { ascending: false }).limit(200),
      ]);
      if (!vivo) return;
      setCaminhoFoto(m?.foto_modelo_url ?? null);
      if (!linhas?.length) return setPrevias(new Map());
      const { data: urls } = await supabase.storage.from("fotos").createSignedUrls(linhas.map((l) => l.imagem_url), VALIDADE);
      if (!vivo) return;
      const porCaminho = new Map((urls ?? []).map((u) => [u.path, u.signedUrl]));
      setPrevias(new Map(linhas.flatMap((l) => (porCaminho.get(l.imagem_url) ? [[l.assinatura_pecas, porCaminho.get(l.imagem_url)!]] : []))));
    })().catch(() => {});
    return () => {
      vivo = false;
    };
  }, [uid]);

  const guardar = useCallback((a: string, url: string) => setPrevias((m) => new Map(m).set(a, url)), []);

  const enviar = async (arquivo: File) => {
    if (!uid) return;
    if (!ehImagem(arquivo)) return avisar("Escolha uma foto.");
    setEnviando(true);
    try {
      const blob = await paraJpeg(arquivo);
      const caminho = `${pastaProvador(uid)}/base-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from("fotos").upload(caminho, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      const { error: erroTabela } = await supabase
        .from("provador_modelos")
        .upsert({ user_id: uid, foto_modelo_url: caminho, updated_at: new Date().toISOString() });
      if (erroTabela) {
        await supabase.storage.from("fotos").remove([caminho]);
        throw erroTabela;
      }
      // Foto nova: as prévias antigas eram de outra foto, saem junto com a foto anterior
      const { data: antigas } = await supabase.from("looks_provador_fotos").select("imagem_url");
      const remover = [...(antigas ?? []).map((a) => a.imagem_url), ...(caminhoFoto ? [caminhoFoto] : [])];
      await supabase.from("looks_provador_fotos").delete().eq("user_id", uid);
      if (remover.length) await supabase.storage.from("fotos").remove(remover);
      setPrevias(new Map());
      setCaminhoFoto(caminho);
      avisar(caminhoFoto ? "Foto base trocada" : "Foto base salva");
    } catch {
      avisar("A foto base não foi enviada. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  };

  if (!sessao) return null;
  return {
    sessao,
    temFoto: !!caminhoFoto,
    previas,
    guardar,
    enviando,
    escolherFoto: () => campo.current?.click(),
    input: (
      <input
        ref={campo}
        type="file"
        accept={ACEITOS}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) enviar(f);
        }}
      />
    ),
  };
}

/** Botão discreto para enviar ou trocar a foto de corpo inteiro. */
export function BotaoFotoBase({ provador }: { provador: Provador }) {
  return (
    <div className="foto-base">
      <button type="button" className="btn small ghost" onClick={provador.escolherFoto} disabled={provador.enviando}>
        {provador.enviando ? "Enviando..." : "Minha foto base"}
      </button>
      <span className="note">
        {provador.temFoto ? "Sua foto de corpo inteiro está salva só na sua conta." : "Uma foto de corpo inteiro, de frente, para o Provador Virtual."}
      </span>
      {provador.input}
    </div>
  );
}

/** "VER EM MIM": mostra a prévia já gerada dessa combinação, ou gera uma nova. */
export function VerEmMim({ provador, pecas, avisar }: { provador: Provador; pecas: PecaNoLook[]; avisar: (m: string) => void }) {
  const assinatura = assinaturaDe(pecas.map((p) => p.id));
  const previa = provador.previas.get(assinatura);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => setErro(null), [assinatura]);

  const gerar = async (forcar: boolean) => {
    if (!provador.temFoto) return provador.escolherFoto();
    setGerando(true);
    setErro(null);
    try {
      const r = await fetch("/api/provador-look", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${provador.sessao.access_token}` },
        body: JSON.stringify({
          forcar,
          pecas: pecas.map((p) => ({ id: p.id, nome: p.nome, cor: p.cor, categoria: p.categoria })),
        }),
      });
      const d = (await r.json().catch(() => ({}))) as { imagem?: string; erro?: string };
      if (!r.ok || !d.imagem) throw new Error(d.erro ?? "Não consegui montar sua prévia. Tente de novo.");
      provador.guardar(assinatura, d.imagem);
    } catch (e) {
      const m = e instanceof Error ? e.message : "Não consegui montar sua prévia. Tente de novo.";
      setErro(m);
      avisar(m);
    } finally {
      setGerando(false);
    }
  };

  if (!GERAR && !previa) return null;
  return (
    <div className="ver-em-mim">
      {previa && !gerando && (
        <figure className="previa">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previa} alt={`Sua prévia com ${pecas.map((p) => p.nome).join(", ")}`} />
          <figcaption>Sua prévia · Provador Virtual</figcaption>
        </figure>
      )}
      {gerando && (
        <div className="previa carregando" role="status">
          <span>Visualizando em você...</span>
        </div>
      )}
      {erro && !gerando && <p className="note">{erro}</p>}
      {GERAR && <div className="row">
        {previa ? (
          <button type="button" className="btn small ghost" disabled={gerando} onClick={() => gerar(true)}>
            Gerar novamente
          </button>
        ) : (
          <button type="button" className="btn small ghost" disabled={gerando || provador.enviando} onClick={() => gerar(false)}>
            Ver em mim
          </button>
        )}
      </div>}
      {GERAR && !provador.temFoto && !previa && <p className="note">Primeiro envie sua foto base de corpo inteiro.</p>}
    </div>
  );
}
