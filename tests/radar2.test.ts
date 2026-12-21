// Pruebas del nuevo Radar con textos de EJEMPLO (no son noticias reales): imitan el formato de las fuentes.
import { describe, expect, test } from 'vitest';
import { imagenDe, leerFeed } from '@/lib/radar/xml';
import { agrupar, seccionDe } from '@/lib/radar/secciones';
import { FUENTES_NOTICIAS } from '@/lib/radar/fuentes';

const medio = { tipo: 'medio' as const, seccion: 'bolsa' as const };

describe('imágenes del canal', () => {
  test('media:content con medium=image', () => {
    expect(imagenDe('<item><media:content url="https://img.ejemplo.org/a.jpg" medium="image" width="800"/></item>')).toBe('https://img.ejemplo.org/a.jpg');
  });
  test('enclosure de imagen y <img> dentro de la descripción', () => {
    expect(imagenDe('<item><enclosure url="https://img.ejemplo.org/b.png" type="image/png"/></item>')).toBe('https://img.ejemplo.org/b.png');
    expect(imagenDe('<item><description>&lt;img src="https://img.ejemplo.org/c.jpg"&gt; Texto</description></item>')).toBe('https://img.ejemplo.org/c.jpg');
  });
  test('se descartan http, vídeos y píxeles de seguimiento', () => {
    expect(imagenDe('<item><media:content url="http://img.ejemplo.org/a.jpg" medium="image"/></item>')).toBe('');
    expect(imagenDe('<item><media:content url="https://v.ejemplo.org/a.mp4" medium="video"/></item>')).toBe('');
    expect(imagenDe('<item><img src="https://ejemplo.org/pixel.gif"/></item>')).toBe('');
  });
  test('leerFeed devuelve la imagen', () => {
    const [e] = leerFeed('<rss><channel><item><title>T</title><link>https://ejemplo.org/x</link><pubDate>Mon, 07 Dec 2026 10:00:00 GMT</pubDate><media:thumbnail url="https://img.ejemplo.org/t.jpg"/></item></channel></rss>');
    expect(e.imagen).toBe('https://img.ejemplo.org/t.jpg');
  });
});

describe('secciones', () => {
  test('palabras clave', () => {
    expect(seccionDe('Bitcoin climbs above key level', '', medio)).toBe('cripto');
    expect(seccionDe('Fed officials signal patience on rate cuts', '', medio)).toBe('bancos_centrales');
    expect(seccionDe('Oil prices fall as OPEC meets', '', medio)).toBe('materias_primas');
    expect(seccionDe('Dollar weakens against the yen', '', medio)).toBe('forex');
    expect(seccionDe('Euro Stoxx 50 closes higher', '', medio)).toBe('bolsa');
    expect(seccionDe('Empresa Ejemplo reports quarterly earnings', '', medio)).toBe('empresas');
    expect(seccionDe('Retail sales rise in November', '', medio)).toBe('economia');
    expect(seccionDe('Nvidia unveils new AI chip', '', medio)).toBe('tecnologia');
  });
  test('sin palabras clave: la sección de la fuente', () => expect(seccionDe('Ejemplo sin pistas', '', { tipo: 'medio', seccion: 'economia' })).toBe('economia'));
  test('las fuentes oficiales mandan', () => {
    expect(seccionDe('Euro exchange rates', '', { tipo: 'banco_central', seccion: 'bancos_centrales' })).toBe('bancos_centrales');
    expect(seccionDe('EMPRESA SA', '', { tipo: 'emisores', seccion: 'empresas' })).toBe('empresas');
  });
});

describe('mismo acontecimiento en varias fuentes', () => {
  const n = (id: string, fuente: string, titular: string, fecha: string): { id: string; titular: string; fecha: string; enlace: string; fuente: { nombre: string }; tambien?: { fuente: string; enlace: string; fecha: string }[] } => ({ id, titular, fecha, enlace: `https://${fuente}.ejemplo/${id}`, fuente: { nombre: fuente } });
  test('agrupa titulares casi iguales de fuentes distintas y conserva cada enlace', () => {
    const r = agrupar([
      n('1', 'A', 'Central bank raises interest rates by half a point to fight inflation', '2026-12-07T10:00:00Z'),
      n('2', 'B', 'Central bank raises interest rates by half point to fight inflation', '2026-12-07T10:05:00Z'),
      n('3', 'C', 'Tech shares slide after weak quarterly outlook', '2026-12-07T11:00:00Z'),
    ]);
    expect(r.map((x) => x.id)).toEqual(['3', '1']);
    expect(r[1].tambien).toEqual([{ fuente: 'B', enlace: 'https://B.ejemplo/2', fecha: '2026-12-07T10:05:00Z' }]);
  });
  test('no agrupa noticias de la misma fuente ni separadas más de 12 h', () => {
    const r = agrupar([
      n('1', 'A', 'Central bank raises interest rates by half a point', '2026-12-07T10:00:00Z'),
      n('2', 'A', 'Central bank raises interest rates by half a point', '2026-12-07T10:30:00Z'),
      n('3', 'B', 'Central bank raises interest rates by half a point', '2026-12-08T10:30:00Z'),
    ]);
    expect(r).toHaveLength(3);
  });
});

