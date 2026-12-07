// Capa única de precios del servidor: simulados (mercado.ts) y REALES (BCE y CoinGecko).
// Todo el servidor pide los precios aquí, nunca directamente a mercado.ts.
//
// Fuentes reales (gratuitas):
//  - BCE: cambios de referencia diarios (https://www.ecb.europa.eu/stats/eurofxref/). Uno por día hábil.
//  - CoinGecko: API pública (sin clave) o, si existe COINGECKO_API_KEY, la clave Demo gratuita.
//    Su uso exige citar «Datos de CoinGecko». Se consulta como mucho una vez cada 5 minutos para todos
//    los usuarios (caché compartida en la base de datos) para respetar sus límites.
import 'server-only';
import { MAPA, type DivisaCuenta, type Instrumento } from '../catalogo';
import { bidAsk, cotizacion, factorLado, primerCruce, proximaApertura, velas, type Cotizacion, type IdRango, type Lado, type Vela } from '../mercado';
import { cruceEnSerie, leerBCE, primeroTras, serieBCE, ultimoHasta, velasDeSerie, type DiaBCE, type Punto } from '../reales';
import { configurado, rpc } from './db';

export const FUENTE_BCE = 'Banco Central Europeo (cambio de referencia)';
export const FUENTE_CG = 'CoinGecko';
const URL_BCE_90 = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml';
const URL_BCE_TODO = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml';
const URL_CG = 'https://api.coingecko.com/api/v3';
const CG_TTL = 5 * 60_000;      // como mucho una consulta de precios cada 5 minutos
const CG_CADUCA = 20 * 60_000;  // un precio de más de 20 minutos no se usa para operar

async function traer(url: string, ms = 12_000): Promise<Response> {
  const h: Record<string, string> = { 'User-Agent': 'FintradeX/1.0 (simulador educativo)', Accept: '*/*' };
  if (url.startsWith(URL_CG) && process.env.COINGECKO_API_KEY) h['x-cg-demo-api-key'] = process.env.COINGECKO_API_KEY;
  return fetch(url, { headers: h, signal: AbortSignal.timeout(ms), cache: 'no-store' });
}

// ---------- Caché compartida (base de datos) con respaldo en memoria ----------
const memoria = new Map<string, { datos: unknown; actualizado: number }>();
async function cacheLeer<T>(clave: string): Promise<{ datos: T; actualizado: number } | null> {
  const m = memoria.get(clave);
  if (m && Date.now() - m.actualizado < 30_000) return m as { datos: T; actualizado: number };
  if (configurado()) {
    try {
      const r = await rpc<{ datos: T; actualizado: string } | null>('fx_cache_leer', { p_clave: clave });
      if (r) { const x = { datos: r.datos, actualizado: Date.parse(r.actualizado) }; memoria.set(clave, x); return x; }
    } catch { /* si la base de datos falla, se usa la memoria */ }
  }
  return (m as { datos: T; actualizado: number }) ?? null;
}
async function cacheGuardar(clave: string, datos: unknown) {
  memoria.set(clave, { datos, actualizado: Date.now() });
  if (configurado()) await rpc('fx_cache_guardar', { p_clave: clave, p_datos: datos }).catch(() => {});
}

// ---------- BCE ----------
let bce90: { dias: DiaBCE[]; leido: number } | null = null;
let bceTodo: { dias: DiaBCE[]; leido: number } | null = null;
let bcePendiente: Promise<DiaBCE[]> | null = null;

async function diasBCE(largo = false): Promise<DiaBCE[]> {
  if (largo) {
    if (bceTodo && Date.now() - bceTodo.leido < 12 * 3600_000) return bceTodo.dias;
    const r = await traer(URL_BCE_TODO, 30_000);
    if (!r.ok) throw new Error(`BCE ${r.status}`);
    bceTodo = { dias: leerBCE(await r.text()), leido: Date.now() };
    return bceTodo.dias;
  }
  if (bce90 && Date.now() - bce90.leido < 15 * 60_000) return bce90.dias;
  bcePendiente ??= (async () => {
    try {
      const r = await traer(URL_BCE_90);
      if (!r.ok) throw new Error(`BCE ${r.status}`);
      const dias = leerBCE(await r.text());
      if (!dias.length) throw new Error('BCE sin datos');
      bce90 = { dias, leido: Date.now() };
      return dias;
    } catch (e) {
      if (bce90) return bce90.dias; // mejor el último dato conocido que nada
      throw e;
    } finally { bcePendiente = null; }
  })();
  return bcePendiente;
}

