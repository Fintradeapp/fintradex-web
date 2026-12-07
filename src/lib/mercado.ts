// Motor de precios SIMULADOS de FintradeX.
// El precio de cada instrumento es una función determinista del tiempo: todos los usuarios
// y el servidor ven exactamente el mismo precio en el mismo instante, sin guardar nada.
// No son cotizaciones reales.
import { MAPA, type Instrumento, type Sesion } from './catalogo';

const AÑO = 365.25 * 24 * 3600;
const CAPAS = [15, 60, 300, 1800, 3 * 3600, 86400, 5 * 86400, 30 * 86400, 120 * 86400, 365 * 86400, 4 * 365 * 86400];
const SPREAD: Record<string, number> = { accion: 0.001, indice: 0.0004, divisa: 0.0001, materia: 0.0005, cripto: 0.001 };

function semilla(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function hash(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(c | 0, 0x27d4eb2f);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
// La semilla secreta impide calcular precios futuros a partir del código público.
// Debe fijarse UNA vez en el servidor (SEMILLA_MERCADO) y no cambiarse nunca: cambiarla cambia todos los precios.
const SAL = process.env.SEMILLA_MERCADO || 'fintradex-desarrollo';
const SEMILLAS = new Map<string, number>();
const sem = (s: string) => { let v = SEMILLAS.get(s); if (v === undefined) { v = semilla(`${SAL}:${s}`); SEMILLAS.set(s, v); } return v; };

// Logaritmo del precio medio en el segundo t (sin tener en cuenta el horario de mercado)
function logPrecio(ins: Instrumento, t: number): number {
  const s = sem(ins.simbolo);
  let v = Math.log(ins.base);
  for (let k = 0; k < CAPAS.length; k++) {
    const T = CAPAS[k];
    const amp = ins.vol * Math.sqrt(T / AÑO) * (k >= CAPAS.length - 2 ? 0.35 : 1.2);
    const x = t / T, i = Math.floor(x), f = x - i;
    const a = hash(s, k, i) * 2 - 1, b = hash(s, k, i + 1) * 2 - 1;
    const u = f * f * (3 - 2 * f);
    v += amp * (a + (b - a) * u);
  }
  return v;
}

// ---------- Horarios de mercado ----------
interface DefSesion { tz: string; ini: number; fin: number } // minutos locales
const SESIONES: Record<Exclude<Sesion, 'fx' | 'cripto' | 'bce'>, DefSesion> = {
  eu: { tz: 'Europe/Madrid', ini: 9 * 60, fin: 17 * 60 + 30 },
  us: { tz: 'America/New_York', ini: 9 * 60 + 30, fin: 16 * 60 },
  mx: { tz: 'America/Mexico_City', ini: 8 * 60 + 30, fin: 15 * 60 },
  br: { tz: 'America/Sao_Paulo', ini: 10 * 60, fin: 17 * 60 },
  ar: { tz: 'America/Argentina/Buenos_Aires', ini: 11 * 60, fin: 17 * 60 },
  au: { tz: 'Australia/Sydney', ini: 10 * 60, fin: 16 * 60 },
};
export const HORARIO_TEXTO: Record<Sesion, string> = {
  eu: 'L-V 9:00–17:30 (hora de Madrid)', us: 'L-V 9:30–16:00 (hora de Nueva York)', mx: 'L-V 8:30–15:00 (hora de Ciudad de México)',
  br: 'L-V 10:00–17:00 (hora de São Paulo)', ar: 'L-V 11:00–17:00 (hora de Buenos Aires)', au: 'L-V 10:00–16:00 (hora de Sídney)',
  fx: 'Domingo 22:00 a viernes 22:00 (UTC)', cripto: '24 horas, 7 días',
  bce: 'Un cambio al día, en días hábiles, hacia las 16:00 (hora central europea). Las órdenes se ejecutan con el siguiente cambio publicado.',
};

const FORMATOS = new Map<string, Intl.DateTimeFormat>();
function partes(tMs: number, tz: string) {
  let f = FORMATOS.get(tz);
  if (!f) { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short' }); FORMATOS.set(tz, f); }
  const p: Record<string, string> = {};
  for (const x of f.formatToParts(new Date(tMs))) p[x.type] = x.value;
  const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { y: +p.year, m: +p.month, d: +p.day, min: +p.hour * 60 + +p.minute, s: +p.second, dow };
}
// Instante UTC (ms) de una hora local
export function utcDeLocal(y: number, m: number, d: number, minutos: number, tz: string): number {
  let g = Date.UTC(y, m - 1, d, 0, minutos);
  for (let i = 0; i < 2; i++) {
    const p = partes(g, tz);
    const comoUtc = Date.UTC(p.y, p.m - 1, p.d, 0, p.min, p.s);
    g -= comoUtc - Date.UTC(y, m - 1, d, 0, minutos);
  }
  return g;
}

/** Sesión (inicio y fin en ms) que contiene t, o la última que terminó antes de t, o la siguiente. */
function sesionDia(ses: Sesion, tMs: number, desplazDias: number): { ini: number; fin: number } | null {
  if (ses === 'cripto') return null;
  if (ses === 'fx' || ses === 'bce') return null;
  const def = SESIONES[ses];
  const p = partes(tMs + desplazDias * 86400000, def.tz);
  if (p.dow === 0 || p.dow === 6) return null;
  return { ini: utcDeLocal(p.y, p.m, p.d, def.ini, def.tz), fin: utcDeLocal(p.y, p.m, p.d, def.fin, def.tz) };
}

export function mercadoAbierto(ins: Instrumento, tMs: number): boolean {
  if (ins.sesion === 'cripto') return true;
  if (ins.sesion === 'fx') {
    const d = new Date(tMs), dow = d.getUTCDay(), h = d.getUTCHours();
    if (dow === 6) return false;
    if (dow === 5 && h >= 22) return false;
    if (dow === 0 && h < 22) return false;
    return true;
  }
  const s = sesionDia(ins.sesion, tMs, 0);
  return !!s && tMs >= s.ini && tMs < s.fin;
}

/** Último instante con mercado abierto <= t (ms). */
export function tiempoEfectivo(ins: Instrumento, tMs: number): number {
  if (mercadoAbierto(ins, tMs)) return tMs;
  if (ins.sesion === 'fx') {
    const d = new Date(tMs), dow = d.getUTCDay();
    const viernes = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((dow + 2) % 7), 22, 0, 0));
    return viernes.getTime() - 1000;
  }
  for (let k = 0; k >= -7; k--) {
    const s = sesionDia(ins.sesion, tMs, k);
    if (s && s.fin <= tMs) return s.fin - 1000;
    if (s && k === 0 && tMs < s.ini) continue;
  }
  return tMs;
}

/** Próxima apertura (ms) a partir de t, si el mercado está cerrado. */
export function proximaApertura(ins: Instrumento, tMs: number): number | null {
  if (mercadoAbierto(ins, tMs)) return tMs;
  if (ins.sesion === 'cripto') return tMs;
  if (ins.sesion === 'fx') {
    const d = new Date(tMs), dow = d.getUTCDay();
    const dias = (7 - dow) % 7;
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + dias, 22, 0, 0);
  }
  for (let k = 0; k <= 7; k++) {
    const s = sesionDia(ins.sesion, tMs, k);
    if (s && s.ini > tMs) return s.ini;
  }
  return null;
}

