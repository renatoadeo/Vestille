"use client";

/* "Começar com peças básicas": checklist visual das peças curinga. A pessoa marca o que já tem e importa tudo de uma vez.
   Cada peça entra com a ilustração editorial; depois dá para abrir e trocar por foto real. */
import { useState } from "react";
import { BASICAS } from "@/lib/cadastroRapido";
import type { NovaPeca, Peca } from "@/lib/data";
import { Thumb } from "./Thumb";

export function Basicas({ importar }: { importar: (p: NovaPeca[]) => void }) {
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const alternar = (id: string) =>
    setMarcadas((m) => {
      const n = new Set(m);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const todas = marcadas.size === BASICAS.length;
  const total = marcadas.size;
  return (
    <section className="basicas" aria-label="Peças básicas">
      <div className="basicas-topo">
        <span className="count">
          {total ? `${total} de ${BASICAS.length} marcadas` : "Marque o que você já tem"}
        </span>
        <button className="link pequeno" onClick={() => setMarcadas(todas ? new Set() : new Set(BASICAS.map((b) => b.id)))}>
          {todas ? "Desmarcar todas" : "Marcar todas"}
        </button>
      </div>
      <div className="basicas-grade">
        {BASICAS.map(({ id, peca }) => {
          const marcada = marcadas.has(id);
          return (
            <button key={id} type="button" className="basica" aria-pressed={marcada} onClick={() => alternar(id)}>
              <Thumb peca={{ ...peca, id } as Peca}>
                <span className="basica-marca" aria-hidden>
                  {marcada && (
                    <svg viewBox="0 0 12 12" width="10" height="10">
                      <path d="M2 6.2 4.8 9 10 3" fill="none" stroke="currentColor" strokeWidth="1.3" />
                    </svg>
                  )}
                </span>
              </Thumb>
              <span className="nm">{peca.nome}</span>
            </button>
          );
        })}
      </div>
      <div className="basicas-acao">
        <button
          className="btn"
          disabled={!total}
          onClick={() => {
            importar(BASICAS.filter((b) => marcadas.has(b.id)).map((b) => b.peca));
            setMarcadas(new Set());
          }}
        >
          {total ? `Importar ${total} ${total === 1 ? "peça" : "peças"}` : "Importar peças"}
        </button>
      </div>
    </section>
  );
}
