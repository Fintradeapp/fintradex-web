'use client';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Aviso, Cargando } from '@/components/ui';
import { EtiquetaTV, PermisoTV, RetirarTV, WidgetTV, useConsentimientoTV } from '@/components/TradingView';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { api } from '@/lib/cliente/api';
import { ALTERNATIVAS, FUENTES_CALENDARIO, FUENTES_NOTICIAS } from '@/lib/radar/fuentes';
import {
  NOMBRE_SECCION,
  type Categoria, type EstadoFuente, type Evento, type Importancia, type Noticia, type RespuestaCalendario, type RespuestaNoticias, type Seccion,
} from '@/lib/radar/tipos';

type Pestana = 'noticias' | 'calendario' | 'alertas' | 'real' | 'fuentes';
type TipoAlerta = 'alta' | 'tipos' | 'inflacion' | 'empleo' | 'resultados' | 'inesperado';

const TIPOS_ALERTA: [TipoAlerta, string, string][] = [
  ['alta', 'Noticias de impacto alto', 'Importancia estimada «alta».'],
  ['tipos', 'Decisiones de tipos de interés', 'Comunicados y decisiones de los bancos centrales, y reuniones del calendario.'],
  ['inflacion', 'Publicaciones de inflación', 'IPC, IPCA, PCE y noticias sobre precios.'],
  ['empleo', 'Datos de empleo', 'Paro, EPA, nóminas y mercado laboral.'],
  ['resultados', 'Resultados empresariales', 'Comunicaciones de empresas cotizadas a la CNMV.'],
  ['inesperado', 'Acontecimientos inesperados', 'Noticias con términos como «emergency», «unscheduled» o «extraordinaria».'],
];
const CLAVE_PREF = 'fintradex.radar.alertas';
const CLAVE_VISTO = 'fintradex.radar.visto';
const CLAVE_IMAGENES = 'fintradex.radar.imagenes';
const ZONA = 'Europe/Madrid';

