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

/** Monograma: "V" serifado com o gancho fino de um cabide saindo da haste direita. */
export function Monograma({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="20 10 60 72" aria-hidden="true" fill="currentColor">
      <path d="M22 29.2h21.5v1.6H22zM66 29.2h13v1.6H66zM27 30h10.6l15 50h-2.4zM71 30h2.6l-22.2 50h-1.2l.4-2.6z" />
      <path
        d="M72.3 29.4v-7.2c0-3.9-2.9-6.5-6.2-6.5-3.1 0-5.3 2.2-5.3 5"
        fill="none"
        stroke="var(--accent)"
        strokeWidth={2.1}
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Logotipo VESTILLE: o V é o monograma, o resto é Cormorant Garamond. */
export function Logo() {
  return (
    <span className="logo" role="img" aria-label="Vestille">
      <Monograma />
      <span aria-hidden="true">ESTILLE</span>
    </span>
  );
}
