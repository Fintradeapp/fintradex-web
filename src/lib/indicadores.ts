// Indicadores técnicos (funciones puras).
export interface V { time: number; open: number; high: number; low: number; close: number; volume?: number }

export function ema(valores: number[], n: number) {
  const k = 2 / (n + 1); const out: number[] = []; let e = 0;
  valores.forEach((v, i) => { e = i === 0 ? v : v * k + e * (1 - k); out.push(e); });
  return out;
}
export function wma(valores: number[], n: number) {
  const d = (n * (n + 1)) / 2;
  return valores.map((_, i) => (i < n - 1 ? null : valores.slice(i - n + 1, i + 1).reduce((s, x, j) => s + x * (j + 1), 0) / d));
}
export function sma(valores: number[], n: number) {
  const out: (number | null)[] = []; let suma = 0;
  valores.forEach((v, i) => { suma += v; if (i >= n) suma -= valores[i - n]; out.push(i >= n - 1 ? suma / n : null); });
  return out;
}
export function bollinger(valores: number[], n = 20, k = 2) {
  const media = sma(valores, n);
  return valores.map((_, i) => {
    const m = media[i]; if (m == null) return null;
    const tramo = valores.slice(i - n + 1, i + 1);
    const desv = Math.sqrt(tramo.reduce((s, x) => s + (x - m) ** 2, 0) / n);
    return { media: m, superior: m + k * desv, inferior: m - k * desv };
  });
}
export function rsi(valores: number[], n = 14) {
  const out: (number | null)[] = new Array(valores.length).fill(null); let sub = 0, baj = 0;
  for (let i = 1; i < valores.length; i++) {
    const d = valores[i] - valores[i - 1]; const s = Math.max(d, 0), b = Math.max(-d, 0);
    if (i <= n) { sub += s / n; baj += b / n; } else { sub = (sub * (n - 1) + s) / n; baj = (baj * (n - 1) + b) / n; }
    if (i >= n) out[i] = baj === 0 ? 100 : 100 - 100 / (1 + sub / baj);
  }
  return out;
}
export function macd(valores: number[], r = 12, l = 26, s = 9) {
  const er = ema(valores, r), el = ema(valores, l);
  const linea = valores.map((_, i) => er[i] - el[i]); const sen = ema(linea, s);
  return linea.map((m, i) => ({ macd: m, senal: sen[i], histograma: m - sen[i], valido: i >= l - 1 }));
}
export function estocastico(velas: V[], n = 14, d = 3) {
  const k = velas.map((_, i) => {
    if (i < n - 1) return null;
    const t = velas.slice(i - n + 1, i + 1); const max = Math.max(...t.map((v) => v.high)), min = Math.min(...t.map((v) => v.low));
    return max === min ? 50 : ((velas[i].close - min) / (max - min)) * 100;
  });
  const dl = k.map((_, i) => (i < n + d - 2 ? null : (k.slice(i - d + 1, i + 1) as number[]).reduce((s, x) => s + x, 0) / d));
  return { k, d: dl };
}
export function atr(velas: V[], n = 14) {
  let a: number | null = null; const out: number[] = [];
  velas.forEach((v, i) => {
    const tr = i === 0 ? v.high - v.low : Math.max(v.high - v.low, Math.abs(v.high - velas[i - 1].close), Math.abs(v.low - velas[i - 1].close));
    a = a === null ? tr : (a * (n - 1) + tr) / n; out.push(a);
  });
  return out;
}

export interface Param { k: string; nombre: string; def: number; min: number; max: number; paso?: number }
export interface DefIndicador { id: string; nombre: string; panel: boolean; multiple?: boolean; params: Param[] }
export const CATALOGO: DefIndicador[] = [
  { id: 'sma', nombre: 'Media móvil simple', panel: false, multiple: true, params: [{ k: 'n', nombre: 'Periodos', def: 50, min: 2, max: 400 }] },
  { id: 'ema', nombre: 'Media móvil exponencial', panel: false, multiple: true, params: [{ k: 'n', nombre: 'Periodos', def: 20, min: 2, max: 400 }] },
  { id: 'wma', nombre: 'Media móvil ponderada', panel: false, multiple: true, params: [{ k: 'n', nombre: 'Periodos', def: 20, min: 2, max: 400 }] },
  { id: 'boll', nombre: 'Bandas de Bollinger', panel: false, params: [{ k: 'n', nombre: 'Periodos', def: 20, min: 2, max: 200 }, { k: 'k', nombre: 'Múltiplo de desviación', def: 2, min: 0.5, max: 4, paso: 0.5 }] },
  { id: 'vol', nombre: 'Volumen', panel: false, params: [] },
  { id: 'rsi', nombre: 'RSI (fuerza relativa)', panel: true, params: [{ k: 'n', nombre: 'Periodos', def: 14, min: 2, max: 100 }] },
  { id: 'macd', nombre: 'MACD', panel: true, params: [{ k: 'r', nombre: 'Media rápida', def: 12, min: 2, max: 100 }, { k: 'l', nombre: 'Media lenta', def: 26, min: 3, max: 200 }, { k: 's', nombre: 'Señal', def: 9, min: 2, max: 50 }] },
  { id: 'esto', nombre: 'Estocástico', panel: true, params: [{ k: 'n', nombre: '%K', def: 14, min: 2, max: 100 }, { k: 'd', nombre: '%D', def: 3, min: 1, max: 20 }] },
  { id: 'atr', nombre: 'ATR (rango medio verdadero)', panel: true, params: [{ k: 'n', nombre: 'Periodos', def: 14, min: 2, max: 100 }] },
];
export type Ind = { id: string; color?: number } & Record<string, number | string | undefined>;
export const INDICADORES_INICIALES: Ind[] = [{ id: 'ema', n: 20, color: 0 }, { id: 'sma', n: 50, color: 1 }, { id: 'vol' }];
export const PALETA = ['#C9A227', '#0B1F3A', '#2E86C1', '#8E44AD', '#16A085', '#D35400'];
export const param = (x: Ind, k: string) => Number(x[k] ?? CATALOGO.find((c) => c.id === x.id)?.params.find((q) => q.k === k)?.def);
export function etiqueta(x: Ind) {
  const def = CATALOGO.find((c) => c.id === x.id)!;
  const p = def.params.map((q) => param(x, q.k));
  return ({ ema: `EMA ${p[0]}`, sma: `SMA ${p[0]}`, wma: `WMA ${p[0]}`, boll: `Bollinger ${p.join(', ')}`, vol: 'Volumen', rsi: `RSI ${p[0]}`, macd: `MACD ${p.join(', ')}`, esto: `Estocástico ${p.join(', ')}`, atr: `ATR ${p[0]}` } as Record<string, string>)[x.id];
}
