// Utilidades puras para los precios REALES (sin red): lectura de los cambios del BCE,
// velas y cruces de precio a partir de series de puntos. Se prueban en tests/reales.test.ts.
import { RANGOS, utcDeLocal, type IdRango, type Vela } from './mercado';

export interface Punto { t: number; precio: number }
export interface DiaBCE { fecha: string; t: number; tasas: Record<string, number> }

/** Instante en que se considera publicado el cambio del BCE de una fecha: 16:00, hora de Fráncfort. */
export function publicacionBCE(fecha: string): number {
  const [y, m, d] = fecha.split('-').map(Number);
  return utcDeLocal(y, m, d, 16 * 60, 'Europe/Berlin');
}

/** Lee los XML de cambios de referencia del BCE (diario, 90 días o histórico). Devuelve los días en orden cronológico. */
export function leerBCE(xml: string): DiaBCE[] {
  const dias: DiaBCE[] = [];
  const re = /<Cube\s+time=["'](\d{4}-\d{2}-\d{2})["']\s*>([\s\S]*?)<\/Cube>/g;
  for (const m of xml.matchAll(re)) {
    const tasas: Record<string, number> = {};
    for (const c of m[2].matchAll(/currency=["']([A-Z]{3})["']\s+rate=["']([\d.]+)["']/g)) {
      const v = Number(c[2]);
      if (Number.isFinite(v) && v > 0) tasas[c[1]] = v;
    }
    if (Object.keys(tasas).length) dias.push({ fecha: m[1], t: publicacionBCE(m[1]), tasas });
  }
  return dias.sort((a, b) => a.t - b.t);
}

/** Serie de una divisa (unidades por euro). */
export function serieBCE(dias: DiaBCE[], moneda: string): Punto[] {
  return dias.filter((d) => d.tasas[moneda]).map((d) => ({ t: d.t, precio: d.tasas[moneda] }));
}

/** Último punto publicado en o antes de t (y el anterior, para la variación). */
export function ultimoHasta(serie: Punto[], t: number): { actual: Punto; previo: Punto | null } | null {
  let i = serie.length - 1;
  while (i >= 0 && serie[i].t > t) i--;
  if (i < 0) return null;
  return { actual: serie[i], previo: i > 0 ? serie[i - 1] : null };
}

/** Primer punto publicado después de desde y no más tarde de hasta. */
export function primeroTras(serie: Punto[], desde: number, hasta: number): Punto | null {
  return serie.find((p) => p.t > desde && p.t <= hasta) ?? null;
}

/**
 * Primer punto de la serie en (desde, hasta] cuyo precio (multiplicado por el factor de bid/ask) cruza el nivel.
 * Con datos discretos no se sabe qué pasó entre dos puntos, así que se ejecuta al precio del punto observado,
 * igual que un hueco de apertura en un mercado real.
 */
export function cruceEnSerie(serie: Punto[], desde: number, hasta: number, nivel: number, dir: 'arriba' | 'abajo', factor: number, decimales: number): { t: number; precio: number } | null {
  for (const p of serie) {
    if (p.t <= desde || p.t > hasta) continue;
    const v = p.precio * factor;
    if (dir === 'arriba' ? v >= nivel : v <= nivel) return { t: p.t, precio: Math.round(v * 10 ** decimales) / 10 ** decimales };
  }
  return null;
}

/** Agrupa una serie en velas del intervalo del rango. Cada vela abre en el cierre de la anterior. */
export function velasDeSerie(serie: Punto[], rango: IdRango, ahora: number, decimales: number): Vela[] {
  const R = RANGOS.find((r) => r.id === rango) ?? RANGOS[3];
  const desde = ahora - R.dur;
  const r = (x: number) => Math.round(x * 10 ** decimales) / 10 ** decimales;
  const semanal = R.int > 86400e3;
  const clave = (t: number) => {
    if (!semanal) return Math.floor(t / R.int) * R.int;
    const d = Math.floor(t / 86400e3) * 86400e3;
    return d - ((new Date(d).getUTCDay() + 6) % 7) * 86400e3;
  };
  const previo = [...serie].reverse().find((p) => p.t < desde);
  let ultimo = previo?.precio ?? null;
  const mapa = new Map<number, Vela>();
  for (const p of serie) {
    if (p.t < desde || p.t > ahora) continue;
    const k = clave(p.t);
    const v = mapa.get(k);
    if (!v) {
      const o = ultimo ?? p.precio;
      mapa.set(k, { time: Math.floor(k / 1000), open: r(o), high: r(Math.max(o, p.precio)), low: r(Math.min(o, p.precio)), close: r(p.precio), volume: 0 });
    } else {
      v.high = r(Math.max(v.high, p.precio)); v.low = r(Math.min(v.low, p.precio)); v.close = r(p.precio);
    }
    ultimo = p.precio;
  }
  return [...mapa.values()].sort((a, b) => a.time - b.time);
}