describe('catálogo de fuentes', () => {
  test('ids únicos, https, dominios e intervalos', () => {
    const ids = FUENTES_NOTICIAS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of FUENTES_NOTICIAS) {
      expect(f.url.startsWith('https://')).toBe(true);
      expect(f.dominios.length).toBeGreaterThan(0);
      expect(f.cadaMinutos).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('medios desactivados', () => {
  test('ningún medio de comunicación está entre las fuentes que se consultan', async () => {
    const { MEDIOS_SIN_LICENCIA } = await import('@/lib/radar/fuentes');
    expect(FUENTES_NOTICIAS.some((f) => f.tipo === 'medio')).toBe(false);
    expect(MEDIOS_SIN_LICENCIA.length).toBeGreaterThan(0);
  });
  test('prepararLista descarta noticias guardadas de fuentes desactivadas', async () => {
    const { prepararLista } = await import('@/lib/servidor/radar');
    const ahora = Date.parse('2026-12-07T12:00:00Z');
    const n = (id: string, oficial: boolean, enlace: string) => ({ id, titular: `Titular ${id}`, enlace, fecha: '2026-12-07T10:00:00Z', resumen: 'r', fuente: { id, nombre: id, oficial } });
    const r = prepararLista([n('cnbc_top', false, 'https://www.cnbc.com/a'), n('bce', true, 'https://www.ecb.europa.eu/a')] as never, ahora);
    expect(r.map((x) => x.fuente.id)).toEqual(['bce']);
  });
});

describe('medios: solo titular, fuente, hora y enlace', () => {
  test('soloLoPermitido quita extracto, imagen y traducción de los medios y conserva los de fuentes oficiales', async () => {
    const { soloLoPermitido } = await import('@/lib/servidor/radar');
    const base = { id: 'x', titular: 'T', enlace: 'https://www.cnbc.com/a', fecha: '2026-12-07T10:00:00Z', resumen: 'Extracto del medio', imagen: 'https://img/a.jpg', traduccion: { titular: 't', resumen: 'r' } };
    const medio = soloLoPermitido({ ...base, fuente: { id: 'cnbc_top', nombre: 'CNBC', oficial: false } } as never);
    expect(medio.resumen).toBe('');
    expect(medio.traduccion).toBeNull();
    expect('imagen' in medio).toBe(false);
    expect(medio.titular).toBe('T');
    const oficial = soloLoPermitido({ ...base, fuente: { id: 'fed', nombre: 'Fed', oficial: true } } as never);
    expect(oficial.resumen).toBe('Extracto del medio');
    expect(oficial.traduccion).toEqual({ titular: 't', resumen: 'r' });
    expect('imagen' in oficial).toBe(false);
  });
});

describe('traducción solo de fuentes oficiales', () => {
  test('conserva la traducción de las oficiales en inglés y la quita a los medios', async () => {
    const { soloLoPermitido } = await import('@/lib/servidor/radar');
    const base = { id: 'x', titular: 'T', enlace: 'https://x', fecha: '2026-12-07T10:00:00Z', resumen: 'r', traduccion: { titular: 't', resumen: 'r' } };
    expect(soloLoPermitido({ ...base, fuente: { id: 'bce', nombre: 'BCE', oficial: true } } as never).traduccion).toEqual({ titular: 't', resumen: 'r' });
    expect(soloLoPermitido({ ...base, fuente: { id: 'cnbc_top', nombre: 'CNBC', oficial: false } } as never).traduccion).toBeNull();
    expect(soloLoPermitido({ ...base, fuente: { id: 'fed', nombre: 'Fed', oficial: true } } as never).traduccion).toEqual({ titular: 't', resumen: 'r' });
  });
});
