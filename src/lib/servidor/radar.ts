import 'server-only';
// Radar de noticias: descarga las fuentes oficiales, las clasifica y guarda el resultado 10 minutos en memoria.
import { FUENTES_NOTICIAS, FUENTES_CALENDARIO } from '@/lib/radar/fuentes';
import { leerFeedConFechas } from '@/lib/radar/xml';
import { clasificar } from '@/lib/radar/clasificar';
import { leerCalendarioBCE, leerCalendarioFOMC, leerCalendarioBEA, leerICS } from '@/lib/radar/calendario';
import type { EstadoFuente, Evento, Noticia, RespuestaCalendario, RespuestaNoticias } from '@/lib/radar/tipos';

export const CADA_MINUTOS = 10;
const TTL = CADA_MINUTOS * 60_000;
const HORAS_RECIENTE = 48;
const DIAS_MAX = 30;
const AGENTE = 'Mozilla/5.0 (compatible; FintradeX-Radar/1.0; lector RSS educativo)';

async function descargar(url: string): Promise<string> {
  const r = await fetch(url, { headers: { 'User-Agent': AGENTE, Accept: 'application/rss+xml, application/xml, text/xml, text/calendar, text/html;q=0.8' }, signal: AbortSignal.timeout(9000), cache: 'no-store' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

function hash(s: string): string {
  let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

const motivoError = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e);
  if (/timeout|aborted/i.test(m)) return 'La fuente no respondió a tiempo.';
  if (/certificate|ssl|tls/i.test(m)) return 'Error de certificado de seguridad de la fuente.';
  return m.startsWith('HTTP') ? `La fuente respondió con ${m}.` : 'No se pudo conectar con la fuente.';
};

export async function construirNoticias(ahora = Date.now()): Promise<RespuestaNoticias> {
  const resultados = await Promise.allSettled(FUENTES_NOTICIAS.map(async (f) => {
    const xml = await descargar(f.url);
    const lista: Noticia[] = [];
    for (const e of leerFeedConFechas(xml)) {
      const t = Date.parse(e.fecha);
      if (!e.titulo || !e.enlace || !Number.isFinite(t)) continue; // sin fecha fiable no se muestra
      if (t > ahora + 5 * 60_000) continue; // fechas futuras: no son noticias publicadas
      if (ahora - t > DIAS_MAX * 86_400_000) continue;
      if (f.descartar?.test(`${e.titulo} ${e.descripcion}`)) continue;
      let resumen = e.descripcion && e.descripcion.toLowerCase() !== e.titulo.toLowerCase() ? e.descripcion.slice(0, 600) : '';
      let titular = e.titulo;
      if (f.tipo === 'emisores') {
        // CNMV: el título es solo la empresa; el tipo de comunicación va en la descripción («14:31 07/12/2026 Otra información relevante …»).
        resumen = resumen.replace(/^\d{1,2}:\d{2}\s+\d{2}\/\d{2}\/\d{4}\s*/, '').replace(/^(otra informaci[oó]n relevante|informaci[oó]n privilegiada)\s*/i, '').trim();
        if (resumen) titular = `${e.titulo}: ${resumen.length > 140 ? `${resumen.slice(0, 137)}…` : resumen}`;
      }
      lista.push({
        id: hash(`${f.id}|${e.enlace}|${e.titulo}|${e.fecha}`),
        titular, fuente: { id: f.id, nombre: f.organismo, oficial: true }, enlace: e.enlace,
        fecha: new Date(t).toISOString(), fechaOriginal: e.fecha,
        estado: ahora - t <= HORAS_RECIENTE * 3_600_000 ? 'retrasada' : 'historica',
        resumen, ...clasificar(f.tipo === 'emisores' ? e.titulo : titular, resumen, f),
      });
    }
    return lista;
  }));
  const fuentes: EstadoFuente[] = [];
  const noticias: Noticia[] = [];
  const consultada = new Date(ahora).toISOString();
  resultados.forEach((r, i) => {
    const f = FUENTES_NOTICIAS[i];
    if (r.status === 'fulfilled') { noticias.push(...r.value); fuentes.push({ id: f.id, nombre: f.nombre, ok: true, elementos: r.value.length, consultada }); }
    else fuentes.push({ id: f.id, nombre: f.nombre, ok: false, elementos: 0, error: motivoError(r.reason), consultada });
  });
  const vistos = new Set<string>();
  const unicas = noticias.filter((n) => (vistos.has(n.id) ? false : (vistos.add(n.id), true)));
  unicas.sort((a, b) => b.fecha.localeCompare(a.fecha));
  return { generado: consultada, cadaMinutos: CADA_MINUTOS, noticias: unicas, fuentes };
}

export async function construirCalendario(ahora = Date.now()): Promise<RespuestaCalendario> {
  const hoy = new Date(ahora);
  const resultados = await Promise.allSettled(FUENTES_CALENDARIO.map(async (f): Promise<Evento[]> => {
    const txt = await descargar(f.url);
    switch (f.id) {
      case 'cal_bce': return leerCalendarioBCE(txt, f.url);
      case 'cal_fomc': return leerCalendarioFOMC(txt, f.url);
      case 'cal_bea': return leerCalendarioBEA(txt, f.url, hoy);
      case 'cal_ine': return leerICS(txt, { fuenteId: f.id, organismo: f.organismo, pais: 'España', zona: 'Europe/Madrid', enlace: 'https://www.ine.es/calendario', prefijo: 'España (INE)' });
      default: return [];
    }
  }));
  const desde = new Date(ahora - 7 * 86_400_000).toISOString().slice(0, 10);
  const hasta = new Date(ahora + 120 * 86_400_000).toISOString().slice(0, 10);
  const fuentes: EstadoFuente[] = [];
  const eventos: Evento[] = [];
  const consultada = hoy.toISOString();
  resultados.forEach((r, i) => {
    const f = FUENTES_CALENDARIO[i];
    if (r.status === 'fulfilled') {
      const dentro = r.value.filter((e) => e.dia >= desde && e.dia <= hasta);
      eventos.push(...dentro);
      fuentes.push({ id: f.id, nombre: f.nombre, ok: r.value.length > 0, elementos: dentro.length, consultada, ...(r.value.length ? {} : { error: 'La página respondió, pero no se reconocieron eventos (puede haber cambiado su formato).' }) });
    } else fuentes.push({ id: f.id, nombre: f.nombre, ok: false, elementos: 0, error: motivoError(r.reason), consultada });
  });
  const vistos = new Set<string>();
  const unicos = eventos.filter((e) => (vistos.has(e.id) ? false : (vistos.add(e.id), true)));
  unicos.sort((a, b) => (a.dia + (a.hora ?? '')).localeCompare(b.dia + (b.hora ?? '')));
  return { generado: consultada, eventos: unicos, fuentes };
}

// Caché en memoria por instancia; además la API pide a la CDN de Vercel que guarde la respuesta 10 minutos.
const cache = new Map<string, { hasta: number; promesa: Promise<unknown> }>();
function enCache<T>(clave: string, f: () => Promise<T>): Promise<T> {
  const c = cache.get(clave);
  if (c && c.hasta > Date.now()) return c.promesa as Promise<T>;
  const promesa = f().catch((e) => { cache.delete(clave); throw e; });
  cache.set(clave, { hasta: Date.now() + TTL, promesa });
  return promesa;
}
export const noticiasRadar = () => enCache('noticias', () => construirNoticias());
export const calendarioRadar = () => enCache('calendario', () => construirCalendario());
