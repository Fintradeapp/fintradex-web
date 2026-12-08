// Capa única de precios del servidor: simulados (mercado.ts) y REALES (BCE).
// Todo el servidor pide los precios aquí, nunca directamente a mercado.ts.
//
// Fuente real: cambios de referencia diarios del BCE (https://www.ecb.europa.eu/stats/eurofxref/), uno por día hábil.
// Su reutilización, también comercial, está permitida citando la fuente y sin alterar los datos.
import 'server-only';
import { MAPA, type DivisaCuenta, type Instrumento } from '../catalogo';
import { bidAsk, cotizacion, factorLado, primerCruce, proximaApertura, velas, type Cotizacion, type IdRango, type Lado, type Vela } from '../mercado';
import { cruceEnSerie, leerBCE, primeroTras, serieBCE, ultimoHasta, velasDeSerie, type DiaBCE } from '../reales';

export const FUENTE_BCE = 'Banco Central Europeo (cambio de referencia)';
const URL_BCE_90 = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml';
const URL_BCE_TODO = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml';

async function traer(url: string, ms = 12_000): Promise<Response> {
  const h: Record<string, string> = { 'User-Agent': 'FintradeX/1.0 (simulador educativo)', Accept: '*/*' };
  return fetch(url, { headers: h, signal: AbortSignal.timeout(ms), cache: 'no-store' });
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

// ---------- Interfaz pública ----------
/** Cotizaciones actuales. Los instrumentos reales sin precio disponible no aparecen en el resultado. */
export async function cotizaciones(simbolos: Iterable<string>, t = Date.now()): Promise<Record<string, Cotizacion>> {
  const sims = [...new Set(simbolos)].filter((s) => MAPA[s]);
  const out: Record<string, Cotizacion> = {};
  const necesitaBCE = sims.some((s) => MAPA[s].fuente === 'bce');
  const dias = necesitaBCE ? await diasBCE().catch((e) => { console.error('bce', String(e)); return null; }) : null;
  for (const s of sims) {
    const ins = MAPA[s];
    let q: Cotizacion | null = null;
    if (ins.fuente === 'simulado') q = cotizacion(s, t);
    else if (ins.fuente === 'bce' && dias) q = cotizBCE(ins, dias, t);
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
  const largo = ['6M', '1A', '5A'].includes(rango);
  const dias = await diasBCE(largo).catch(() => diasBCE());
  return { velas: velasDeSerie(serieBCE(dias, ins.idFuente!), rango, ahora, ins.decimales), nota: 'Un cambio por día hábil: en rangos cortos hay pocas velas.' };
}

async function serieReal(ins: Instrumento, desde: number, hasta: number) {
  const dias = await diasBCE(hasta - desde > 85 * 86400e3);
  return serieBCE(dias, ins.idFuente!);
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
  const dias = await diasBCE();
  const p = primeroTras(serieBCE(dias, ins.idFuente!), desde, hasta);
  return p ? cotizBCE(ins, dias, p.t) : null;
}

/** Texto de procedencia de cada precio, para mostrar junto a él. */
export const ORIGENES = {
  simulado: 'Simulado: precio generado por FintradeX, no es una cotización real.',
  real_diario: 'Real · cierre diario: cambio de referencia del Banco Central Europeo, publicado una vez al día.',
} as const;
