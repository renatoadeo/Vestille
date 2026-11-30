"use client";

import { useId } from "react";
import { CORES, type Peca } from "@/lib/data";
import { FIGURAS, desenhoDaPeca, luminancia } from "@/lib/ilustracao";

export function Thumb({ peca, children }: { peca: Peca; children?: React.ReactNode }) {
  if (peca.foto) {
    return (
      <div className="thumb">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={peca.foto} alt={peca.nome} />
        {children}
      </div>
    );
  }
  return (
    <div className="thumb">
      <Ilustracao peca={peca} />
      {children}
    </div>
  );
}

/** Desenho editorial da peça (peças cadastradas sem foto): silhueta na cor da peça, contorno de 1px e costuras finas. */
export function Ilustracao({ peca }: { peca: Peca }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const fig = FIGURAS[desenhoDaPeca(peca)];
  const hex = CORES[peca.cor]?.hex ?? "#9A9A9A";
  const clara = luminancia(hex) > 0.35;
  const costura = clara ? "rgba(20,20,20,.38)" : "rgba(255,255,255,.42)";
  const motivo = clara ? "rgba(20,20,20,.55)" : "rgba(250,249,246,.75)";
  const padrao = peca.padrao;
  return (
    <svg className="ilus" viewBox={fig.vb ?? "0 0 100 100"} role="img" aria-label={`${peca.nome} (ilustração)`}>
      {padrao !== "liso" && (
        <defs>
          <pattern id={`m${id}`} width={padrao === "xadrez" ? 8 : 6} height={padrao === "xadrez" ? 8 : 6} patternUnits="userSpaceOnUse">
            {padrao === "listrado" && <rect width="6" height="2.2" fill={motivo} />}
            {padrao === "xadrez" && (
              <>
                <rect width="8" height="2" fill={motivo} opacity=".55" />
                <rect width="2" height="8" fill={motivo} opacity=".55" />
              </>
            )}
            {padrao === "poá" && <circle cx="3" cy="3" r="1.1" fill={motivo} />}
            {padrao === "estampado" && (
              <>
                <circle cx="1.5" cy="1.5" r="1.2" fill={motivo} />
                <path d="M3.5 4.5q1.2-1.6 2.4 0" stroke={motivo} strokeWidth=".7" fill="none" />
              </>
            )}
          </pattern>
        </defs>
      )}
      <path d={fig.corpo} fill={hex} />
      {padrao !== "liso" && <path d={fig.corpo} fill={`url(#m${id})`} />}
      {fig.costura && <path d={fig.costura} fill="none" stroke={costura} strokeWidth={0.8} strokeLinecap="round" strokeLinejoin="round" />}
      {fig.pesponto && <path d={fig.pesponto} fill="none" stroke="#C9A646" strokeWidth={0.7} strokeDasharray="1.4 1.1" />}
      {fig.botoes?.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.15} fill={costura} />)}
      <path d={fig.corpo} fill="none" stroke="var(--ink)" strokeWidth={1} strokeLinejoin="round" className="contorno" />
    </svg>
  );
}

/** Símbolo da marca: "V" serifado entrelaçado a um cabide de traço fino (viewBox quadrado).
    O contorno do V usa a cor de fundo (--knock) para o cabide parecer passar por trás dele. */
export function Monograma({ className, traco = 1.3 }: { className?: string; traco?: number }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth={traco} strokeLinecap="round" strokeLinejoin="round">
        <path stroke="var(--accent)" d="M45.6 23.6a4.4 4.4 0 1 1 6.6 3.9c-1.4.8-2.1 1.9-2.1 3.4v2.4" />
        <path d="M50.1 33.3 13.4 59.2c-1.6 1.1-.9 3.3 1 3.3h71.2c1.9 0 2.6-2.2 1-3.3L50.1 33.3" />
      </g>
      <path
        fill="currentColor"
        stroke="var(--knock, var(--paper))"
        strokeWidth={1.6}
        paintOrder="stroke"
        d="M28.6 35.8h17.6v1.3h-3.1l10.6 35.6 10.2-35.6h-4.3v-1.3h14.6v1.3h-3.4L53.5 82h-1.6L37 37.1h-8.4z"
      />
    </svg>
  );
}

/** Logotipo horizontal (cabeçalho): símbolo + VESTILLE em Cormorant Garamond. */
export function Logo() {
  return (
    <span className="logo" role="img" aria-label="Vestille">
      <Monograma traco={1.8} />
      <span aria-hidden="true">VESTILLE</span>
    </span>
  );
}

/** Composição vertical completa (entrada/login): símbolo, VESTILLE e o slogan. */
export function LogoCompleto() {
  return (
    <div className="logo-completo" role="img" aria-label="Vestille, monte seu look">
      <Monograma traco={1.1} />
      <b aria-hidden="true">VESTILLE</b>
      <small aria-hidden="true">MONTE SEU LOOK</small>
    </div>
  );
}