// ---------- Precios ----------
/** Precio medio en el instante t (ms); fuera de horario, el del último cierre. */
export function precioMedio(sim: string, tMs: number): number {
  const ins = MAPA[sim];
  const te = tiempoEfectivo(ins, tMs);
  return redondear(Math.exp(logPrecio(ins, te / 1000)), ins.decimales + 2);
}
const redondear = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;

export type Origen = 'simulado' | 'real_diario' | 'real_retrasado';
export interface Cotizacion {
  simbolo: string; bid: number; ask: number; medio: number; abierto: boolean;
  /** Instante del precio (ms). En los precios reales, cuándo lo publicó la fuente. */
  t: number;
  /** Euros por unidad de la divisa del instrumento. */
  cambio: number;
  /** Dólares por unidad de la divisa del instrumento (para cuentas en USD). */
  cambioUSD: number;
  var24: number; origen: Origen; fuente: string;
}

export function bidAsk(sim: string, medio: number) {
  const ins = MAPA[sim], s = SPREAD[ins.clase] / 2, d = ins.decimales;
  return { bid: redondear(medio * (1 - s), d), ask: redondear(medio * (1 + s), d) };
}

// Euros por unidad de cada divisa (con los cruces simulados)
export function cambioEUR(divisa: string, tMs: number): number {
  if (divisa === 'EUR') return 1;
  const eurusd = precioMedio('EURUSD', tMs);
  switch (divisa) {
    case 'USD': return 1 / eurusd;
    case 'GBP': return precioMedio('GBPUSD', tMs) / eurusd;
    case 'JPY': return 1 / (precioMedio('USDJPY', tMs) * eurusd);
    case 'MXN': return 1 / (precioMedio('USDMXN', tMs) * eurusd);
    case 'BRL': return 1 / (precioMedio('USDBRL', tMs) * eurusd);
    case 'ARS': return 1 / (precioMedio('USDARS', tMs) * eurusd);
    case 'AUD': return precioMedio('AUDUSD', tMs) / eurusd;
    default: throw new Error(`Divisa sin cambio: ${divisa}`);
  }
}

