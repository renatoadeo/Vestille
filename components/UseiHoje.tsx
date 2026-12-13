"use client";

import { useState } from "react";
import type { PecaNoLook } from "@/lib/data";

export type UsarHoje = (pecas: PecaNoLook[]) => Promise<"registrado" | "desfeito" | null>;

/** Botão rápido "Usei hoje": soma um uso em cada peça (do card da peça ou do look inteiro).
    Depois do toque mostra "Usado hoje"; tocar de novo no mesmo dia desfaz. */
export function BotaoUseiHoje({
  pecas,
  usadasHoje,
  usar,
  avisar,
  pequeno = true,
}: {
  pecas: PecaNoLook[];
  usadasHoje: Set<string>;
  usar: UsarHoje;
  avisar?: (m: string) => void;
  pequeno?: boolean;
}) {
  const [ocupado, setOcupado] = useState(false);
  const validas = pecas.filter((p) => !p.falta);
  if (!validas.length) return null;
  const feito = validas.every((p) => usadasHoje.has(p.id));
  const umaPeca = validas.length === 1;
  return (
    <button
      type="button"
      className={`btn${pequeno ? " small" : ""} ${feito ? "usado" : "ghost"}`}
      aria-pressed={feito}
      disabled={ocupado}
      title={feito ? "Tocar de novo desfaz o uso de hoje" : undefined}
      onClick={async (e) => {
        e.stopPropagation();
        setOcupado(true);
        try {
          const r = await usar(validas);
          if (r === "registrado") avisar?.(umaPeca ? "Uso registrado" : `Uso registrado em ${validas.length} peças`);
          if (r === "desfeito") avisar?.("Uso de hoje desfeito");
        } finally {
          setOcupado(false);
        }
      }}
    >
      {feito ? "Usado hoje ✓" : "Usei hoje"}
    </button>
  );
}