const horaMadrid = (iso: string, conHora = true) => new Date(iso).toLocaleString('es-ES', {
  timeZone: ZONA, day: '2-digit', month: '2-digit', year: 'numeric', ...(conHora ? { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' } : {}),
});
const horaEn = (iso: string, zona: string) => new Date(iso).toLocaleString('es-ES', { timeZone: zona, hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });
const diaLargo = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('es-ES', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const hoyMadrid = () => new Date().toLocaleDateString('sv-SE', { timeZone: ZONA });

function coincide(n: Noticia, t: TipoAlerta) {
  if (t === 'alta') return n.importancia === 'alta';
  if (t === 'inesperado') return n.inesperado;
  return n.categorias.includes(t as Categoria);
}
function coincideEvento(e: Evento, t: TipoAlerta) {
  if (t === 'alta') return e.importancia === 'alta';
  return e.categoria === t;
}

function EtiquetaImportancia({ nivel }: { nivel: Importancia }) {
  const c = { alta: 'bg-oro text-marino', media: 'bg-marino-3 text-white', baja: 'bg-niebla text-texto-2 border border-linea' }[nivel];
  return <span className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${c}`} title="Importancia estimada por reglas automáticas">Impacto {nivel}</span>;
}
// ---------- Noticias ----------
type Filtro = 'todas' | 'ultima' | Seccion;
const FILTROS: [Filtro, string][] = [
  ['todas', 'Todas'], ['ultima', 'Última hora'], ['bolsa', 'Bolsa'], ['economia', 'Economía'], ['forex', 'Forex'], ['cripto', 'Criptomonedas'],
  ['empresas', 'Empresas'], ['materias_primas', 'Materias primas'], ['bancos_centrales', 'Bancos centrales'], ['tecnologia', 'Tecnología'],
];
const HORAS_ULTIMA = 2;
const MIN_NUEVA = 30;

const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-ES', { timeZone: ZONA, hour: '2-digit', minute: '2-digit' });
const horaSeg = (iso: string) => new Date(iso).toLocaleTimeString('es-ES', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', second: '2-digit' });
const fechaCorta = (iso: string) => new Date(iso).toLocaleString('es-ES', { timeZone: ZONA, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function cuando(iso: string, ahora: number) {
  const min = Math.floor((ahora - Date.parse(iso)) / 60_000);
  if (min < 1) return 'Ahora mismo';
  if (min < 60) return `Hace ${min} min`;
  if (min < 24 * 60) return `Hace ${Math.floor(min / 60)} h · ${hora(iso)}`;
  return fechaCorta(iso);
}

/** Reloj que avanza cada 30 s (para «hace 5 min»). */
function useAhora(cada = 30_000) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setAhora(Date.now()), cada); return () => clearInterval(id); }, [cada]);
  return ahora;
}

/** Consulta el Radar cada minuto sin recargar la página y lleva el estado de conexión. */
function useRadar() {
  const [datos, setDatos] = useState<RespuestaNoticias | null>(null);
  const [error, setError] = useState('');
  const [ultimaOk, setUltimaOk] = useState<number | null>(null);
  const [nuevas, setNuevas] = useState<Set<string>>(new Set());
  const vistos = useRef<Set<string> | null>(null);
  const cargar = useCallback(async () => {
    try {
      const d = await api<RespuestaNoticias>('radar/noticias');
      const ids = new Set(d.noticias.map((x) => x.id));
      if (vistos.current) {
        const llegadas = d.noticias.filter((x) => !vistos.current!.has(x.id)).map((x) => x.id);
        if (llegadas.length) setNuevas(new Set(llegadas));
      }
      vistos.current = ids;
      setDatos(d); setError(''); setUltimaOk(Date.now());
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo conectar con el Radar.'); }
  }, []);
  const cada = (datos?.cadaSegundos ?? 60) * 1000;
  useEffect(() => {
    const primera = setTimeout(cargar, 0);
    const id = setInterval(() => { if (document.visibilityState === 'visible') cargar(); }, cada);
    const alVolver = () => { if (document.visibilityState === 'visible') cargar(); };
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('online', cargar);
    return () => { clearTimeout(primera); clearInterval(id); document.removeEventListener('visibilitychange', alVolver); window.removeEventListener('online', cargar); };
  }, [cargar, cada]);
  return { datos, error, ultimaOk, nuevas, recargar: cargar };
}

function EstadoConexion({ r, ahora, irAFuentes }: { r: ReturnType<typeof useRadar>; ahora: number; irAFuentes: () => void }) {
  const enLinea = typeof navigator === 'undefined' || navigator.onLine;
  const fuentes = r.datos?.fuentes ?? [];
  const caidas = fuentes.filter((f) => !f.ok).length;
  const retraso = r.ultimaOk ? ahora - r.ultimaOk : Infinity;
  const estado = !enLinea || (r.error && retraso > 3 * 60_000) ? 'sin' : retraso > 3 * 60_000 || !r.datos ? 'lento' : 'ok';
  const punto = { ok: 'bg-sube', lento: 'bg-oro', sin: 'bg-baja' }[estado];
  const texto = { ok: 'Conectado', lento: r.datos ? 'Reconectando…' : 'Conectando…', sin: 'Sin conexión' }[estado];
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-texto-2 sm:mt-6" data-testid="radar-estado" aria-live="polite">
      <span className="inline-flex items-center gap-2 font-semibold text-marino">
        <span className="relative flex h-2 w-2">
          {estado === 'ok' && <span className={`absolute inline-flex h-full w-full rounded-full ${punto} opacity-60 motion-safe:animate-ping`} />}
          <span className={`relative inline-flex h-2 w-2 rounded-full ${punto}`} />
        </span>
        {texto}
      </span>
      {r.datos?.actualizado && <span><span className="sm:hidden">Fuentes: {horaSeg(r.datos.actualizado)}</span><span className="hidden sm:inline">Fuentes consultadas por última vez a las {horaSeg(r.datos.actualizado)} (hora de Madrid)</span></span>}
      {r.ultimaOk && <span className="hidden sm:inline">Esta página se actualizó a las {horaSeg(new Date(r.ultimaOk).toISOString())} · se actualiza sola cada minuto</span>}
      {fuentes.length > 0 && (
        <button className="underline decoration-linea underline-offset-4 hover:text-marino" onClick={irAFuentes}>
          {caidas === 0 ? `${fuentes.length} fuentes funcionando` : `${fuentes.length - caidas} de ${fuentes.length} fuentes responden`}
        </button>
      )}
    </div>
  );
}

function Imagen({ n, grande = false }: { n: Noticia; grande?: boolean }) {
  const [fallo, setFallo] = useState(false);
  const sinImagenes = useAlmacen(CLAVE_IMAGENES) === 'no';
  if (!n.imagen || fallo || sinImagenes) return null;
  return (
    <div className={`relative overflow-hidden bg-niebla ${grande ? 'aspect-[16/9] lg:aspect-auto lg:h-full lg:min-h-80' : 'aspect-[16/9]'}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- imagen de la propia fuente, enlazada (no se copia a nuestro servidor) */}
      <img src={n.imagen} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFallo(true)}
        className="h-full w-full object-cover transition-transform duration-700 ease-out motion-safe:group-hover:scale-[1.02]" />
      <span className="absolute bottom-2 left-2 rounded bg-marino/70 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">Imagen: {n.fuente.nombre}</span>
    </div>
  );
}