export function cotizacion(sim: string, tMs = Date.now()): Cotizacion {
  const ins = MAPA[sim];
  if (!ins) throw new Error(`Instrumento desconocido: ${sim}`);
  const medio = precioMedio(sim, tMs);
  const ayer = precioMedio(sim, tiempoEfectivo(ins, tMs) - 86400000);
  if (ins.fuente !== 'simulado') throw new Error(`${sim} usa precios reales: consulta precios.ts`);
  const cambio = cambioEUR(ins.divisa, tMs);
  return { simbolo: sim, ...bidAsk(sim, medio), medio, abierto: mercadoAbierto(ins, tMs), t: tMs, cambio, cambioUSD: cambio / cambioEUR('USD', tMs), var24: (medio / ayer - 1) * 100, origen: 'simulado', fuente: 'Simulador de FintradeX' };
}

/** Mapa de precios para las funciones de la base de datos. */
export function preciosPara(simbolos: Iterable<string>, tMs = Date.now()): Record<string, { bid: number; ask: number; cambio: number }> {
  const r: Record<string, { bid: number; ask: number; cambio: number }> = {};
  for (const s of new Set(simbolos)) { const c = cotizacion(s, tMs); r[s] = { bid: c.bid, ask: c.ask, cambio: c.cambio }; }
  return r;
}

// ---------- Velas ----------
export interface Vela { time: number; open: number; high: number; low: number; close: number; volume: number }

function velaEntre(ins: Instrumento, a: number, b: number): Vela {
  const pasos = Math.min(40, Math.max(4, Math.round((b - a) / 15000)));
  let h = -Infinity, l = Infinity, o = 0, c = 0;
  for (let i = 0; i <= pasos; i++) {
    const t = a + ((b - a - 1000) * i) / pasos;
    const p = Math.exp(logPrecio(ins, t / 1000));
    if (i === 0) o = p; if (i === pasos) c = p;
    if (p > h) h = p; if (p < l) l = p;
  }
  const d = ins.decimales;
  const vol = Math.round((b - a) / 60000 * 1000 * (0.4 + hash(sem(ins.simbolo), 99, Math.floor(a / 60000))) * (1 + 40 * Math.abs(c / o - 1)));
  return { time: Math.floor(a / 1000), open: redondear(o, d), high: redondear(h, d), low: redondear(l, d), close: redondear(c, d), volume: vol };
}

/** Tramos de mercado abierto dentro de [desde, hasta). */
function tramos(ins: Instrumento, desde: number, hasta: number): [number, number][] {
  if (ins.sesion === 'cripto') return [[desde, hasta]];
  const out: [number, number][] = [];
  if (ins.sesion === 'fx') {
    let a = desde;
    while (a < hasta) {
      if (mercadoAbierto(ins, a)) {
        const d = new Date(a), dow = d.getUTCDay();
        const cierre = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + ((5 - dow + 7) % 7), 22, 0, 0);
        const b = Math.min(hasta, cierre);
        out.push([a, b]); a = b;
      } else {
        a = proximaApertura(ins, a) ?? hasta;
      }
    }
    return out;
  }
  const dias = Math.ceil((hasta - desde) / 86400000) + 2;
  for (let k = -1; k <= dias; k++) {
    const s = sesionDia(ins.sesion, desde, k);
    if (!s) continue;
    const a = Math.max(s.ini, desde), b = Math.min(s.fin, hasta);
    if (b > a && !out.some(([x]) => x === a)) out.push([a, b]);
  }
  return out.sort((x, y) => x[0] - y[0]);
}

