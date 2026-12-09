// Ilustraciones de la página de inicio: SVG propios con la paleta de FintradeX (marino, oro y blanco).
// Son decorativas y esquemáticas: no representan datos reales.
const M = '#0B1F3A', M2 = '#13294B', M3 = '#1D3A66', O = '#C9A227', OC = '#F3E7BE', N = '#F4F6FA', L = '#D5DCE6', V = '#1E8E5A', R = '#C0392B';

function Marco({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return <svg viewBox="0 0 400 300" className="h-auto w-full" role="img" aria-label={etiqueta}>{children}</svg>;
}

/** Velas japonesas esquemáticas (x, apertura, cierre, máximo, mínimo). */
function Velas({ datos, ancho = 10 }: { datos: [number, number, number, number, number][]; ancho?: number }) {
  return <>{datos.map(([x, a, c, max, min], i) => {
    const sube = c < a; const col = sube ? V : R;
    return <g key={i}><line x1={x} y1={max} x2={x} y2={min} stroke={col} strokeWidth="2" /><rect x={x - ancho / 2} y={Math.min(a, c)} width={ancho} height={Math.max(3, Math.abs(a - c))} rx="1.5" fill={col} /></g>;
  })}</>;
}

export function IlusInicio() {
  return (
    <Marco etiqueta="Ordenador y móvil con un gráfico de bolsa simulado">
      <circle cx="300" cy="70" r="46" fill={O} opacity=".18" />
      <circle cx="70" cy="240" r="30" fill="#fff" opacity=".06" />
      <rect x="40" y="50" width="250" height="165" rx="12" fill="#fff" />
      <rect x="40" y="50" width="250" height="24" rx="12" fill={L} />
      <rect x="40" y="62" width="250" height="12" fill={L} />
      {[58, 70, 82].map((x) => <circle key={x} cx={x} cy="62" r="4" fill="#fff" />)}
      <g transform="translate(0 18)"><Velas datos={[[70, 170, 150, 140, 180], [90, 150, 160, 142, 168], [110, 160, 135, 125, 166], [130, 135, 120, 110, 142], [150, 120, 130, 114, 140], [170, 130, 105, 96, 136], [190, 105, 95, 86, 112], [210, 95, 110, 90, 118], [230, 110, 85, 78, 114], [250, 85, 72, 64, 90]]} /></g>
      <path d="M60 190 C110 182 150 150 200 128 S250 96 272 86" stroke={O} strokeWidth="3" fill="none" strokeLinecap="round" />
      <rect x="60" y="202" width="60" height="10" rx="5" fill={N} />
      <rect x="252" y="160" width="110" height="110" rx="16" fill={M2} stroke={O} strokeWidth="2.5" transform="rotate(8 307 215)" />
      <g transform="rotate(8 307 215)">
        <rect x="266" y="178" width="82" height="10" rx="5" fill="#fff" opacity=".2" />
        <rect x="266" y="198" width="39" height="24" rx="6" fill={V} />
        <rect x="309" y="198" width="39" height="24" rx="6" fill={R} />
        <path d="M279 214 l6 -7 6 7" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M322 207 l6 7 6 -7" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="266" y="230" width="82" height="24" rx="6" fill={O} />
        <text x="307" y="245" textAnchor="middle" fontSize="8" fontWeight="800" fill={M} fontFamily="sans-serif" letterSpacing=".5">VIRTUAL</text>
      </g>
    </Marco>
  );
}

export function IlusSimulador() {
  return (
    <Marco etiqueta="Panel del simulador con gráfico, orden y stop loss">
      <rect x="20" y="30" width="360" height="240" rx="16" fill={M} />
      <rect x="40" y="52" width="210" height="196" rx="10" fill={M2} />
      {[90, 130, 170, 210].map((y) => <line key={y} x1="50" y1={y} x2="240" y2={y} stroke="#fff" strokeOpacity=".08" />)}
      <Velas datos={[[62, 200, 185, 176, 208], [80, 185, 192, 178, 200], [98, 192, 170, 162, 196], [116, 170, 160, 150, 176], [134, 160, 166, 152, 172], [152, 166, 140, 132, 170], [170, 140, 128, 120, 146], [188, 128, 136, 122, 142], [206, 136, 112, 104, 140], [224, 112, 98, 90, 118]]} ancho={9} />
      <line x1="50" y1="222" x2="240" y2="222" stroke={R} strokeWidth="2" strokeDasharray="6 5" />
      <rect x="182" y="214" width="56" height="16" rx="4" fill={R} />
      <text x="210" y="226" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff" fontFamily="sans-serif">STOP</text>
      <line x1="50" y1="80" x2="240" y2="80" stroke={V} strokeWidth="2" strokeDasharray="6 5" />
      <rect x="182" y="72" width="56" height="16" rx="4" fill={V} />
      <text x="210" y="84" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff" fontFamily="sans-serif">OBJETIVO</text>
      <rect x="266" y="52" width="94" height="196" rx="10" fill="#fff" />
      <rect x="278" y="66" width="70" height="8" rx="4" fill={L} />
      <rect x="278" y="84" width="46" height="8" rx="4" fill={L} />
      {[108, 140].map((y) => <rect key={y} x="278" y={y} width="70" height="22" rx="6" fill={N} stroke={L} />)}
      <rect x="278" y="176" width="70" height="26" rx="7" fill={V} />
      <text x="313" y="193" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff" fontFamily="sans-serif">COMPRAR</text>
      <rect x="278" y="210" width="70" height="26" rx="7" fill="#fff" stroke={R} strokeWidth="2" />
      <text x="313" y="227" textAnchor="middle" fontSize="10" fontWeight="700" fill={R} fontFamily="sans-serif">VENDER</text>
    </Marco>
  );
}

export function IlusFormacion() {
  const libro = (x: number, y: number, c: string, t: string, rot: number) => (
    <g transform={`rotate(${rot} ${x + 45} ${y + 60})`}>
      <rect x={x} y={y} width="90" height="120" rx="6" fill={c} />
      <rect x={x} y={y} width="10" height="120" rx="3" fill="#000" opacity=".18" />
      <rect x={x + 20} y={y + 18} width="56" height="6" rx="3" fill={O} />
      <rect x={x + 20} y={y + 30} width="40" height="5" rx="2.5" fill="#fff" opacity=".5" />
      <text x={x + 48} y={y + 100} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff" fontFamily="sans-serif">{t}</text>
    </g>
  );
  return (
    <Marco etiqueta="Ebooks, curso y fichas de estudio de FintradeX">
      <circle cx="200" cy="150" r="120" fill={OC} opacity=".6" />
      {libro(70, 80, M3, 'CASOS', -10)}
      {libro(240, 80, M2, 'PROMPTS', 10)}
      {libro(155, 60, M, 'EBOOK', 0)}
      <rect x="120" y="190" width="160" height="70" rx="10" fill="#fff" stroke={L} />
      <path d="M200 196 v58" stroke={L} />
      {[208, 220, 232].map((y) => <g key={y}><rect x="132" y={y} width="56" height="5" rx="2.5" fill={L} /><rect x="212" y={y} width="56" height="5" rx="2.5" fill={L} /></g>)}
      <path d="M134 246 l8 6 14 -14" stroke={V} strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="318" cy="64" r="20" fill={O} /><path d="M310 64 l6 6 11 -12" stroke={M} strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Marco>
  );
}

export function IlusRetos() {
  return (
    <Marco etiqueta="Podio y trofeo de un reto entre amigos">
      <circle cx="200" cy="120" r="90" fill={O} opacity=".15" />
      <rect x="80" y="180" width="80" height="70" rx="6" fill={M3} />
      <rect x="160" y="150" width="80" height="100" rx="6" fill={M} />
      <rect x="240" y="200" width="80" height="50" rx="6" fill={M2} />
      {[['2', 120, 222], ['1', 200, 205], ['3', 280, 232]].map(([n, x, y]) => <text key={n} x={x} y={y} textAnchor="middle" fontSize="26" fontWeight="800" fill={O} fontFamily="sans-serif">{n}</text>)}
      <path d="M176 70 h48 v22 a24 24 0 0 1 -48 0 z" fill={O} />
      <path d="M176 76 h-12 a12 12 0 0 0 14 18 M224 76 h12 a12 12 0 0 1 -14 18" stroke={O} strokeWidth="4" fill="none" />
      <rect x="194" y="114" width="12" height="14" fill={O} /><rect x="182" y="128" width="36" height="8" rx="3" fill={O} />
      {[[120, 158], [200, 46], [280, 180]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="14" fill="#fff" stroke={M} strokeWidth="2" /><circle cx={x} cy={y - 3} r="5" fill={M} /><path d={`M${x - 8} ${y + 9} a8 7 0 0 1 16 0`} fill={M} /></g>)}
      <rect x="40" y="250" width="320" height="4" rx="2" fill={L} />
    </Marco>
  );
}

export function IlusRadar() {
  return (
    <Marco etiqueta="Radar de noticias con alertas de fuentes oficiales">
      <circle cx="150" cy="150" r="110" fill={M} />
      {[80, 50, 20].map((r) => <circle key={r} cx="150" cy="150" r={r} fill="none" stroke="#fff" strokeOpacity=".15" />)}
      <line x1="40" y1="150" x2="260" y2="150" stroke="#fff" strokeOpacity=".12" /><line x1="150" y1="40" x2="150" y2="260" stroke="#fff" strokeOpacity=".12" />
      <path d="M150 150 L150 40 A110 110 0 0 1 245 95 Z" fill={O} opacity=".35" />
      {[[190, 92], [118, 196], [214, 180]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="6" fill={O} />)}
      {[60, 120, 180].map((y, i) => (
        <g key={y}>
          <rect x="250" y={y} width="130" height="46" rx="10" fill="#fff" stroke={L} />
          <circle cx="270" cy={y + 23} r="7" fill={i === 0 ? O : i === 1 ? V : M3} />
          <rect x="284" y={y + 14} width="80" height="7" rx="3.5" fill={L} />
          <rect x="284" y={y + 27} width="54" height="6" rx="3" fill={N} />
        </g>
      ))}
    </Marco>
  );
}

export function IlusIA() {
  return (
    <Marco etiqueta="Asistente FindiX AI revisando estadísticas de una cartera virtual">
      <rect x="30" y="60" width="200" height="180" rx="14" fill="#fff" stroke={L} />
      <rect x="48" y="78" width="90" height="8" rx="4" fill={L} />
      {[[60, 70], [90, 110], [120, 50], [150, 130], [180, 95]].map(([x, h]) => <rect key={x} x={x} y={220 - h} width="20" height={h} rx="4" fill={x === 150 ? O : M3} />)}
      <line x1="48" y1="222" x2="212" y2="222" stroke={L} strokeWidth="2" />
      <g transform="translate(250 70)">
        <rect x="10" y="30" width="110" height="96" rx="26" fill={M} stroke={O} strokeWidth="3" />
        <rect x="24" y="48" width="82" height="58" rx="16" fill={M2} stroke="#fff" strokeOpacity=".9" strokeWidth="2" />
        <path d="M40 76 q8 -10 16 0 M74 76 q8 -10 16 0" stroke={O} strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M52 90 q13 10 26 0" stroke={O} strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <line x1="65" y1="30" x2="65" y2="14" stroke={M} strokeWidth="4" /><circle cx="65" cy="10" r="7" fill={O} stroke={M} strokeWidth="2" />
      </g>
      <path d="M252 214 q-14 6 -28 2 l10 -10" fill="#fff" stroke={L} />
      <rect x="232" y="196" width="140" height="56" rx="12" fill="#fff" stroke={L} />
      <rect x="246" y="210" width="100" height="7" rx="3.5" fill={L} /><rect x="246" y="224" width="70" height="7" rx="3.5" fill={OC} />
    </Marco>
  );
}

export function IlusComunidad() {
  const persona = (x: number, y: number, c: string) => <g><circle cx={x} cy={y} r="26" fill={c} /><circle cx={x} cy={y - 6} r="9" fill="#fff" /><path d={`M${x - 15} ${y + 16} a15 12 0 0 1 30 0`} fill="#fff" /></g>;
  return (
    <Marco etiqueta="Comunidad de usuarios conversando en los foros">
      <circle cx="200" cy="160" r="110" fill={N} />
      {persona(110, 190, M)}{persona(200, 220, O)}{persona(290, 190, M3)}
      <rect x="60" y="60" width="130" height="56" rx="14" fill="#fff" stroke={L} /><path d="M100 116 l-6 18 20 -18" fill="#fff" stroke={L} />
      <rect x="76" y="76" width="96" height="7" rx="3.5" fill={L} /><rect x="76" y="90" width="60" height="7" rx="3.5" fill={L} />
      <rect x="210" y="40" width="130" height="56" rx="14" fill={M} /><path d="M300 96 l6 18 -20 -18" fill={M} />
      <rect x="226" y="56" width="96" height="7" rx="3.5" fill="#fff" opacity=".6" /><rect x="226" y="70" width="70" height="7" rx="3.5" fill={O} />
    </Marco>
  );
}

export function IlusMercadoReal() {
  return (
    <Marco etiqueta="Paneles de cotizaciones de mercado reales">
      <rect x="30" y="50" width="340" height="200" rx="14" fill="#fff" stroke={L} />
      <rect x="30" y="50" width="340" height="40" rx="14" fill={M} /><rect x="30" y="76" width="340" height="14" fill={M} />
      <rect x="48" y="64" width="80" height="12" rx="6" fill={O} />
      <text x="88" y="74" textAnchor="middle" fontSize="9" fontWeight="800" fill={M} fontFamily="sans-serif">REAL</text>
      <path d="M50 210 L90 196 L120 204 L160 170 L200 180 L240 140 L280 150 L320 118 L350 126" stroke={M3} strokeWidth="3" fill="none" strokeLinejoin="round" />
      <path d="M50 210 L90 196 L120 204 L160 170 L200 180 L240 140 L280 150 L320 118 L350 126 L350 236 L50 236 Z" fill={M3} opacity=".08" />
      {[110, 150, 190].map((y) => <line key={y} x1="50" y1={y} x2="350" y2={y} stroke={L} strokeDasharray="4 6" />)}
    </Marco>
  );
}
