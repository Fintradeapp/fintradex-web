// Logotipo propio de FintradeX: monograma con una X formada por dos trazos de gráfico.
export function Isotipo({ tam = 32 }: { tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="9" fill="#0B1F3A" />
      <rect x="1.5" y="1.5" width="37" height="37" rx="8" fill="none" stroke="#C9A227" strokeWidth="1.5" />
      <path d="M9 30 L17 21 L22 25 L31 10" stroke="#C9A227" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9 10 L31 30" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="31" cy="10" r="2.6" fill="#C9A227" />
    </svg>
  );
}
export default function Logo({ claro = false, tam = 32 }: { claro?: boolean; tam?: number }) {
  return (
    <span className="inline-flex items-center gap-2" aria-label="FintradeX">
      <Isotipo tam={tam} />
      <span className={`text-xl font-extrabold tracking-tight ${claro ? 'text-white' : 'text-marino'}`}>Fintrade<span className="text-oro">X</span></span>
    </span>
  );
}
