import 'server-only';
// Radar de noticias: consulta las fuentes (oficiales y medios), guarda cada noticia con su hora de recepción y las sirve de la más reciente a la más antigua.
import { createHash } from 'node:crypto';
import { after } from 'next/server';
import { FUENTES_NOTICIAS, FUENTES_CALENDARIO, TRADUCIBLES, type FuenteNoticias } from '@/lib/radar/fuentes';
import { seccionDe, agrupar } from '@/lib/radar/secciones';
import { rpc } from './db';
import { traduccionDisponible, traducirNoticias } from './ia';
import { leerFeedConFechas } from '@/lib/radar/xml';
import { clasificar } from '@/lib/radar/clasificar';
import { leerCalendarioBCE, leerCalendarioFOMC, leerCalendarioBEA, leerICS } from '@/lib/radar/calendario';
import type { EstadoFuente, Evento, Noticia, RespuestaCalendario, RespuestaNoticias } from '@/lib/radar/tipos';

export const CADA_MINUTOS = 10; // calendario
/** El navegador pregunta cada minuto; cada fuente se consulta según su propio intervalo (2 min medios, 10 min oficiales). */
export const CADA_SEGUNDOS = 60;
const TTL = CADA_MINUTOS * 60_000;
const HORAS_RECIENTE = 48;
const DIAS_OFICIALES = 30;
const DIAS_MEDIOS = 7;
const MAX_RESUMEN = 300;
const AGENTE = 'Mozilla/5.0 (compatible; FintradeX-Radar/2.0; lector RSS)';

