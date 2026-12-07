// Lectores de los calendarios oficiales. Solo se muestra la hora si la fuente la publica.
import type { CategoriaEvento, Evento, Importancia } from './tipos';
import { textoPlano } from './xml';

const MESES_EN = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const dos = (n: number) => String(n).padStart(2, '0');
const dia = (y: number, m: number, d: number) => `${y}-${dos(m)}-${dos(d)}`;

/** Convierte una hora local de una zona IANA a ISO UTC. */
export function aUTC(y: number, m: number, d: number, h: number, min: number, zona: string): string {
  const supuesto = Date.UTC(y, m - 1, d, h, min);
  const partes = new Intl.DateTimeFormat('en-US', { timeZone: zona, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(supuesto));
  const v = (t: string) => Number(partes.find((p) => p.type === t)?.value);
  const comoLocal = Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'));
  return new Date(supuesto - (comoLocal - supuesto)).toISOString();
}

const id = (...p: string[]) => p.join('|').toLowerCase().replace(/[^a-z0-9|-]+/g, '-').slice(0, 120);

/** BCE: lista <dt>DD/MM/AAAA</dt><dd>texto</dd>. Solo las reuniones de política monetaria (día 2, con decisión y rueda de prensa). */
export function leerCalendarioBCE(html: string, url: string): Evento[] {
  const out: Evento[] = [];
  const re = /<dt[^>]*>\s*(\d{2})\/(\d{2})\/(\d{4})\s*<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi;
  for (const m of html.matchAll(re)) {
    const texto = textoPlano(m[4]);
    if (!/monetary policy meeting/i.test(texto) || !/day 2|press conference/i.test(texto)) continue;
    const d = dia(Number(m[3]), Number(m[2]), Number(m[1]));
    out.push({ id: id('bce', d), titulo: 'BCE: decisión de política monetaria y rueda de prensa', organismo: 'Banco Central Europeo', fuenteId: 'cal_bce', enlace: url, dia: d, hora: null, zona: 'Europe/Berlin', pais: 'Zona euro', categoria: 'tipos', importancia: 'alta' });
  }
  return out;
}

/** Fed: bloques por año («2027 FOMC Meetings») con mes («January», «April/May») y días («27-28», «30-1»). La decisión es el último día. */
export function leerCalendarioFOMC(html: string, url: string): Evento[] {
  const out: Evento[] = [];
  const bloques = html.split(/<h4><a id="\d+">/i).slice(1);
  for (const b of bloques) {
    const y = Number(b.match(/^(\d{4}) FOMC Meetings/i)?.[1]);
    if (!y) continue;
    const re = /fomc-meeting__month[^>]*>(?:<strong>)?([A-Za-z/]+)[\s\S]*?fomc-meeting__date[^>]*>([^<]+)</g;
    for (const m of b.matchAll(re)) {
      const meses = m[1].toLowerCase().split('/');
      const dias = m[2].replace(/[^0-9-]/g, '').split('-').filter(Boolean).map(Number);
      if (!dias.length) continue;
      const mes = MESES_EN.indexOf(meses[meses.length - 1]) + 1;
      if (!mes) continue;
      const proyecciones = m[2].includes('*');
      const d = dia(y, mes, dias[dias.length - 1]);
      out.push({ id: id('fomc', d), titulo: `Fed (FOMC): decisión de tipos de interés${proyecciones ? ' y proyecciones económicas' : ''}`, organismo: 'Reserva Federal (EE. UU.)', fuenteId: 'cal_fomc', enlace: url, dia: d, hora: null, zona: 'America/New_York', pais: 'EE. UU.', categoria: 'tipos', importancia: 'alta' });
    }
  }
  return out;
}

function categoriaDeTitulo(t: string): { categoria: CategoriaEvento; importancia: Importancia } | null {
  const s = t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (/\bgdp\b|\bpib\b|producto interior bruto|contabilidad nacional trimestral/.test(s)) return { categoria: 'pib', importancia: 'alta' };
  if (/personal income and outlays|\bpce\b|indice de precios de consumo|\bipc\b|ipca|inflacion/.test(s)) return { categoria: 'inflacion', importancia: 'alta' };
  if (/encuesta de poblacion activa|\bepa\b|paro registrado|employment|unemployment/.test(s)) return { categoria: 'empleo', importancia: 'alta' };
  if (/trade|comercio|international transactions|industrial|industria|ventas|retail|confianza|vivienda|housing/.test(s)) return { categoria: 'macro', importancia: 'media' };
  return null;
}

/** BEA: tabla con «December 23» y «8:30 AM» (hora del Este de EE. UU.). El año no aparece: se deduce a partir de hoy. */
export function leerCalendarioBEA(html: string, url: string, hoy = new Date()): Evento[] {
  const out: Evento[] = [];
  const re = /release-date">\s*([A-Za-z]+)\s+(\d{1,2})\s*<\/div>\s*<small[^>]*>\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*<\/small>[\s\S]*?release-title[^>]*>([\s\S]*?)<\/td>/gi;
  for (const m of html.matchAll(re)) {
    const mes = MESES_EN.indexOf(m[1].toLowerCase()) + 1;
    if (!mes) continue;
    const titulo = textoPlano(m[6]);
    const cat = categoriaDeTitulo(titulo);
    if (!cat) continue;
    let y = hoy.getUTCFullYear();
    if (mes < hoy.getUTCMonth() + 1 - 2) y += 1; // p. ej. en diciembre, «January» es del año siguiente
    let h = Number(m[3]) % 12; if (m[5].toUpperCase() === 'PM') h += 12;
    const d = dia(y, mes, Number(m[2]));
    out.push({ id: id('bea', d, titulo), titulo: `EE. UU. (BEA): ${titulo}`, organismo: 'Oficina de Análisis Económico (EE. UU.)', fuenteId: 'cal_bea', enlace: url, dia: d, hora: aUTC(y, mes, Number(m[2]), h, Number(m[4]), 'America/New_York'), zona: 'America/New_York', pais: 'EE. UU.', ...cat });
  }
  return out;
}

/** ICS (RFC 5545) del INE: DTSTART con o sin zona; SUMMARY y DESCRIPTION. */
export function leerICS(ics: string, base: { fuenteId: string; organismo: string; pais: string; zona: string; enlace: string; prefijo: string }): Evento[] {
  const texto = ics.replace(/\r\n[ \t]/g, '').replace(/\r/g, '');
  const out: Evento[] = [];
  for (const b of texto.split('BEGIN:VEVENT').slice(1)) {
    const campo = (n: string) => b.match(new RegExp(`^${n}(;[^:\\n]*)?:(.*)$`, 'm'));
    const dt = campo('DTSTART');
    const resumen = (campo('SUMMARY')?.[2] ?? '').replace(/\\([,;n])/g, (_, c) => (c === 'n' ? ' ' : c)).trim();
    if (!dt || !resumen) continue;
    const cat = categoriaDeTitulo(resumen);
    if (!cat) continue;
    const v = dt[2].trim();
    const f = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
    if (!f) continue;
    const [y, mo, d] = [Number(f[1]), Number(f[2]), Number(f[3])];
    const tzid = dt[1]?.match(/TZID=([^;:]+)/)?.[1] ?? base.zona;
    const hora = f[4] ? (f[7] ? new Date(Date.UTC(y, mo - 1, d, Number(f[4]), Number(f[5]))).toISOString() : aUTC(y, mo, d, Number(f[4]), Number(f[5]), tzid)) : null;
    const url = (campo('URL')?.[2] ?? '').trim();
    out.push({ id: id(base.prefijo, dia(y, mo, d), resumen), titulo: `${base.prefijo}: ${resumen}`, organismo: base.organismo, fuenteId: base.fuenteId, enlace: url || base.enlace, dia: dia(y, mo, d), hora, zona: tzid, pais: base.pais, ...cat });
  }
  return out;
}
