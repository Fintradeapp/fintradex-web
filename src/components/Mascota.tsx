// FindiX AI: mascota robot del asistente educativo, con los colores de FintradeX.
export const NOMBRE_IA = 'FindiX AI';
export type Animo = 'normal' | 'feliz' | 'pensando' | 'alerta';

export default function Mascota({ tam = 64, animo = 'normal', animada = true }: { tam?: number; animo?: Animo; animada?: boolean }) {
  const ojos = {
    normal: <><ellipse cx="46" cy="58" rx="6" ry="7" fill="#C9A227" /><ellipse cx="74" cy="58" rx="6" ry="7" fill="#C9A227" /><circle cx="48" cy="55" r="2" fill="#fff" /><circle cx="76" cy="55" r="2" fill="#fff" /></>,
    feliz: <><path d="M39 60 q7 -9 14 0" stroke="#C9A227" strokeWidth="4" fill="none" strokeLinecap="round" /><path d="M67 60 q7 -9 14 0" stroke="#C9A227" strokeWidth="4" fill="none" strokeLinecap="round" /></>,
    pensando: <><ellipse cx="46" cy="58" rx="6" ry="4" fill="#C9A227" /><ellipse cx="74" cy="56" rx="6" ry="6" fill="#C9A227" /><circle cx="77" cy="53" r="2" fill="#fff" /></>,
    alerta: <><circle cx="46" cy="58" r="7.5" fill="#C9A227" /><circle cx="74" cy="58" r="7.5" fill="#C9A227" /><circle cx="46" cy="58" r="3" fill="#0B1F3A" /><circle cx="74" cy="58" r="3" fill="#0B1F3A" /></>,
  }[animo];
  const boca = {
    normal: <path d="M50 72 q10 7 20 0" stroke="#C9A227" strokeWidth="3" fill="none" strokeLinecap="round" />,
    feliz: <path d="M47 70 q13 12 26 0 z" fill="#C9A227" />,
    pensando: <path d="M52 74 h14" stroke="#C9A227" strokeWidth="3" strokeLinecap="round" />,
    alerta: <ellipse cx="60" cy="74" rx="5" ry="4" fill="#C9A227" />,
  }[animo];
  return (
    <svg className={`mascota ${animada ? 'flota' : ''}`} width={tam} height={tam} viewBox="0 0 120 120" role="img" aria-label={`${NOMBRE_IA}, robot asistente`}>
      <ellipse cx="60" cy="114" rx="26" ry="4" fill="#0B1F3A" opacity=".15" />
      <line x1="60" y1="22" x2="60" y2="10" stroke="#0B1F3A" strokeWidth="4" strokeLinecap="round" />
      <circle className="antena" cx="60" cy="8" r="6" fill="#C9A227" stroke="#0B1F3A" strokeWidth="2" />
      <rect x="12" y="46" width="10" height="24" rx="4" fill="#C9A227" stroke="#0B1F3A" strokeWidth="2" />
      <rect x="98" y="46" width="10" height="24" rx="4" fill="#C9A227" stroke="#0B1F3A" strokeWidth="2" />
      <rect x="20" y="22" width="80" height="68" rx="20" fill="#0B1F3A" />
      <rect x="20" y="22" width="80" height="68" rx="20" fill="none" stroke="#C9A227" strokeWidth="2.5" />
      <rect x="30" y="36" width="60" height="46" rx="14" fill="#13294B" stroke="#ffffff" strokeOpacity=".9" strokeWidth="2" />
      {ojos}{boca}
      <rect x="38" y="90" width="44" height="20" rx="8" fill="#ffffff" stroke="#0B1F3A" strokeWidth="2.5" />
      <path d="M48 104 l6 -6 5 4 9 -8" stroke="#C9A227" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
