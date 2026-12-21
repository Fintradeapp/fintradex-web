import type { ReactNode } from 'react';
/** Un texto de las cabeceras «de cine» (HeroScroll): etiqueta, título, texto y, opcionalmente, botones. */
export function Fase({ eti, titulo, texto, children }: { eti: string; titulo: string; texto: string; children?: ReactNode }) {
  return (
    <>
      <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-oro">{eti}</p>
      <h2 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">{titulo}</h2>
      <p className="mt-4 max-w-md text-lg text-white/85">{texto}</p>
      {children && <div className="mt-7 flex flex-wrap gap-3">{children}</div>}
    </>
  );
}
