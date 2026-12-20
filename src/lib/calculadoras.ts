// Cálculos de las calculadoras educativas (interés compuesto y dividendos).
// Son simulaciones con una rentabilidad constante supuesta: no predicen nada ni usan datos de mercado.

export type AnioInteres = { anio: number; aportado: number; bolsa: number; banco: number };
export type ResultadoInteres = { aportado: number; intereses: number; total: number; banco: number; anios: AnioInteres[] };

const num = (x: number, min = 0, max = Number.MAX_SAFE_INTEGER) => (Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : min);
/** Tipo mensual equivalente a un tipo anual efectivo (en %). */
const mensual = (pctAnual: number) => Math.pow(1 + pctAnual / 100, 1 / 12) - 1;

/**
 * Interés compuesto con aportaciones mensuales al final de cada mes y capitalización mensual
 * equivalente al rendimiento anual indicado. Compara el mismo dinero con el tipo del banco.
 */
export function interesCompuesto(p: { inicial: number; mensual: number; rendimiento: number; anios: number; banco: number }): ResultadoInteres {
  const inicial = num(p.inicial), aporte = num(p.mensual), anios = Math.round(num(p.anios, 0, 60));
  const rB = mensual(num(p.rendimiento, -99, 100)), rK = mensual(num(p.banco, -99, 100));
  let bolsa = inicial, banco = inicial, aportado = inicial;
  const filas: AnioInteres[] = [{ anio: 0, aportado, bolsa, banco }];
  for (let a = 1; a <= anios; a++) {
    for (let m = 0; m < 12; m++) { bolsa = bolsa * (1 + rB) + aporte; banco = banco * (1 + rK) + aporte; aportado += aporte; }
    filas.push({ anio: a, aportado, bolsa, banco });
  }
  return { aportado, intereses: bolsa - aportado, total: bolsa, banco, anios: filas };
}

export type Frecuencia = 'mensual' | 'trimestral' | 'anual';
export const PAGOS_ANIO: Record<Frecuencia, number> = { mensual: 12, trimestral: 4, anual: 1 };
export type AnioDividendos = { anio: number; dividendos: number; valor: number };
export type ResultadoDividendos = {
  porPago: number; alAnio: number;
  ultimoAnio: number; mensualMedio: number; acumulado: number; valorFinal: number; aportado: number;
  anios: AnioDividendos[];
};

/**
 * Dividendos con rentabilidad por dividendo constante y precio de la acción constante (supuesto simplificado).
 * Cada mes se suma la aportación; en los meses de pago se cobra valor × rentabilidad / pagos al año.
 * Si se reinvierte, el dividendo se suma a la inversión. Importes antes de impuestos y comisiones.
 */
export function dividendos(p: { inversion: number; rendimiento: number; frecuencia: Frecuencia; mensual: number; anios: number; reinvertir: boolean }): ResultadoDividendos {
  const inversion = num(p.inversion), r = num(p.rendimiento, 0, 100) / 100, aporte = num(p.mensual), anios = Math.round(num(p.anios, 0, 60));
  const pagos = PAGOS_ANIO[p.frecuencia] ?? 4, cada = 12 / pagos;
  let valor = inversion, acumulado = 0, aportado = inversion;
  const filas: AnioDividendos[] = [];
  for (let a = 1; a <= anios; a++) {
    let delAnio = 0;
    for (let m = 1; m <= 12; m++) {
      valor += aporte; aportado += aporte;
      if (m % cada === 0) { const d = valor * r / pagos; delAnio += d; if (p.reinvertir) valor += d; }
    }
    acumulado += delAnio;
    filas.push({ anio: a, dividendos: delAnio, valor });
  }
  const ultimo = filas.length ? filas[filas.length - 1].dividendos : 0;
  return {
    porPago: inversion * r / pagos, alAnio: inversion * r,
    ultimoAnio: ultimo, mensualMedio: ultimo / 12, acumulado, valorFinal: valor, aportado, anios: filas,
  };
}