export const RANGOS = [
  { id: '1D', nombre: '1 día', velas: 'velas de 1 minuto', dur: 86400e3, int: 60e3 },
  { id: '3D', nombre: '72 horas', velas: 'velas de 15 minutos', dur: 3 * 86400e3, int: 900e3 },
  { id: '1S', nombre: '1 semana', velas: 'velas de 30 minutos', dur: 7 * 86400e3, int: 1800e3 },
  { id: '1M', nombre: '1 mes', velas: 'velas de 1 hora', dur: 31 * 86400e3, int: 3600e3 },
  { id: '3M', nombre: '3 meses', velas: 'velas de 4 horas', dur: 92 * 86400e3, int: 4 * 3600e3 },
  { id: '6M', nombre: '6 meses', velas: 'velas de 1 día', dur: 183 * 86400e3, int: 86400e3 },
  { id: '1A', nombre: '1 año', velas: 'velas de 1 semana', dur: 366 * 86400e3, int: 7 * 86400e3 },
  { id: '5A', nombre: '5 años', velas: 'velas de 1 semana', dur: 5 * 366 * 86400e3, int: 7 * 86400e3 },
] as const;
export type IdRango = (typeof RANGOS)[number]['id'];

export function velas(sim: string, rango: IdRango, ahora = Date.now()): Vela[] {
  const ins = MAPA[sim];
  const R = RANGOS.find((r) => r.id === rango) ?? RANGOS[3];
  const hasta = Math.min(ahora, tiempoEfectivo(ins, ahora) + 1000);
  const desde = hasta - R.dur;
  const out: Vela[] = [];
  const trs = tramos(ins, desde, hasta);
  if (R.int >= 86400e3) {
    // diarias: una vela por sesión (o por día UTC); semanales: agrupadas por semana (lunes)
    const dias: Vela[] = [];
    if (ins.sesion === 'cripto' || ins.sesion === 'fx') {
      for (let d = Math.floor(desde / 86400e3) * 86400e3; d < hasta; d += 86400e3) {
        for (const [a, b] of trs) { const x = Math.max(a, d), y = Math.min(b, d + 86400e3, hasta); if (y > x) { dias.push(velaEntre(ins, x, y)); dias[dias.length - 1].time = Math.floor(d / 1000); } }
      }
    } else {
      for (const [a, b] of trs) { const v = velaEntre(ins, a, b); v.time = Math.floor(Date.UTC(new Date(a).getUTCFullYear(), new Date(a).getUTCMonth(), new Date(a).getUTCDate()) / 1000); dias.push(v); }
    }
    const unicos = new Map<number, Vela>();
    for (const v of dias) {
      const clave = R.int > 86400e3 ? v.time - ((new Date(v.time * 1000).getUTCDay() + 6) % 7) * 86400 : v.time;
      const p = unicos.get(clave);
      if (!p) unicos.set(clave, { ...v, time: clave });
      else { p.high = Math.max(p.high, v.high); p.low = Math.min(p.low, v.low); p.close = v.close; p.volume += v.volume; }
    }
    out.push(...[...unicos.values()].sort((a, b) => a.time - b.time));
  } else {
    for (const [a, b] of trs) {
      for (let s = Math.floor(a / R.int) * R.int; s < b; s += R.int) {
        const x = Math.max(s, a), y = Math.min(s + R.int, b);
        if (y - x < 1000) continue;
        const v = velaEntre(ins, x, y); v.time = Math.floor(x / 1000);
        if (!out.length || out[out.length - 1].time < v.time) out.push(v);
      }
    }
  }
  return out;
}

// ---------- Vigilancia de órdenes ----------
export type Lado = 'bid' | 'ask';
/**
 * Primer instante en (desde, hasta] en que el precio (bid o ask) cruza el nivel.
 * dir 'arriba': precio >= nivel; 'abajo': precio <= nivel.
 * Si el precio ya estaba al otro lado al empezar (p. ej. hueco de apertura), se ejecuta a ese precio.
 */
export function primerCruce(sim: string, desde: number, hasta: number, nivel: number, dir: 'arriba' | 'abajo', lado: Lado): { t: number; precio: number } | null {
  const ins = MAPA[sim];
  const s = SPREAD[ins.clase] / 2, f = lado === 'bid' ? 1 - s : 1 + s;
  const cumple = (p: number) => (dir === 'arriba' ? p >= nivel : p <= nivel);
  const limite = Math.max(desde, hasta - 31 * 86400e3);
  for (const [a, b] of tramos(ins, limite, hasta)) {
    for (let t = a; t < b; t += 15000) {
      const p = Math.exp(logPrecio(ins, t / 1000)) * f;
      if (cumple(p)) {
        const primero = t === a; // apertura de tramo o inicio de la revisión: posible hueco
        return { t, precio: redondear(primero ? p : nivel, ins.decimales) };
      }
    }
  }
  return null;
}

/** Factor que convierte el precio medio en bid (venta) o ask (compra). */
export function factorLado(sim: string, lado: Lado): number {
  const s = SPREAD[MAPA[sim].clase] / 2;
  return lado === 'bid' ? 1 - s : 1 + s;
}
