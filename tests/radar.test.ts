// Pruebas del Radar con textos de EJEMPLO (no son noticias reales): imitan el formato de cada fuente.
import { describe, expect, test } from 'vitest';
import { leerFeed, leerFeedConFechas, textoPlano } from '@/lib/radar/xml';
import { clasificar } from '@/lib/radar/clasificar';
import { guiaPara } from '@/lib/radar/guia';
import { aUTC, leerCalendarioBCE, leerCalendarioBEA, leerCalendarioFOMC, leerICS } from '@/lib/radar/calendario';

describe('lector RSS/Atom', () => {
  test('RSS con CDATA y etiquetas en mayúscula (formato CNMV)', () => {
    const xml = `<rss><Channel><item>
      <Title>EMPRESA EJEMPLO SA</Title>
      <link><![CDATA[https://ejemplo.org/a?x=1&amp;y=2]]></link>
      <pubDate>Mon, 07 Dec 2026 13:31:50 GMT</pubDate>
      <description><![CDATA[<p><b>14:31</b> Otra información relevante<BR/>Resultados del tercer trimestre</p>]]></description>
    </item></Channel></rss>`;
    const [e] = leerFeed(xml);
    expect(e.titulo).toBe('EMPRESA EJEMPLO SA');
    expect(e.enlace).toBe('https://ejemplo.org/a?x=1&y=2');
    expect(e.descripcion).toBe('14:31 Otra información relevante Resultados del tercer trimestre');
    expect(new Date(e.fecha).toISOString()).toBe('2026-12-07T13:31:50.000Z');
  });
  test('fecha dentro del HTML escapado (formato ESMA)', () => {
    const xml = `<rss><channel><item><title>Ejemplo</title><link>https://ejemplo.org/b</link>
      <description>&lt;time datetime="2026-12-01T09:37:45+01:00"&gt;01 Dec&lt;/time&gt;</description></item></channel></rss>`;
    expect(leerFeedConFechas(xml)[0].fecha).toBe('2026-12-01T09:37:45+01:00');
  });
  test('Atom', () => {
    const xml = `<feed><entry><title>Hola &amp; adiós</title><link href="https://ejemplo.org/c"/><updated>2026-12-02T10:00:00Z</updated><summary>Texto</summary></entry></feed>`;
    expect(leerFeed(xml)[0]).toMatchObject({ titulo: 'Hola & adiós', enlace: 'https://ejemplo.org/c', fecha: '2026-12-02T10:00:00Z' });
  });
  test('formatos de fecha de las fuentes reales se pueden leer', () => {
    for (const f of ['Mon, 07 Dec 2026 08:30:00 Z', 'Wed, 02 Dec 2026 08:30:00 EST', 'Fri, 4 Dec 2026 21:30:00 GMT', 'Fri, 04 Dec 2026 14:00:00 +0100']) expect(Number.isFinite(Date.parse(f))).toBe(true);
  });
  test('texto plano quita scripts y entidades', () => expect(textoPlano('<script>x()</script>A&nbsp;&#233;')).toBe('A é'));
});

describe('clasificación', () => {
  const bc = { id: 'bce', tipo: 'banco_central' as const, region: 'ue' as const };
  test('decisión de tipos = impacto alto', () => {
    const c = clasificar('Monetary policy decisions', 'The Governing Council today decided to keep the three key ECB interest rates unchanged.', bc);
    expect(c.categorias).toEqual(expect.arrayContaining(['tipos', 'bancos_centrales']));
    expect(c.importancia).toBe('alta');
    expect(c.mercados).toEqual(expect.arrayContaining(['forex', 'indices']));
    expect(c.activos).toContain('EUR/USD');
  });
  test('nombramiento = impacto bajo', () => {
    const c = clasificar('El banco nombra a un nuevo secretario general', '', { id: 'bde', tipo: 'banco_central', region: 'es' });
    expect(c.importancia).toBe('baja');
    expect(c.inesperado).toBe(false);
  });
  test('acontecimiento no programado', () => {
    const c = clasificar('Federal Reserve announces emergency lending facility', '', { id: 'fed', tipo: 'banco_central', region: 'us' });
    expect(c.inesperado).toBe(true);
    expect(c.importancia).toBe('alta');
  });
  test('dato de inflación de una oficina estadística', () => {
    const c = clasificar('Personal Income and Outlays, October 2026', 'PCE price index increased 0.2 percent', { id: 'bea', tipo: 'estadistica', region: 'us' });
    expect(c.categorias).toEqual(expect.arrayContaining(['inflacion', 'macro']));
    expect(c.importancia).toBe('alta');
  });
  test('emisor con resultados = acciones', () => {
    const c = clasificar('EMPRESA EJEMPLO SA', 'Información sobre resultados del tercer trimestre', { id: 'cnmv_oir', tipo: 'emisores', region: 'es' });
    expect(c.categorias).toContain('resultados');
    expect(c.mercados).toContain('acciones');
    expect(c.activos[0]).toBe('Acciones de EMPRESA EJEMPLO SA');
  });
  test('regulación cripto', () => {
    const c = clasificar('ESMA publishes guidelines under MiCA for crypto-asset service providers', '', { id: 'esma', tipo: 'regulador', region: 'ue' });
    expect(c.categorias).toContain('regulacion');
    expect(c.mercados).toContain('cripto');
  });
  test('nota del BCE que NO es la decisión de tipos', () => {
    const c = clasificar('Decisions taken by the Governing Council of the ECB (in addition to decisions setting interest rates)', '', bc);
    expect(c.categorias).not.toContain('tipos');
    expect(c.importancia).not.toBe('alta');
  });
  test('dato regional de la BEA no es impacto alto', () => {
    const c = clasificar('GDP by County and Personal Income by County, 2025', '', { id: 'bea', tipo: 'estadistica', region: 'us' });
    expect(c.categorias).toContain('pib');
    expect(c.importancia).toBe('media');
  });
  test('la guía elige la categoría prioritaria', () => expect(guiaPara(['bancos_centrales', 'tipos']).categoria).toBe('tipos'));
});