async function descargar(url: string): Promise<string> {
  const r = await fetch(url, { headers: { 'User-Agent': AGENTE, Accept: 'application/rss+xml, application/xml, text/xml, text/calendar, text/html;q=0.8' }, signal: AbortSignal.timeout(9000), cache: 'no-store' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

const huella = (s: string) => createHash('sha1').update(s).digest('base64url').slice(0, 20);

const motivoError = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e);
  if (/timeout|aborted/i.test(m)) return 'La fuente no respondió a tiempo.';
  if (/certificate|ssl|tls/i.test(m)) return 'Error de certificado de seguridad de la fuente.';
  if (/formato/i.test(m)) return m;
  return m.startsWith('HTTP') ? `La fuente respondió con ${m}.` : 'No se pudo conectar con la fuente.';
};

/** El enlace debe ser https/http y pertenecer a la propia fuente: si no, la noticia no se publica. */
function enlaceDeLaFuente(enlace: string, f: FuenteNoticias) {
  try {
    const u = new URL(enlace);
    const h = u.hostname.toLowerCase();
    return /^https?:$/.test(u.protocol) && f.dominios.some((d) => h === d || h.endsWith(`.${d}`));
  } catch { return false; }
}

/** Extracto breve: corta en una palabra y quita coletillas de los canales («The post … appeared first on …»). */
function extracto(texto: string, titular: string) {
  const t = texto.replace(/\s*(The post .* appeared first on .*|Continue reading.*|Leer m[aá]s.*|Seguir leyendo.*)$/i, '').trim();
  if (!t || t.toLowerCase() === titular.toLowerCase()) return '';
  if (t.length <= MAX_RESUMEN) return t;
  const corte = t.slice(0, MAX_RESUMEN);
  return `${corte.slice(0, Math.max(corte.lastIndexOf(' '), MAX_RESUMEN - 40)).replace(/[,;:.\s]+$/, '')}…`;
}

/** Lee una fuente y devuelve sus noticias verificables (título, enlace de la fuente y fecha válida). */
export async function leerFuente(f: FuenteNoticias, ahora = Date.now()): Promise<Noticia[]> {
  const xml = await descargar(f.url);
  if (!/<(rss|feed|rdf:RDF|channel)[\s>]/i.test(xml)) throw new Error('La fuente no devolvió un canal RSS (formato no reconocido).');
  const lista: Noticia[] = [];
  const dias = f.tipo === 'medio' ? DIAS_MEDIOS : DIAS_OFICIALES;
  for (const e of leerFeedConFechas(xml)) {
    const t = Date.parse(e.fecha);
    if (!e.titulo || !e.enlace || !Number.isFinite(t)) continue; // sin fecha fiable no se publica
    if (!enlaceDeLaFuente(e.enlace, f)) continue; // sin enlace a la fuente original no se publica
    if (t > ahora + 5 * 60_000) continue; // fechas futuras: no son noticias publicadas
    if (ahora - t > dias * 86_400_000) continue;
    if (f.descartar?.test(`${e.titulo} ${e.descripcion}`)) continue;
    const texto = extracto(e.descripcion, e.titulo); // solo para clasificar; de los medios no se muestra
    let resumen = f.tipo === 'medio' ? '' : texto;
    let titular = e.titulo;
    if (f.tipo === 'emisores') {
      // CNMV: el título es solo la empresa; el tipo de comunicación va en la descripción («14:31 07/12/2026 Otra información relevante …»).
      resumen = resumen.replace(/^\d{1,2}:\d{2}\s+\d{2}\/\d{2}\/\d{4}\s*/, '').replace(/^(otra informaci[oó]n relevante|informaci[oó]n privilegiada)\s*/i, '').trim();
      if (resumen) titular = `${e.titulo}: ${resumen.length > 140 ? `${resumen.slice(0, 137)}…` : resumen}`;
    }
    lista.push({
      id: huella(`${f.id}|${e.guid || e.enlace}`),
      titular, fuente: { id: f.id, nombre: f.organismo, oficial: f.tipo !== 'medio' }, enlace: e.enlace,
      fecha: new Date(t).toISOString(), fechaOriginal: e.fecha,
      estado: ahora - t <= HORAS_RECIENTE * 3_600_000 ? 'retrasada' : 'historica',
      seccion: seccionDe(titular, texto, f), idioma: f.idioma, recibida: null,
      resumen, ...clasificar(f.tipo === 'emisores' ? e.titulo : titular, texto, f),
    });
  }
  return lista;
}

async function consultarFuentes(fuentes: FuenteNoticias[], ahora: number) {
  const resultados = await Promise.allSettled(fuentes.map((f) => leerFuente(f, ahora)));
  const estados: EstadoFuente[] = [];
  const noticias: Noticia[] = [];
  const consultada = new Date(ahora).toISOString();
  resultados.forEach((r, i) => {
    const f = fuentes[i];
    if (r.status === 'fulfilled') { noticias.push(...r.value); estados.push({ id: f.id, nombre: f.nombre, ok: true, elementos: r.value.length, consultada }); }
    else {
      const error = motivoError(r.reason);
      console.error(`[radar] la fuente ${f.id} (${f.url}) no está disponible: ${error}`); // aviso interno en los registros del servidor
      estados.push({ id: f.id, nombre: f.nombre, ok: false, elementos: 0, error, consultada });
    }
  });
  return { noticias, estados };
}

/**
 * De los medios solo se publica titular, fuente, hora y enlace (sin extracto, imagen ni traducción),
 * aunque la base de datos guarde datos anteriores a esta regla.
 */
const ACTIVAS = new Set(FUENTES_NOTICIAS.map((f) => f.id));

export function soloLoPermitido(n: Noticia & { imagen?: unknown }): Noticia {
  const { imagen: _imagen, ...resto } = n; // eslint-disable-line @typescript-eslint/no-unused-vars
  if (!n.fuente.oficial) return { ...resto, resumen: '', traduccion: null };
  return TRADUCIBLES.has(n.fuente.id) ? resto : { ...resto, traduccion: null };
}

/** Quita repetidos: la misma noticia en dos canales de una fuente (mismo enlace) y el mismo acontecimiento en varias fuentes. */
export function prepararLista(lista: Noticia[], ahora = Date.now()): Noticia[] {
  const limpio = (u: string) => u.replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
  const porEnlace = new Map<string, Noticia>();
  for (const n of [...lista].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const dias = n.fuente.oficial ? DIAS_OFICIALES : DIAS_MEDIOS;
    if (ahora - Date.parse(n.fecha) > dias * 86_400_000) continue;
    const k = limpio(n.enlace);
    if (!ACTIVAS.has(n.fuente.id)) continue; // fuentes desactivadas (medios sin licencia): nunca se muestran
    if (!porEnlace.has(k)) porEnlace.set(k, soloLoPermitido(n));
  }
  return agrupar([...porEnlace.values()]).map((n) => ({ ...n, estado: ahora - Date.parse(n.fecha) <= HORAS_RECIENTE * 3_600_000 ? 'retrasada' : 'historica' }));
}

const ordenFuentes = (estados: EstadoFuente[]): EstadoFuente[] => FUENTES_NOTICIAS.map((f) => {
  const e = estados.find((x) => x.id === f.id);
  return e ? { ...e, nombre: f.nombre } : { id: f.id, nombre: f.nombre, ok: false, elementos: 0, error: 'Todavía no consultada.', consultada: '' };
});
const ultimaActualizacion = (estados: EstadoFuente[]) =>
  estados.map((e) => e.ultimoOk ?? (e.ok ? e.consultada : null)).filter((x): x is string => Boolean(x)).sort().at(-1) ?? null;

/** Sin base de datos: consulta todas las fuentes en el momento. Se usa en pruebas y si la base de datos falla. */
export async function construirNoticias(ahora = Date.now()): Promise<RespuestaNoticias> {
  const { noticias, estados } = await consultarFuentes(FUENTES_NOTICIAS, ahora);
  return { generado: new Date(ahora).toISOString(), actualizado: ultimaActualizacion(estados), cadaSegundos: CADA_SEGUNDOS, noticias: prepararLista(noticias, ahora), fuentes: ordenFuentes(estados), traduccion: false };
}

// ---------- Con base de datos: consulta solo las fuentes a las que les toca y guarda el historial ----------
let ultimaRonda = 0;
let rondaEnCurso: Promise<void> | null = null;

async function refrescar(ahora: number) {
  const previos = await rpc<EstadoFuente[]>('fx_radar_estados');
  const tocan = FUENTES_NOTICIAS.filter((f) => {
    const e = previos.find((x) => x.id === f.id);
    return !e || ahora - Date.parse(e.consultada) >= f.cadaMinutos * 60_000 - 5_000;
  });
  if (!tocan.length) return;
  const { noticias, estados } = await consultarFuentes(tocan, ahora);
  await rpc('fx_radar_guardar', { p_noticias: noticias, p_estados: estados });
}

/** Ronda de consulta (la usan la API y el proceso programado). Como mucho una cada 20 s por instancia. */
export async function actualizarRadar(ahora = Date.now()) {
  if (!rondaEnCurso && ahora - ultimaRonda > 20_000) {
    ultimaRonda = ahora;
    rondaEnCurso = refrescar(ahora).finally(() => { rondaEnCurso = null; });
  }
  if (rondaEnCurso) await rondaEnCurso;
}

let respaldo: { hasta: number; promesa: Promise<RespuestaNoticias> } | null = null;

export async function noticiasRadar(): Promise<RespuestaNoticias> {
  const ahora = Date.now();
  try {
    await actualizarRadar(ahora).catch((e) => console.error('[radar] error al consultar o guardar las fuentes', e));
    const [lista, estados] = await Promise.all([
      rpc<Noticia[]>('fx_radar_leer', { p_desde: new Date(ahora - DIAS_OFICIALES * 86_400_000).toISOString(), p_limite: 800 }),
      rpc<EstadoFuente[]>('fx_radar_estados'),
    ]);
    if (traduccionDisponible()) after(() => traducirPendientes().catch((e) => console.error('[radar] traducción', e)));
    return { generado: new Date(ahora).toISOString(), actualizado: ultimaActualizacion(estados), cadaSegundos: CADA_SEGUNDOS, noticias: prepararLista(lista, ahora), fuentes: ordenFuentes(estados), traduccion: traduccionDisponible() };
  } catch (e) {
    // Sin base de datos: se consultan las fuentes directamente (sin hora de recepción guardada).
    console.error('[radar] base de datos no disponible; consulta directa', e);
    if (!respaldo || respaldo.hasta < ahora) respaldo = { hasta: ahora + 60_000, promesa: construirNoticias(ahora).catch((err) => { respaldo = null; throw err; }) };
    return respaldo.promesa;
  }
}

/** Traduce al español las noticias en inglés todavía sin traducir (como mucho 20 por ronda). */
let traduccionPausadaHasta = 0;
async function traducirPendientes() {
  if (Date.now() < traduccionPausadaHasta) return;
  try { await traducirRonda(); } catch (e) {
    // Sin permiso o sin saldo (401, 402, 403): no se reintenta en cada visita, solo cada 30 minutos.
    const st = (e as { status?: number }).status;
    if (st === 401 || st === 402 || st === 403) traduccionPausadaHasta = Date.now() + 30 * 60_000;
    throw e;
  }
}
async function traducirRonda() {
  const pendientes = await rpc<{ id: string; titular: string; resumen: string }[]>('fx_radar_pendientes', { p_limite: 20, p_fuentes: [...TRADUCIBLES] });
  if (!pendientes.length) return;
  const hechas = await traducirNoticias(pendientes);
  if (hechas.length) await rpc('fx_radar_traducir', { p_items: hechas });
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
export const calendarioRadar = () => enCache('calendario', () => construirCalendario());
