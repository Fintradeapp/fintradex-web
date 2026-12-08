import { describe, expect, it } from 'vitest';
import { cruceEnSerie, leerBCE, primeroTras, publicacionBCE, serieBCE, ultimoHasta, velasDeSerie } from '../src/lib/reales';
import { INSTRUMENTOS, MAPA } from '../src/lib/catalogo';
import { cotizacion, factorLado } from '../src/lib/mercado';

const XML = `<?xml version="1.0" encoding="UTF-8"?><gesmes:Envelope xmlns:gesmes="http://www.gesmes.org/xml/2002-08-01" xmlns="http://www.ecb.int/vocabulary/2002-08-01/eurofxref"><gesmes:subject>Reference rates</gesmes:subject><Cube>
<Cube time="2026-12-07"><Cube currency="USD" rate="1.0865"/><Cube currency="JPY" rate="174.31"/><Cube currency="GBP" rate="0.8367"/></Cube>
<Cube time="2026-12-04"><Cube currency="USD" rate="1.0800"/><Cube currency="JPY" rate="173.5"/><Cube currency="GBP" rate="0.8400"/></Cube>
<Cube time="2026-07-01"><Cube currency="USD" rate="1.1000"/></Cube>
</Cube></gesmes:Envelope>`;

describe('BCE', () => {
  const dias = leerBCE(XML);
  it('lee los días en orden cronológico con sus cambios', () => {
    expect(dias.map((d) => d.fecha)).toEqual(['2026-07-01', '2026-12-04', '2026-12-07']);
    expect(dias[2].tasas).toEqual({ USD: 1.0865, JPY: 174.31, GBP: 0.8367 });
  });
  it('publica a las 16:00 de Fráncfort (CET en invierno, CEST en verano)', () => {
    expect(new Date(publicacionBCE('2026-12-07')).toISOString()).toBe('2026-12-07T15:00:00.000Z');
    expect(new Date(publicacionBCE('2026-07-01')).toISOString()).toBe('2026-07-01T14:00:00.000Z');
  });
  it('usa el último cambio publicado, nunca uno futuro', () => {
    const s = serieBCE(dias, 'USD');
    expect(ultimoHasta(s, Date.parse('2026-12-07T14:59:00Z'))!.actual.precio).toBe(1.08);
    const u = ultimoHasta(s, Date.parse('2026-12-07T15:00:00Z'))!;
    expect(u.actual.precio).toBe(1.0865);
    expect(u.previo!.precio).toBe(1.08);
    expect(ultimoHasta(s, Date.parse('2026-01-01T00:00:00Z'))).toBeNull();
  });
  it('una orden en cola se ejecuta con el siguiente cambio publicado', () => {
    const s = serieBCE(dias, 'USD');
    const creada = Date.parse('2026-12-05T10:00:00Z');
    expect(primeroTras(s, creada, Date.parse('2026-12-07T14:00:00Z'))).toBeNull();
    expect(primeroTras(s, creada, Date.parse('2026-12-07T16:00:00Z'))!.precio).toBe(1.0865);
  });
});

describe('series reales', () => {
  const serie = [100, 102, 99, 105, 103].map((precio, i) => ({ t: Date.UTC(2026, 11, 7, 10, i * 5), precio }));
  it('detecta el cruce y ejecuta al precio observado (sin inventar precios intermedios)', () => {
    const r = cruceEnSerie(serie, serie[0].t, serie[4].t, 104, 'arriba', 1, 2)!;
    expect(r.t).toBe(serie[3].t);
    expect(r.precio).toBe(105);
    expect(cruceEnSerie(serie, serie[0].t, serie[4].t, 99.5, 'abajo', 1, 2)!.precio).toBe(99);
    expect(cruceEnSerie(serie, serie[0].t, serie[4].t, 110, 'arriba', 1, 2)).toBeNull();
    // solo cuenta lo publicado después de «desde»
    expect(cruceEnSerie(serie, serie[3].t, serie[4].t, 104, 'arriba', 1, 2)).toBeNull();
  });
  it('construye velas que abren en el cierre anterior', () => {
    const v = velasDeSerie(serie, '1D', Date.UTC(2026, 11, 7, 12), 2);
    expect(v.length).toBe(5);
    expect(v[1]).toMatchObject({ open: 100, close: 102, high: 102, low: 100 });
    const h = velasDeSerie(serie, '1M', Date.UTC(2026, 11, 7, 12), 2);
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ open: 100, high: 105, low: 99, close: 103 });
  });
});

describe('catálogo', () => {
  it('marca la fuente de cada instrumento y mantiene los simulados', () => {
    expect(INSTRUMENTOS.filter((i) => i.fuente === 'simulado')).toHaveLength(54);
    expect(INSTRUMENTOS.filter((i) => i.fuente === 'bce').every((i) => i.simbolo.endsWith('.BCE') && i.idFuente && !i.contado)).toBe(true);
    expect(INSTRUMENTOS.some((i) => i.simbolo.endsWith('.CG'))).toBe(false); // CoinGecko retirado (sin licencia comercial)
    expect(INSTRUMENTOS.every((i) => ['simulado', 'bce'].includes(i.fuente))).toBe(true);
    expect(new Set(INSTRUMENTOS.map((i) => i.simbolo)).size).toBe(INSTRUMENTOS.length);
  });
  it('el motor simulado no se usa nunca para un instrumento real', () => {
    expect(() => cotizacion('EURUSD.BCE')).toThrow(/precios reales/);
    const q = cotizacion('EURUSD');
    expect(q.origen).toBe('simulado');
    expect(q.cambioUSD).toBeCloseTo(1, 10); // EUR/USD cotiza en USD
  });
  it('el diferencial de compra y venta se aplica también a los reales', () => {
    expect(factorLado('EURUSD.BCE', 'ask')).toBeGreaterThan(1);
    expect(factorLado(MAPA['EURUSD.BCE'].simbolo, 'bid')).toBeLessThan(1);
  });
});
