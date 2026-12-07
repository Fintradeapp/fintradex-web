// Sección de cada noticia (reglas por palabras clave) y detección de noticias que cuentan el mismo acontecimiento.
// Es una estimación automática: no cambia el texto de la noticia, solo dónde se muestra.
import type { FuenteNoticias, Seccion } from './fuentes';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// Orden de prioridad: la primera regla que coincide decide la sección.
const REGLAS: [Seccion, RegExp][] = [
  ['cripto', /\b(bitcoin|btc|ether(eum)?|crypto\w*|cripto\w*|stablecoins?|blockchain|solana|xrp|binance|coinbase|tokeni[sz]\w*|defi|nft)\b/],
  ['bancos_centrales', /\b(fed|federal reserve|reserva federal|fomc|ecb|bce|banco central|central banks?|bank of england|boe|bank of japan|boj|banco de espana|powell|lagarde|bailey|ueda|rate (cut|hike|decision)s?|interest rates?|tipos de interes|monetary policy|politica monetaria)\b/],
  ['forex', /\b(forex|currenc(y|ies)|divisas?|dollar index|dxy|euro(?! (stoxx|zone|area))|eur\/usd|usd\/jpy|gbp|yen|sterling|libra esterlina|peso|yuan|franco suizo|exchange rates?|tipo de cambio)\b/],
  ['materias_primas', /\b(oil|crude|brent|wti|opec|opep|petroleo|crudo|natural gas|gas natural|gold|oro|silver|plata|copper|cobre|commodit\w*|materias primas|wheat|trigo|lithium|litio)\b/],
  ['tecnologia', /\b(ai|artificial intelligence|inteligencia artificial|chips?|semiconductor\w*|nvidia|apple|microsoft|alphabet|google|meta|amazon|tesla|openai|anthropic|software|cloud|tech|tecnologic\w*)\b/],
  ['empresas', /\b(earnings|results|resultados|profit|beneficio|revenue|ingresos|ceo|merger|acquisition|takeover|fusion|adquisicion|opa|ipo|salida a bolsa|dividend\w*|guidance|layoffs|despidos|bankrupt\w*|quiebra)\b/],
  ['bolsa', /\b(stocks?|shares|equit\w*|s&p|dow|nasdaq|ibex|euro stoxx|stoxx|ftse|dax|nikkei|wall street|bolsa|acciones|indices?|index|rally|sell-?off|bonds?|treasur\w*|yields?|bonos?|rentabilidad del bono)\b/],
  ['economia', /\b(inflation|inflacion|cpi|ipc|gdp|pib|jobs|payrolls|employment|empleo|paro|unemployment|recession|recesion|economy|economia|tariffs?|aranceles?|trade|deficit|deuda|debt|consumer|consumo|retail sales|ventas minoristas|housing|vivienda)\b/],
];

export function seccionDe(titular: string, resumen: string, f: Pick<FuenteNoticias, 'tipo' | 'seccion'>): Seccion {
  // Las fuentes oficiales ya dicen de qué tratan (un banco central habla de política monetaria aunque cite el euro).
  if (f.tipo === 'banco_central') return 'bancos_centrales';
  if (f.tipo === 'emisores') return 'empresas';
  const t = norm(titular);
  for (const [s, re] of REGLAS) if (re.test(t)) return s;
  const r = norm(resumen);
  for (const [s, re] of REGLAS) if (re.test(r)) return s;
  return f.seccion;
}

// ---------- Mismo acontecimiento en varias fuentes ----------
const VACIAS = new Set(('a an the of to in on for and or with by at from as is are was be its it this that after before over amid into new says said ' +
  'el la los las un una de del al y o en por para con sin sobre tras ante que se su sus es son fue ha han lo como mas mas').split(' '));

export function palabrasClave(titular: string): Set<string> {
  return new Set(norm(titular).replace(/[^a-z0-9%$€\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !VACIAS.has(w)));
}

export function parecido(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let comun = 0;
  for (const w of a) if (b.has(w)) comun++;
  return comun / Math.min(a.size, b.size);
}

/**
 * Agrupa noticias de fuentes distintas que cuentan lo mismo (titulares muy parecidos, publicados con menos de 12 h de diferencia).
 * Devuelve la lista sin repetidos: se queda la noticia publicada primero y las demás pasan a «también informan»,
 * conservando cada una su fuente y su enlace.
 */
export function agrupar<T extends { id: string; titular: string; fecha: string; fuente: { nombre: string }; enlace: string; tambien?: { fuente: string; enlace: string; fecha: string }[] }>(lista: T[], umbral = 0.7): T[] {
  const ordenadas = [...lista].sort((a, b) => a.fecha.localeCompare(b.fecha)); // la primera en publicarse encabeza el grupo
  const grupos: { cabeza: T; claves: Set<string>; t: number }[] = [];
  for (const n of ordenadas) {
    const claves = palabrasClave(n.titular);
    const t = Date.parse(n.fecha);
    const g = claves.size >= 4 ? grupos.find((x) => x.cabeza.fuente.nombre !== n.fuente.nombre && Math.abs(t - x.t) < 12 * 3_600_000 && parecido(x.claves, claves) >= umbral) : undefined;
    if (g) {
      if (!g.cabeza.tambien?.some((x) => x.fuente === n.fuente.nombre)) g.cabeza.tambien = [...(g.cabeza.tambien ?? []), { fuente: n.fuente.nombre, enlace: n.enlace, fecha: n.fecha }];
    } else grupos.push({ cabeza: { ...n, tambien: n.tambien ?? [] }, claves, t });
  }
  return grupos.map((g) => g.cabeza).sort((a, b) => b.fecha.localeCompare(a.fecha));
}
