// Logotipo de FintradeX: libro abierto con gráfico alcista y toro dorados (public/logo-fintradex.png, fondo transparente).
export function Isotipo({ tam = 32 }: { tam?: number }) {
  // La imagen es apaisada (299 × 192): se fija la altura y el ancho sale de la proporción.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo-fintradex.png" alt="" aria-hidden="true" width={Math.round(tam * 1.56)} height={tam} style={{ height: tam, width: 'auto' }} decoding="async" />;
}
export default function Logo({ claro = false, tam = 32 }: { claro?: boolean; tam?: number }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-2" aria-label="FintradeX">
      <Isotipo tam={Math.round(tam * 1.15)} />
      <span className={`text-xl font-extrabold tracking-tight ${claro ? 'text-white' : 'text-marino'}`}>Fintrade<span className="text-oro">X</span></span>
    </span>
  );
}