function cotizBCE(ins: Instrumento, dias: DiaBCE[], t: number): Cotizacion | null {
  const m = ins.idFuente!;
  const serie = serieBCE(dias, m);
  const u = ultimoHasta(serie, t);
  if (!u) return null;
  const dia = dias.find((d) => d.t === u.actual.t)!;
  const medio = u.actual.precio;
  return {
    simbolo: ins.simbolo, ...bidAsk(ins.simbolo, medio), medio,
    abierto: false, // un dato al día: las órdenes esperan al siguiente cambio publicado
    t: u.actual.t,
    cambio: 1 / medio,
    cambioUSD: (dia.tasas.USD ?? NaN) / medio,
    var24: u.previo ? (medio / u.previo.precio - 1) * 100 : 0,
    origen: 'real_diario', fuente: FUENTE_BCE,
  };
}

// ---------- CoinGecko ----------
interface PrecioCG { usd: number; eur: number; usd_24h_change?: number; last_updated_at?: number }
type PreciosCG = Record<string, PrecioCG>;
const IDS_CG = () => Object.values(MAPA).filter((i) => i.fuente === 'coingecko').map((i) => i.idFuente!);
let cgPendiente: Promise<{ datos: PreciosCG; actualizado: number } | null> | null = null;
let cgEsperaHasta = 0; // tras un error (p. ej. 429, demasiadas peticiones) se espera antes de reintentar

async function preciosCG(): Promise<{ datos: PreciosCG; actualizado: number } | null> {
  const c = await cacheLeer<PreciosCG>('cg:precios');
  if (c && Date.now() - c.actualizado < CG_TTL) return c;
  if (Date.now() < cgEsperaHasta) return c;
  cgPendiente ??= (async () => {
    try {
      const r = await traer(`${URL_CG}/simple/price?ids=${IDS_CG().join(',')}&vs_currencies=usd,eur&include_24hr_change=true&include_last_updated_at=true`);
      if (!r.ok) throw new Error(`CoinGecko ${r.status}`);
      const d = (await r.json()) as PreciosCG;
      if (!d || !Object.values(d).some((x) => x?.usd > 0)) throw new Error('CoinGecko sin datos');
      await cacheGuardar('cg:precios', d);
      // Muestras para vigilar órdenes condicionales y stops
      const muestras = Object.values(MAPA).filter((i) => i.fuente === 'coingecko' && d[i.idFuente!]?.usd > 0)
        .map((i) => ({ simbolo: i.simbolo, t: new Date((d[i.idFuente!].last_updated_at ?? Date.now() / 1000) * 1000).toISOString(), precio: d[i.idFuente!].usd }));
      if (configurado()) await rpc('fx_reales_guardar', { p_muestras: muestras }).catch((e) => console.error('reales_guardar', e));
      return { datos: d, actualizado: Date.now() };
    } catch (e) {
      console.error('coingecko', String(e));
      cgEsperaHasta = Date.now() + 60_000;
      return c; // último dato conocido (puede estar caducado: se marca así)
    } finally { cgPendiente = null; }
  })();
  return cgPendiente;
}

function cotizCG(ins: Instrumento, d: PreciosCG, ahora: number): Cotizacion | null {
  const p = d[ins.idFuente!];
  if (!p || !(p.usd > 0)) return null;
  const t = (p.last_updated_at ?? 0) * 1000;
  return {
    simbolo: ins.simbolo, ...bidAsk(ins.simbolo, p.usd), medio: p.usd,
    abierto: ahora - t < CG_CADUCA,
    t, cambio: p.eur > 0 ? p.eur / p.usd : NaN, cambioUSD: 1,
    var24: p.usd_24h_change ?? 0, origen: 'real_retrasado', fuente: FUENTE_CG,
  };
}