function Tarjeta({ n, ahora, nueva, destacada = false, traduccionActiva }: { n: Noticia; ahora: number; nueva?: boolean; destacada?: boolean; traduccionActiva?: boolean }) {
  const [original, setOriginal] = useState(false);
  const traducida = Boolean(n.traduccion) && !original;
  const titular = traducida ? n.traduccion!.titular : n.titular;
  const resumen = traducida ? n.traduccion!.resumen : n.resumen;
  const reciente = ahora - Date.parse(n.fecha) <= MIN_NUEVA * 60_000;
  const conImagen = Boolean(n.imagen);
  return (
    <article data-testid="noticia"
      className={`group flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-linea/70 transition-shadow duration-300 hover:shadow-[0_8px_30px_rgba(11,31,58,0.08)] ${nueva ? 'motion-safe:animate-[aparece_0.6s_ease-out] ring-oro/70' : ''} ${destacada && conImagen ? 'lg:col-span-full lg:grid lg:grid-cols-5' : ''} ${destacada && !conImagen ? 'sm:col-span-full' : ''}`}>
      <div className={destacada && conImagen ? 'lg:col-span-3' : ''}><Imagen n={n} grande={destacada} /></div>
      <div className={`flex flex-1 flex-col p-5 sm:p-6 ${destacada && conImagen ? 'lg:col-span-2 lg:justify-center lg:p-10' : ''}`}>
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.12em]">
          <span className="text-oro-oscuro">{NOMBRE_SECCION[n.seccion]}</span>
          {reciente && <span className="inline-flex items-center gap-1.5 text-marino"><span className="h-1.5 w-1.5 rounded-full bg-oro" />Reciente</span>}
          {n.fuente.oficial && <span className="text-texto-2">Fuente oficial</span>}
          {n.idioma === 'en' && !n.traduccion && <span className="text-texto-2" title={traduccionActiva ? 'En inglés. La traducción automática estará disponible en unos minutos.' : 'Noticia en inglés, tal como la publica la fuente.'}>EN</span>}
        </div>
        <h3 className={`font-semibold leading-snug tracking-tight text-marino ${destacada ? 'text-2xl sm:text-3xl' : 'text-lg'}`}>
          <a href={n.enlace} target="_blank" rel="noopener noreferrer" className="hover:underline hover:decoration-oro hover:decoration-2 hover:underline-offset-4">{titular}</a>
        </h3>
        {resumen && <p className={`mt-3 text-texto-2 ${destacada ? 'text-base line-clamp-4' : 'text-sm line-clamp-3'}`}>{resumen}</p>}
        {n.traduccion && (
          <p className="mt-2 text-[11px] text-texto-2">
            {traducida ? 'Traducción automática del inglés.' : 'Texto original en inglés.'}{' '}
            <button className="underline underline-offset-2 hover:text-marino" onClick={() => setOriginal(!original)} data-testid="ver-original">{traducida ? 'Ver original' : 'Ver traducción'}</button>
          </p>
        )}
        <div className="mt-auto pt-5">
          <p className="text-xs text-texto-2">
            <strong className="font-semibold text-marino">{n.fuente.nombre}</strong>
            <span className="mx-1.5 text-linea">·</span>
            <time dateTime={n.fecha} title={`Publicada por la fuente: ${horaMadrid(n.fecha)}`}>{cuando(n.fecha, ahora).split(' · ')[0]}</time>
          </p>
          <p className="mt-1 text-[11px] text-texto-2/90">
            Publicada {fechaCorta(n.fecha)}{n.recibida ? <> · Recibida en Radar {fechaCorta(n.recibida)}</> : null} · hora de Madrid
          </p>
          {n.tambien && n.tambien.length > 0 && (
            <p className="mt-2 text-[11px] text-texto-2">También informan: {n.tambien.map((t, i) => (
              <span key={t.enlace}>{i > 0 && ', '}<a className="underline decoration-linea underline-offset-2 hover:text-marino" href={t.enlace} target="_blank" rel="noopener noreferrer">{t.fuente}</a></span>
            ))}</p>
          )}
          <a href={n.enlace} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-marino-3 transition-colors hover:text-marino" data-testid="leer-completa">
            Leer noticia completa <span aria-hidden className="transition-transform motion-safe:group-hover:translate-x-0.5">→</span>
          </a>
        </div>
      </div>
    </article>
  );
}

