import { CORES, SHAPES, formaDaPeca, type Peca } from "@/lib/data";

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
      <svg viewBox="0 0 100 100" role="img" aria-label={peca.nome}>
        <g
          fill={CORES[peca.cor]?.hex ?? "#999"}
          stroke="var(--ink)"
          strokeWidth={1.6}
          strokeLinejoin="round"
          dangerouslySetInnerHTML={{ __html: SHAPES[formaDaPeca(peca)] }}
        />
      </svg>
      {children}
    </div>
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