/** Precio de CoinGecko en un instante pasado: la última muestra guardada hasta ese momento (máximo 2 días antes). */
async function cotizCGPasada(ins: Instrumento, actual: PreciosCG, t: number): Promise<Cotizacion | null> {
  const serie = await serieReal(ins, t - 2 * 86400e3, t).catch(() => []);
  const u = serie.length ? serie[serie.length - 1] : null;
  const q = cotizCG(ins, actual, t);
  if (!u || !q) return null;
  return { ...q, ...bidAsk(ins.simbolo, u.precio), medio: u.precio, t: u.t, abierto: false, var24: 0 };
}

// ---------- Interfaz pública ----------
/** Cotizaciones actuales. Los instrumentos reales sin precio disponible no aparecen en el resultado. */
export async function cotizaciones(simbolos: Iterable<string>, t = Date.now()): Promise<Record<string, Cotizacion>> {
  const sims = [...new Set(simbolos)].filter((s) => MAPA[s]);
  const out: Record<string, Cotizacion> = {};
  const necesitaBCE = sims.some((s) => MAPA[s].fuente === 'bce');
  const necesitaCG = sims.some((s) => MAPA[s].fuente === 'coingecko');
  const [dias, cg] = await Promise.all([
    necesitaBCE ? diasBCE().catch((e) => { console.error('bce', String(e)); return null; }) : null,
    necesitaCG ? preciosCG() : null,
  ]);
  const pasado = t < Date.now() - CG_TTL;
  for (const s of sims) {
    const ins = MAPA[s];
    let q: Cotizacion | null = null;
    if (ins.fuente === 'simulado') q = cotizacion(s, t);
    else if (ins.fuente === 'bce' && dias) q = cotizBCE(ins, dias, t);
    else if (ins.fuente === 'coingecko' && cg) q = pasado ? await cotizCGPasada(ins, cg.datos, t) : cotizCG(ins, cg.datos, t);
    if (q) out[s] = q;
  }
  return out;
}

export async function cotizar(sim: string, t = Date.now()): Promise<Cotizacion | null> {
  return (await cotizaciones([sim], t))[sim] ?? null;
}

/** Cambio a la divisa de la cuenta: unidades de la cuenta por unidad de la divisa del instrumento. */
export const cambioCuenta = (q: Cotizacion, divisa: DivisaCuenta) => (divisa === 'USD' ? q.cambioUSD : q.cambio);

/** Mapa de precios para las funciones de la base de datos, en la divisa de la cuenta. */
export async function preciosCuenta(simbolos: Iterable<string>, divisa: DivisaCuenta, t = Date.now()) {
  const qs = await cotizaciones(simbolos, t);
  const r: Record<string, { bid: number; ask: number; cambio: number }> = {};
  for (const [s, q] of Object.entries(qs)) {
    const c = cambioCuenta(q, divisa);
    if (Number.isFinite(c) && c > 0) r[s] = { bid: q.bid, ask: q.ask, cambio: c };
  }
  return r;
}

