import { describe, expect, it } from 'vitest';
import { INSTRUMENTOS as TODOS, MAPA } from '@/lib/catalogo';
const INSTRUMENTOS = TODOS.filter((i) => i.fuente === 'simulado');
import { cotizacion, mercadoAbierto, precioMedio, primerCruce, velas, proximaApertura } from '@/lib/mercado';

const T = Date.UTC(2026, 11, 2, 12, 0); // miércoles 2/12/2026 12:00 UTC
describe('precios simulados', () => {
  it('son deterministas, positivos y marcados como simulados', () => {
    for (const i of INSTRUMENTOS) {
      const a = cotizacion(i.simbolo, T), b = cotizacion(i.simbolo, T);
      expect(a).toEqual(b);
      expect(a.bid).toBeGreaterThan(0);
      expect(a.ask).toBeGreaterThanOrEqual(a.bid);
      expect(a.origen).toBe('simulado');
    }
  });
  it('el diferencial es pequeño (< 0,5 %)', () => {
    for (const i of INSTRUMENTOS) { const q = cotizacion(i.simbolo, T); expect((q.ask - q.bid) / q.medio).toBeLessThan(0.005); }
  });
  it('la variación diaria típica es razonable (< 15 % en acciones)', () => {
    const v = INSTRUMENTOS.filter((i) => i.clase === 'accion').map((i) => Math.abs(precioMedio(i.simbolo, T) / precioMedio(i.simbolo, T - 86400e3) - 1));
    expect(Math.max(...v)).toBeLessThan(0.15);
  });
});
describe('horarios', () => {
  it('la bolsa española abre entre semana y cierra en fin de semana; cripto siempre', () => {
    expect(mercadoAbierto(MAPA.IBX, T)).toBe(true);
    const domingo = Date.UTC(2026, 11, 6, 12, 0);
    expect(mercadoAbierto(MAPA.IBX, domingo)).toBe(false);
    expect(mercadoAbierto(MAPA.BTCUSD, domingo)).toBe(true);
    const ap = proximaApertura(MAPA.IBX, domingo)!;
    expect(new Date(ap).getUTCDay()).toBe(1);
  });
});
describe('velas y cruces', () => {
  it('las velas son coherentes (low <= open,close <= high) y ordenadas', () => {
    const v = velas('IBX', '1M', T);
    expect(v.length).toBeGreaterThan(50);
    for (let k = 0; k < v.length; k++) {
      expect(v[k].low).toBeLessThanOrEqual(Math.min(v[k].open, v[k].close) + 1e-9);
      expect(v[k].high).toBeGreaterThanOrEqual(Math.max(v[k].open, v[k].close) - 1e-9);
      if (k) expect(v[k].time).toBeGreaterThan(v[k - 1].time);
    }
  });
  it('primerCruce encuentra el momento en que el precio supera un nivel', () => {
    const desde = T - 7 * 86400e3; const max = Math.max(...velas('BTCUSD', '1S', T).map((x) => x.high));
    const nivel = (cotizacion('BTCUSD', desde).bid + max) / 2;
    const c = primerCruce('BTCUSD', desde, T, nivel, 'arriba', 'bid');
    if (c) { expect(c.precio).toBeGreaterThanOrEqual(nivel); expect(c.t).toBeGreaterThan(desde); expect(c.t).toBeLessThanOrEqual(T); }
    expect(primerCruce('BTCUSD', desde, T, 1e12, 'arriba', 'bid')).toBeNull();
  });
});
