import { describe, it, expect } from 'vitest';
import { interesCompuesto, dividendos } from '../src/lib/calculadoras';

describe('interés compuesto', () => {
  it('sin aportaciones equivale a capitalizar el tipo anual', () => {
    const r = interesCompuesto({ inicial: 1000, mensual: 0, rendimiento: 10, anios: 2, banco: 0 });
    expect(r.total).toBeCloseTo(1210, 6);
    expect(r.aportado).toBe(1000);
    expect(r.intereses).toBeCloseTo(210, 6);
    expect(r.banco).toBeCloseTo(1000, 6);
    expect(r.anios).toHaveLength(3);
  });
  it('con rendimiento 0 el total es lo aportado', () => {
    const r = interesCompuesto({ inicial: 500, mensual: 100, rendimiento: 0, anios: 3, banco: 0 });
    expect(r.total).toBeCloseTo(500 + 3600, 6);
    expect(r.intereses).toBeCloseTo(0, 6);
  });
  it('limita entradas no válidas', () => {
    const r = interesCompuesto({ inicial: NaN, mensual: -5, rendimiento: 5, anios: 999, banco: 1 });
    expect(r.aportado).toBe(0);
    expect(r.anios).toHaveLength(61);
  });
});

describe('dividendos', () => {
  it('pago por periodo y anual', () => {
    const r = dividendos({ inversion: 10000, rendimiento: 4, frecuencia: 'trimestral', mensual: 0, anios: 1, reinvertir: false });
    expect(r.alAnio).toBeCloseTo(400, 6);
    expect(r.porPago).toBeCloseTo(100, 6);
    expect(r.ultimoAnio).toBeCloseTo(400, 6);
    expect(r.valorFinal).toBeCloseTo(10000, 6);
  });
  it('reinvertir hace crecer el siguiente pago', () => {
    const sin = dividendos({ inversion: 10000, rendimiento: 4, frecuencia: 'anual', mensual: 0, anios: 2, reinvertir: false });
    const con = dividendos({ inversion: 10000, rendimiento: 4, frecuencia: 'anual', mensual: 0, anios: 2, reinvertir: true });
    expect(sin.acumulado).toBeCloseTo(800, 6);
    expect(con.acumulado).toBeCloseTo(400 + 416, 6);
    expect(con.valorFinal).toBeCloseTo(10816, 6);
  });
  it('las aportaciones mensuales cuentan', () => {
    const r = dividendos({ inversion: 0, rendimiento: 12, frecuencia: 'mensual', mensual: 100, anios: 1, reinvertir: false });
    expect(r.aportado).toBe(1200);
    // mes m cobra 1% de 100·m → 1% de 100·(1+…+12) = 78
    expect(r.ultimoAnio).toBeCloseTo(78, 6);
  });
});