/** Las imágenes se cargan desde el servidor de cada fuente (que recibe la dirección IP). Se pueden ocultar. */
function BotonImagenes() {
  const v = useAlmacen(CLAVE_IMAGENES);
  if (v === SIN_NAVEGADOR) return null;
  const ocultas = v === 'no';
  return (
    <button className="mt-2 underline decoration-linea underline-offset-4 hover:text-marino" data-testid="alternar-imagenes"
      onClick={() => { if (ocultas) localStorage.removeItem(CLAVE_IMAGENES); else localStorage.setItem(CLAVE_IMAGENES, 'no'); avisar(); }}>
      {ocultas ? 'Mostrar las imágenes de las fuentes' : 'Ocultar las imágenes de las fuentes (se cargan desde sus servidores)'}
    </button>
  );
}

function Noticias({ r, ahora }: { r: ReturnType<typeof useRadar>; ahora: number }) {
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [max, setMax] = useState(24);
  const datos = r.datos!;
  const lista = datos.noticias.filter((n) => filtro === 'todas' || (filtro === 'ultima' ? ahora - Date.parse(n.fecha) <= HORAS_ULTIMA * 3_600_000 : n.seccion === filtro));
  const masReciente = datos.noticias[0];
  const horasSinNuevas = masReciente ? (ahora - Date.parse(masReciente.fecha)) / 3_600_000 : Infinity;
  return (
    <div>
      <nav className="-mx-4 mb-8 overflow-x-auto px-4 [scrollbar-width:none]" aria-label="Categorías">
        <div className="flex min-w-max gap-1 border-b border-linea/70">
          {FILTROS.map(([k, t]) => (
            <button key={k} onClick={() => { setFiltro(k); setMax(24); }} data-testid={`filtro-${k}`} aria-pressed={filtro === k}
              className={`-mb-px whitespace-nowrap border-b-2 px-3 pb-3 pt-1 text-sm transition-colors ${filtro === k ? 'border-oro font-semibold text-marino' : 'border-transparent text-texto-2 hover:text-marino'}`}>{t}</button>
          ))}
        </div>
      </nav>
      {horasSinNuevas > 6 && masReciente && (
        <p className="mb-6 rounded-xl bg-white px-4 py-3 text-sm text-texto-2 ring-1 ring-linea/70" role="status">
          No hay noticias nuevas desde el {fechaCorta(masReciente.fecha)} (hora de Madrid). Se muestran las últimas disponibles con su fecha real.
        </p>
      )}
      {lista.length === 0 ? (
        <p className="py-16 text-center text-texto-2" data-testid="sin-noticias">
          {filtro === 'ultima' ? `No hay noticias publicadas en las últimas ${HORAS_ULTIMA} horas.` : 'No hay noticias de esta categoría en los últimos días.'}
          {filtro !== 'todas' && <><br /><button className="mt-3 text-sm font-semibold text-marino-3 hover:text-marino" onClick={() => setFiltro('todas')}>Ver todas las noticias</button></>}
        </p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {lista.slice(0, max).map((n, i) => <Tarjeta key={n.id} n={n} ahora={ahora} nueva={r.nuevas.has(n.id)} destacada={i === 0} traduccionActiva={datos.traduccion} />)}
        </div>
      )}
      {lista.length > max && <div className="mt-10 text-center"><button className="rounded-full px-5 py-2.5 text-sm font-semibold text-marino ring-1 ring-linea transition hover:ring-marino" onClick={() => setMax(max + 24)}>Ver más noticias</button></div>}
      <p className="mx-auto mt-14 max-w-3xl text-center text-xs leading-relaxed text-texto-2" data-testid="radar-nota">
        Radar muestra el titular, un extracto breve y el enlace a cada noticia, tal como los publica su fuente en su canal RSS, y una imagen solo si la fuente la incluye en ese canal.
        Nunca crea noticias. La categoría la asigna un sistema automático de palabras clave{datos.traduccion ? '; la traducción al español la hace una IA a partir del texto original, que siempre puedes consultar' : ''}.
        La hora de publicación es la de la fuente; la de recepción, la primera vez que Radar la leyó. No es asesoramiento financiero.
        <br /><BotonImagenes />
      </p>
    </div>
  );
}