describe('calendarios', () => {
  test('hora local a UTC con horario de verano', () => {
    expect(aUTC(2026, 12, 23, 8, 30, 'America/New_York')).toBe('2026-12-23T13:30:00.000Z');
    expect(aUTC(2026, 7, 1, 8, 30, 'America/New_York')).toBe('2026-07-01T12:30:00.000Z');
  });
  test('BCE: solo reuniones de política monetaria (día 2)', () => {
    const html = `<dl><dt> 16/12/2026 </dt><dd>Governing Council of the ECB: monetary policy meeting in Frankfurt (Day 1)<br></dd>
      <dt> 17/12/2026 </dt><dd>Governing Council of the ECB: monetary policy meeting in Frankfurt (Day 2), followed by press conference<br></dd>
      <dt> 18/12/2026 </dt><dd>General Council meeting<br></dd></dl>`;
    const ev = leerCalendarioBCE(html, 'u');
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ dia: '2026-12-17', hora: null, categoria: 'tipos' });
  });
  test('FOMC: año, mes doble y asterisco', () => {
    const html = `<h4><a id="1">2027 FOMC Meetings</a></h4>
      <div class="fomc-meeting__month col-xs-5"><strong>January</strong></div><div class="fomc-meeting__date col-xs-4">26-27</div>
      <div class="fomc-meeting__month col-xs-5"><strong>April/May</strong></div><div class="fomc-meeting__date col-xs-4">30-1*</div>`;
    const ev = leerCalendarioFOMC(html, 'u');
    expect(ev.map((e) => e.dia)).toEqual(['2027-01-27', '2027-05-01']);
    expect(ev[1].titulo).toContain('proyecciones');
  });
  test('BEA: deduce el año y pasa la hora del Este a UTC', () => {
    const fila = (m: string, t: string) => `<td class="scheduled-date"><div class="release-date">${m}</div>
      <small class="text-muted">8:30 AM</small></td><td class="x"></td><td class="release-title views-field">${t} </td>`;
    const html = fila('December 23', 'GDP (Third Estimate), 3rd Quarter 2026') + fila('January 29', 'Personal Income and Outlays, December 2026') + fila('December 18', 'Arts and Cultural Production');
    const ev = leerCalendarioBEA(html, 'u', new Date('2026-12-07T12:00:00Z'));
    expect(ev).toHaveLength(2);
    expect(ev[0]).toMatchObject({ dia: '2026-12-23', hora: '2026-12-23T13:30:00.000Z', categoria: 'pib' });
    expect(ev[1]).toMatchObject({ dia: '2027-01-29', categoria: 'inflacion' });
  });
  test('ICS: hora con zona y eventos sin interés descartados', () => {
    const ics = ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'DTSTART;TZID=Europe/Madrid:20261211T090000', 'SUMMARY:Índice de Precios de Consumo (IPC). Noviembre 2026', 'END:VEVENT',
      'BEGIN:VEVENT', 'DTSTART:20261212', 'SUMMARY:Estadística de bibliotecas', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const ev = leerICS(ics, { fuenteId: 'cal_ine', organismo: 'INE', pais: 'España', zona: 'Europe/Madrid', enlace: 'u', prefijo: 'España (INE)' });
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ categoria: 'inflacion', hora: '2026-12-11T08:00:00.000Z' });
  });
});
