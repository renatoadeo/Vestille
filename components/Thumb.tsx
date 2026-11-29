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

export function Logo() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M32 18v-3a4.5 4.5 0 1 0-4.5-4.5" />
      <path d="M32 18 8 32h48z" />
      <path d="M20 22h7l5 26 5-26h7" />
      <path d="M24 22l8 36 8-36" fill="currentColor" stroke="none" />
    </svg>
  );
}