function Calendario({ datos }: { datos: RespuestaCalendario }) {
  const [cat, setCat] = useState('');
  const [verPasados, setVerPasados] = useState(false);
  const hoy = hoyMadrid();
  const lista = datos.eventos.filter((e) => (!cat || e.categoria === cat) && (verPasados || e.dia >= hoy));
  const dias = [...new Set(lista.map((e) => e.dia))];
  return (
    <div>
      <Aviso>Fechas <strong>programadas</strong> por los propios organismos. Un evento futuro todavía no ha ocurrido: el resultado se conocerá ese día en la fuente oficial. Si la fuente no publica la hora, no la mostramos.</Aviso>
      <div className="my-3 flex flex-wrap items-end gap-3">
        <label><span className="etiqueta">Tipo</span>
          <select className="campo" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Todos</option><option value="tipos">Tipos de interés</option><option value="inflacion">Inflación</option><option value="empleo">Empleo</option><option value="pib">PIB</option><option value="macro">Otros datos macro</option></select></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={verPasados} onChange={(e) => setVerPasados(e.target.checked)} /> Mostrar los últimos 7 días</label>
      </div>
      {dias.length === 0 ? <p className="tarjeta text-sm">No hay eventos con estos filtros.</p> : dias.map((d) => (
        <section key={d} className="mb-4">
          <h3 className="mb-2 text-sm font-bold text-marino first-letter:uppercase">{diaLargo(d)} {d === hoy && <span className="ml-1 rounded bg-oro px-1.5 py-0.5 text-[10px] uppercase text-marino">Hoy</span>}</h3>
          <div className="tarjeta p-0">
            <table className="tabla">
              <tbody>{lista.filter((e) => e.dia === d).map((e) => (
                <tr key={e.id} data-testid="evento">
                  <td className="w-40 text-xs">{e.hora ? <>{horaEn(e.hora, ZONA)} Madrid<br /><span className="text-texto-2">{horaEn(e.hora, e.zona)} local</span></> : <span className="text-texto-2">Hora no publicada por la fuente</span>}</td>
                  <td><strong>{e.titulo}</strong><br /><span className="text-xs text-texto-2">{e.pais} · {e.organismo}</span></td>
                  <td className="w-28"><EtiquetaImportancia nivel={e.importancia} /><br /><span className={`mt-1 inline-block text-[10px] font-bold uppercase ${e.dia >= hoy ? 'text-marino-3' : 'text-texto-2'}`}>{e.dia > hoy ? 'Programado' : e.dia === hoy ? 'Hoy' : 'Ya celebrado'}</span></td>
                  <td className="w-24 text-right"><a className="enlace text-xs" href={e.enlace} target="_blank" rel="noopener noreferrer">Fuente ↗</a></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}

// Preferencias en localStorage, leídas con useSyncExternalStore (sin efectos y sin desajustes al hidratar).
const SIN_NAVEGADOR = '\u0000';
const avisar = () => window.dispatchEvent(new Event('fintradex-radar'));
function suscribir(cb: () => void) {
  window.addEventListener('storage', cb); window.addEventListener('fintradex-radar', cb);
  return () => { window.removeEventListener('storage', cb); window.removeEventListener('fintradex-radar', cb); };
}
function useAlmacen(clave: string) {
  return useSyncExternalStore(suscribir, () => localStorage.getItem(clave) ?? '', () => SIN_NAVEGADOR);
}
const PREF_INICIAL: TipoAlerta[] = ['alta', 'tipos', 'inesperado'];

/** `referencia`: hora del servidor en la última consulta. Sin visita previa, cuenta como nuevo lo de las 48 horas anteriores. */
function useAlertas(referencia: string | undefined) {
  const crudoPref = useAlmacen(CLAVE_PREF);
  const visto = useAlmacen(CLAVE_VISTO);
  const listo = crudoPref !== SIN_NAVEGADOR && Boolean(referencia);
  const pref = useMemo<TipoAlerta[]>(() => {
    try { const p = JSON.parse(crudoPref || 'null'); return Array.isArray(p) ? p : PREF_INICIAL; } catch { return PREF_INICIAL; }
  }, [crudoPref]);
  const desde = visto && visto !== SIN_NAVEGADOR ? visto : new Date(Date.parse(referencia ?? '1970-01-01') - 48 * 3_600_000).toISOString();
  const guardar = (p: TipoAlerta[]) => { localStorage.setItem(CLAVE_PREF, JSON.stringify(p)); avisar(); };
  const marcarVisto = () => { localStorage.setItem(CLAVE_VISTO, new Date().toISOString()); avisar(); };
  return { pref, guardar, desde, marcarVisto, listo, referencia: referencia ?? '' };
}

function Alertas({ noticias, calendario, al, ahora }: { noticias: Noticia[]; calendario: Evento[]; al: ReturnType<typeof useAlertas>; ahora: number }) {
  const [permiso, setPermiso] = useState<string>(() => (typeof Notification === 'undefined' ? 'no' : Notification.permission));
  const nuevas = noticias.filter((n) => n.fecha > al.desde && al.pref.some((t) => coincide(n, t)));
  const hoy = hoyMadrid();
  const limite = new Date(Date.parse(al.referencia) + 7 * 86_400_000).toLocaleDateString('sv-SE', { timeZone: ZONA });
  const proximos = calendario.filter((e) => e.dia >= hoy && e.dia <= limite && al.pref.some((t) => coincideEvento(e, t)));
  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <div className="tarjeta h-fit">
        <h3 className="subtitulo mb-2">Qué quiero vigilar</h3>
        {TIPOS_ALERTA.map(([k, t, d]) => (
          <label key={k} className="mb-2 flex gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={al.pref.includes(k)} onChange={(e) => al.guardar(e.target.checked ? [...al.pref, k] : al.pref.filter((x) => x !== k))} data-testid={`alerta-${k}`} />
            <span><strong>{t}</strong><br /><span className="text-xs text-texto-2">{d}</span></span>
          </label>
        ))}
        <p className="mt-2 text-xs text-texto-2">Tus preferencias se guardan solo en este navegador. Las alertas funcionan mientras tengas FintradeX abierto: el Radar se actualiza cada minuto.</p>
        <div className="mt-3 border-t border-linea pt-3">
          {permiso === 'granted' ? <p className="text-xs text-sube">Avisos del navegador activados.</p>
            : permiso === 'denied' ? <p className="text-xs text-texto-2">El navegador tiene bloqueados los avisos de esta web. Puedes permitirlos en la configuración del sitio.</p>
              : permiso === 'no' ? <p className="text-xs text-texto-2">Este navegador no admite avisos.</p>
                : <button className="boton" onClick={async () => setPermiso(await Notification.requestPermission())}>Activar avisos del navegador</button>}
        </div>
      </div>
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="subtitulo">Alertas nuevas {nuevas.length > 0 && <span className="ml-1 rounded-full bg-oro px-2 text-sm text-marino">{nuevas.length}</span>}</h3>
          {nuevas.length > 0 && <button className="boton" onClick={al.marcarVisto}>Marcar todas como vistas</button>}
        </div>
        {al.pref.length === 0 ? <p className="tarjeta text-sm">No tienes ningún tipo de alerta activado.</p>
          : nuevas.length === 0 ? <p className="tarjeta text-sm">No hay alertas nuevas desde {horaMadrid(al.desde)}.</p>
            : <div className="grid gap-6 sm:grid-cols-2">{nuevas.slice(0, 20).map((n) => <Tarjeta key={n.id} n={n} ahora={ahora} />)}</div>}
        <h3 className="subtitulo mb-2 mt-5">Próximos 7 días en el calendario</h3>
        {proximos.length === 0 ? <p className="tarjeta text-sm">No hay eventos programados de los tipos que vigilas.</p> : (
          <ul className="tarjeta space-y-1 text-sm">{proximos.map((e) => <li key={e.id}><strong>{diaLargo(e.dia)}</strong>{e.hora ? `, ${horaEn(e.hora, ZONA)} (Madrid)` : ''}: {e.titulo}</li>)}</ul>
        )}
      </div>
    </div>
  );
}

function TablaEstado({ fuentes, titulo, urls }: { fuentes: EstadoFuente[] | undefined; titulo: string; urls: { id: string; url: string; organismo: string }[] }) {
  return (
    <div className="tarjeta mb-4 overflow-x-auto p-0">
      <table className="tabla">
        <thead><tr><th>{titulo}</th><th>Organismo</th><th>Estado en la última consulta</th></tr></thead>
        <tbody>{urls.map((u) => {
          const e = fuentes?.find((f) => f.id === u.id);
          return (
            <tr key={u.id}>
              <td><a className="enlace" href={u.url} target="_blank" rel="noopener noreferrer">{e?.nombre ?? u.id}</a></td>
              <td className="text-xs">{u.organismo}</td>
              <td className="text-xs">{!e ? '—' : e.ok ? <span className="text-sube">Funciona · {e.elementos} noticias</span> : <span className="text-baja">No disponible: {e.error}{e.ultimoOk ? ` Respondió bien por última vez el ${horaMadrid(e.ultimoOk)}.` : ''}</span>}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}

function Fuentes({ n, c }: { n: RespuestaNoticias | null; c: RespuestaCalendario | null }) {
  return (
    <div>
      <p className="mb-3 text-sm text-texto-2">Radar usa los canales RSS públicos de bancos centrales, organismos oficiales y medios financieros. Cada noticia enlaza al original. Si una fuente falla, se indica aquí y Radar sigue con las demás: nunca rellena huecos con noticias inventadas. Reuters y Associated Press no ofrecen canal RSS público; requieren licencia.</p>
      <TablaEstado titulo="Noticias" fuentes={n?.fuentes} urls={FUENTES_NOTICIAS.map((f) => ({ id: f.id, url: f.web, organismo: f.organismo }))} />
      <TablaEstado titulo="Calendario" fuentes={c?.fuentes} urls={FUENTES_CALENDARIO.map((f) => ({ id: f.id, url: f.url, organismo: f.organismo }))} />
      <h3 className="subtitulo mb-2">Comparativa de fuentes y costes</h3>
      <p className="mb-2 text-xs text-texto-2">Precios consultados el 7 de diciembre de 2026 en las webs de cada proveedor y en comparadores. Pueden cambiar: compruébalos antes de contratar.</p>
      <div className="tarjeta overflow-x-auto p-0">
        <table className="tabla">
          <thead><tr><th>Fuente</th><th>Qué ofrece</th><th>Coste</th><th>Limitación</th><th>Uso en FintradeX</th></tr></thead>
          <tbody>{ALTERNATIVAS.map((a) => (
            <tr key={a.nombre}><td><a className="enlace" href={a.enlace} target="_blank" rel="noopener noreferrer">{a.nombre}</a></td><td className="text-xs">{a.que}</td><td className="text-xs font-semibold">{a.coste}</td><td className="text-xs">{a.limite}</td><td className="text-xs">{a.uso}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}

function RealTV() {
  const { aceptado } = useConsentimientoTV();
  return (
    <div className="space-y-4" data-testid="radar-real">
      <div className="rounded-xl border border-linea bg-white p-4 text-sm">
        <p className="flex flex-wrap items-center gap-2"><EtiquetaTV /> <strong>Separado del simulador y de las fuentes oficiales del radar.</strong></p>
        <p className="mt-2 text-texto-2">Cotizaciones y calendario económico de TradingView, un servicio externo. Son datos reales, normalmente con retraso, y no se usan en el simulador. El calendario de TradingView incluye previsiones y resultados de muchos países; para los datos oficiales, consulta también la pestaña «Calendario económico». Más paneles en <a className="enlace" href="/mercado-real">Mercado real</a>.</p>
      </div>
      {!aceptado ? <PermisoTV /> : (
        <>
          <WidgetTV tipo="ticker-tape" titulo="Cotizaciones" alto={46}
            config={{ symbols: [['BME:IBC', 'IBEX 35'], ['FOREXCOM:GRXEUR', 'Alemania 40 (CFD)'], ['FOREXCOM:SPXUSD', 'S&P 500 (CFD)'], ['FX:EURUSD', 'EUR/USD'], ['OANDA:XAUUSD', 'Oro'], ['TVC:UKOIL', 'Brent'], ['BITSTAMP:BTCUSD', 'Bitcoin']].map(([proName, title]) => ({ proName, title })), showSymbolLogo: false, displayMode: 'adaptive' }} />
          <WidgetTV tipo="events" titulo="Calendario económico de TradingView" alto={600}
            config={{ width: '100%', height: 600, importanceFilter: '0,1', countryFilter: 'es,eu,de,fr,it,gb,us,jp,cn,mx,br,ar,au' }} />
          <p className="text-xs text-texto-2"><RetirarTV /></p>
        </>
      )}
    </div>
  );
}

const SECCIONES_RADAR: [Pestana, string][] = [['noticias', 'Noticias'], ['calendario', 'Calendario'], ['alertas', 'Alertas'], ['real', 'Mercado real'], ['fuentes', 'Fuentes']];

export default function Radar() {
  const [p, setP] = useState<Pestana>('noticias');
  const r = useRadar();
  const ahora = useAhora();
  const c = usarDatos<RespuestaCalendario>('radar/calendario', 1_800_000);
  const al = useAlertas(r.datos?.generado);
  const avisadas = useRef(new Set<string>());
  const noticias = useMemo(() => r.datos?.noticias ?? [], [r.datos]);
  const nuevas = al.listo ? noticias.filter((x) => x.fecha > al.desde && al.pref.some((t) => coincide(x, t))).length : 0;

  // Aviso del navegador para alertas nuevas de las últimas 2 horas (solo con permiso y con la página abierta).
  useEffect(() => {
    if (!al.listo || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const corte = new Date(Date.parse(al.referencia) - 2 * 3_600_000).toISOString();
    for (const x of noticias) {
      if (x.fecha < corte || x.fecha <= al.desde || avisadas.current.has(x.id) || !al.pref.some((t) => coincide(x, t))) continue;
      avisadas.current.add(x.id);
      new Notification(`FintradeX Radar · ${x.fuente.nombre}`, { body: x.titular, tag: x.id });
    }
  }, [noticias, al.listo, al.pref, al.desde, al.referencia]);

  return (
    <div className="mx-auto max-w-6xl">
      <header className="pb-6 sm:pb-8 sm:pt-6">
        <p className="hidden text-xs font-semibold uppercase tracking-[0.25em] text-oro-oscuro sm:block">FintradeX</p>
        <h1 className="text-4xl font-bold tracking-tight text-marino sm:mt-2 sm:text-6xl">Radar</h1>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-texto-2 sm:mt-4 sm:text-xl">Lo que está pasando en los mercados, de fuentes reales y verificables. Primero, lo más reciente.</p>
        <EstadoConexion r={r} ahora={ahora} irAFuentes={() => setP('fuentes')} />
      </header>
      <div className="mb-6 inline-flex max-w-full gap-1 overflow-x-auto rounded-full sm:mb-8 bg-white p-1 ring-1 ring-linea/70 [scrollbar-width:none]" role="tablist">
        {SECCIONES_RADAR.map(([k, t]) => (
          <button key={k} role="tab" aria-selected={p === k} onClick={() => setP(k)} data-testid={`tab-${k}`}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold sm:px-4 transition-colors ${p === k ? 'bg-marino text-white' : 'text-texto-2 hover:text-marino'}`}>
            {t}{k === 'alertas' && nuevas > 0 && <span className="ml-1.5 rounded-full bg-oro px-1.5 text-xs text-marino">{nuevas}</span>}
          </button>
        ))}
      </div>
      {p === 'noticias' && (r.datos ? <Noticias r={r} ahora={ahora} /> : r.error ? <Aviso tipo="error">{r.error} Volveremos a intentarlo en un minuto.</Aviso> : <Cargando texto="Consultando las fuentes…" />)}
      {p === 'calendario' && (c.error ? <Aviso tipo="error">{c.error}</Aviso> : !c.datos ? <Cargando texto="Consultando los calendarios oficiales…" /> : <Calendario datos={c.datos} />)}
      {p === 'alertas' && (!r.datos || !al.listo ? <Cargando /> : <Alertas noticias={noticias} calendario={c.datos?.eventos ?? []} al={al} ahora={ahora} />)}
      {p === 'real' && <RealTV />}
      {p === 'fuentes' && <Fuentes n={r.datos} c={c.datos} />}
    </div>
  );
}