/** Velas para el gráfico. */
export async function velasDe(sim: string, rango: IdRango, ahora = Date.now()): Promise<{ velas: Vela[]; nota?: string }> {
  const ins = MAPA[sim];
  if (ins.fuente === 'simulado') return { velas: velas(sim, rango, ahora) };
  if (ins.fuente === 'bce') {
    const largo = ['6M', '1A', '5A'].includes(rango);
    const dias = await diasBCE(largo).catch(() => diasBCE());
    return { velas: velasDeSerie(serieBCE(dias, ins.idFuente!), rango, ahora, ins.decimales), nota: 'Un cambio por día hábil: en rangos cortos hay pocas velas.' };
  }
  // CoinGecko: 1 día → puntos cada 5 min; 2–90 días → cada hora; más → diario. El plan gratuito llega a 365 días.
  const dias = { '1D': 1, '3D': 3, '1S': 7, '1M': 30, '3M': 90, '6M': 180, '1A': 365, '5A': 365 }[rango];
  const clave = `cg:grafico:${ins.idFuente}:${dias}`;
  const ttl = dias <= 1 ? 10 * 60_000 : dias <= 7 ? 30 * 60_000 : dias <= 90 ? 3 * 3600_000 : 12 * 3600_000;
  let c = await cacheLeer<[number, number][]>(clave);
  if (!c || Date.now() - c.actualizado > ttl) {
    try {
      const r = await traer(`${URL_CG}/coins/${ins.idFuente}/market_chart?vs_currency=usd&days=${dias}`);
      if (!r.ok) throw new Error(`CoinGecko ${r.status}`);
      const j = (await r.json()) as { prices?: [number, number][] };
      if (!j.prices?.length) throw new Error('CoinGecko sin datos');
      await cacheGuardar(clave, j.prices);
      c = { datos: j.prices, actualizado: Date.now() };
    } catch (e) {
      if (!c) throw e;
    }
  }
  const serie: Punto[] = c.datos.map(([t, precio]) => ({ t, precio }));
  return { velas: velasDeSerie(serie, rango, ahora, ins.decimales), nota: rango === '5A' ? 'Con el plan gratuito de CoinGecko solo hay datos del último año.' : undefined };
}

async function serieReal(ins: Instrumento, desde: number, hasta: number): Promise<Punto[]> {
  if (ins.fuente === 'bce') {
    const dias = await diasBCE(hasta - desde > 85 * 86400e3);
    return serieBCE(dias, ins.idFuente!);
  }
  if (!configurado()) return [];
  const r = await rpc<{ t: string; precio: number }[]>('fx_reales', { p_simbolo: ins.simbolo, p_desde: new Date(desde).toISOString(), p_hasta: new Date(hasta).toISOString() });
  return r.map((x) => ({ t: Date.parse(x.t), precio: Number(x.precio) }));
}

/** Primer momento en (desde, hasta] en que el precio cruza el nivel (órdenes condicionales y stops). */
export async function cruce(sim: string, desde: number, hasta: number, nivel: number, dir: 'arriba' | 'abajo', lado: Lado): Promise<{ t: number; precio: number } | null> {
  const ins = MAPA[sim];
  if (ins.fuente === 'simulado') return primerCruce(sim, desde, hasta, nivel, dir, lado);
  return cruceEnSerie(await serieReal(ins, desde, hasta), desde, hasta, nivel, dir, factorLado(sim, lado), ins.decimales);
}

/**
 * Para órdenes en cola (mercado cerrado o precio de cierre diario): primer precio disponible
 * después de `desde` y no más tarde de `hasta`, con el que se ejecutan.
 */
export async function siguientePrecio(sim: string, desde: number, hasta: number): Promise<Cotizacion | null> {
  const ins = MAPA[sim];
  if (ins.fuente === 'simulado') {
    const ap = proximaApertura(ins, desde);
    return ap !== null && ap <= hasta ? cotizacion(sim, ap) : null;
  }
  if (ins.fuente === 'bce') {
    const dias = await diasBCE();
    const p = primeroTras(serieBCE(dias, ins.idFuente!), desde, hasta);
    return p ? cotizBCE(ins, dias, p.t) : null;
  }
  const q = await cotizar(sim, hasta);
  return q && q.abierto && q.t > desde ? q : null;
}

/** Texto de procedencia de cada precio, para mostrar junto a él. */
export const ORIGENES = {
  simulado: 'Simulado: precio generado por FintradeX, no es una cotización real.',
  real_diario: 'Real · cierre diario: cambio de referencia del Banco Central Europeo, publicado una vez al día.',
  real_retrasado: 'Real · retrasado: precio de mercado de CoinGecko con unos minutos de retraso. Datos de CoinGecko.',
} as const;
