import { describe, expect, it } from 'vitest';
import { sma, ema, rsi, bollinger, macd } from '@/lib/indicadores';
import { estadisticas, drawdown, type Op } from '@/lib/estadisticas';
import { FUNCIONES, resumenIA } from '@/lib/findix';

describe('indicadores', () => {
  const x = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  it('SMA', () => { expect(sma(x, 3)[2]).toBe(2); expect(sma(x, 3)[9]).toBe(9); expect(sma(x, 3)[1]).toBeNull(); });
  it('EMA converge a una serie constante', () => { expect(ema(new Array(50).fill(7), 10).at(-1)).toBeCloseTo(7); });
  it('RSI = 100 si solo sube y entre 0 y 100 siempre', () => {
    expect(rsi(Array.from({ length: 30 }, (_, i) => i), 14).at(-1)).toBe(100);
    const z = Array.from({ length: 200 }, (_, i) => 100 + Math.sin(i / 3) * 5);
    for (const v of rsi(z)) if (v != null) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); }
  });
  it('Bollinger: la media queda entre bandas', () => { const b = bollinger(x.concat(x), 5)!.at(-1)!; expect(b.inferior).toBeLessThan(b.media); expect(b.superior).toBeGreaterThan(b.media); });
  it('MACD: histograma = macd - señal', () => { const m = macd(x.concat(x, x)).at(-1)!; expect(m.histograma).toBeCloseTo(m.macd - m.senal); });
});

const op = (id: number, r: number | null, motivo = 'manual', c = 1): Op => ({ id, simbolo: 'IBX', producto: 'contado', accion: r == null ? 'abrir' : 'cerrar', sentido: 'venta', cantidad: 1, precio: 10, importe_eur: 10, comision: c, resultado_eur: r, motivo, fecha: new Date(2026, 0, id).toISOString(), orden_id: null });
describe('estadísticas', () => {
  it('cuenta aciertos y resultado neto descontando comisiones', () => {
    const e = estadisticas([op(1, null), op(2, 50), op(3, -20, 'stop_loss'), op(4, 11)]);
    expect(e.n).toBe(3); expect(e.ganadoras).toBe(2); expect(e.perdedoras).toBe(1);
    expect(e.neto).toBeCloseTo(49 - 21 + 10); expect(e.stops).toBe(1); expect(e.comisiones).toBe(4);
  });
  it('drawdown máximo', () => { expect(drawdown([100, 120, 90, 130, 117])).toBeCloseTo(-0.25); });
});

describe('FindiX AI (local)', () => {
  const d = { estado: { valor: 6000, depositos: 6000, garantia: 0, disponible: 6000, efectivo: 6000, flotante: 0, rentabilidad: 0 } as any, posiciones: [], operaciones: [op(1, 10), op(2, -30, 'stop_loss')], ordenes: [], curva: [6000, 5990], diario: 0 };
  it('todas las funciones generan un informe sin recomendaciones de compra o venta', () => {
    for (const [, , f] of FUNCIONES) {
      const t = JSON.stringify(f(d)).toLowerCase();
      expect(t.length).toBeGreaterThan(50);
      expect(t).not.toMatch(/te recomiendo (comprar|vender)|deberías (comprar|vender)|va a subir|va a bajar/);
    }
  });
  it('el resumen para la IA no incluye email ni texto del diario', () => {
    const r = JSON.stringify(resumenIA(d)); expect(r).not.toMatch(/@|diario_texto/);
  });
});
