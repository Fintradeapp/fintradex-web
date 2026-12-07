'use client';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Aviso, Cargando, Pestanas, Titulo } from '@/components/ui';
import { EtiquetaTV, PermisoTV, RetirarTV, WidgetTV, useConsentimientoTV } from '@/components/TradingView';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { guiaPara } from '@/lib/radar/guia';
import { ALTERNATIVAS, FUENTES_CALENDARIO, FUENTES_NOTICIAS } from '@/lib/radar/fuentes';
import {
  NOMBRE_CATEGORIA, NOMBRE_ESTADO, NOMBRE_MERCADO,
  type Categoria, type EstadoFuente, type Evento, type Importancia, type Mercado, type Noticia, type RespuestaCalendario, type RespuestaNoticias,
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
function Estado({ e }: { e: Noticia['estado'] }) {
  const t = e === 'retrasada' ? 'Publicada en las últimas 48 h. El radar consulta las fuentes cada 10 minutos: no es información en directo.' : 'Publicada hace más de 48 h.';
  return <span title={t} className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${e === 'retrasada' ? 'bg-green-50 text-sube border border-sube/30' : 'bg-niebla text-texto-2 border border-linea'}`}>{NOMBRE_ESTADO[e]}</span>;
}

function TarjetaNoticia({ n }: { n: Noticia }) {
  const [abierta, setAbierta] = useState(false);
  const g = useMemo(() => guiaPara(n.categorias), [n.categorias]);
  return (
    <article className={`tarjeta ${n.importancia === 'alta' ? 'border-l-4 border-l-oro' : ''}`} data-testid="noticia">
      <div className="mb-1 flex flex-wrap items-center gap-1.5">
        <EtiquetaImportancia nivel={n.importancia} />
        <Estado e={n.estado} />
        {n.inesperado && <span className="rounded bg-baja px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">No programado</span>}
        <span className="rounded bg-marino px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Fuente oficial</span>
      </div>
      <h3 className="font-bold leading-snug"><a href={n.enlace} target="_blank" rel="noopener noreferrer" className="hover:underline hover:decoration-oro">{n.titular}</a></h3>
      <p className="mt-1 text-xs text-texto-2">
        <strong className="text-marino">{n.fuente.nombre}</strong> · <time dateTime={n.fecha}>{horaMadrid(n.fecha)}</time> (hora de Madrid)
      </p>
      <div className="mt-2 flex flex-wrap gap-1">
        {n.categorias.map((c) => <span key={c} className="chip">{NOMBRE_CATEGORIA[c]}</span>)}
        {n.mercados.map((m) => <span key={m} className="rounded-full bg-oro-claro px-3 py-1 text-xs font-semibold text-marino">{NOMBRE_MERCADO[m]}</span>)}
      </div>
      <button className="mt-2 text-sm font-semibold text-marino-3 underline decoration-oro decoration-2 underline-offset-2" onClick={() => setAbierta(!abierta)} aria-expanded={abierta}>
        {abierta ? 'Ocultar detalle' : 'Ver resumen, contexto y escenarios'}
      </button>
      {abierta && (
        <div className="mt-3 space-y-3 border-t border-linea pt-3 text-sm">
          <section>
            <h4 className="etiqueta">Resumen (extracto literal de la fuente)</h4>
            <p>{n.resumen || 'La fuente no incluye resumen en su canal RSS. Abre el enlace original para leer el texto completo.'}</p>
          </section>
          <dl className="grid gap-2 sm:grid-cols-2">
            <div><dt className="etiqueta">Fecha y hora</dt><dd>{horaMadrid(n.fecha)} · UTC {new Date(n.fecha).toISOString().slice(11, 16)}<br /><span className="text-xs text-texto-2">Según la fuente: {n.fechaOriginal}</span></dd></div>
            <div><dt className="etiqueta">Importancia estimada</dt><dd>{n.importancia[0].toUpperCase() + n.importancia.slice(1)}. {n.motivoImportancia}</dd></div>
            <div><dt className="etiqueta">Mercados afectados</dt><dd>{n.mercados.map((m) => NOMBRE_MERCADO[m]).join(', ')}</dd></div>
            <div><dt className="etiqueta">Activos potencialmente relacionados</dt><dd>{n.activos.join(', ')}<br /><span className="text-xs text-texto-2">Activos reales, no los del simulador. Relación estimada por reglas.</span></dd></div>
          </dl>
          <div className="rounded-lg border border-oro/50 bg-oro-claro/40 p-3">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-oro-oscuro">Guía educativa: {NOMBRE_CATEGORIA[g.categoria]}</p>
            <p className="text-xs text-texto-2">Explicación general para este tipo de noticia. No analiza esta noticia concreta, no predice precios y no es una recomendación.</p>
            <h4 className="etiqueta mt-2">Contexto</h4><p>{g.contexto}</p>
            <h4 className="etiqueta mt-2">Posibles escenarios (hipotéticos)</h4>
            <ul className="list-disc pl-5">{g.escenarios.map((e) => <li key={e}>{e}</li>)}</ul>
            <h4 className="etiqueta mt-2">Riesgos de interpretación</h4>
            <ul className="list-disc pl-5">{[...g.riesgos, ...g.comunes].map((e) => <li key={e}>{e}</li>)}</ul>
          </div>
          <a href={n.enlace} target="_blank" rel="noopener noreferrer" className="boton-primario">Abrir la fuente original ↗</a>
        </div>
      )}
    </article>
  );
}

function Noticias({ datos }: { datos: RespuestaNoticias }) {
  const [mercado, setMercado] = useState<Mercado | ''>('');
  const [cat, setCat] = useState<Categoria | ''>('');
  const [imp, setImp] = useState<Importancia | '' | 'am'>('am');
  const [estado, setEstado] = useState<'' | 'retrasada' | 'historica'>('');
  const [fuente, setFuente] = useState('');
  const [q, setQ] = useState('');
  const [max, setMax] = useState(30);
  const lista = datos.noticias.filter((n) =>
    (!mercado || n.mercados.includes(mercado)) && (!cat || n.categorias.includes(cat)) && (!imp || (imp === 'am' ? n.importancia !== 'baja' : n.importancia === imp))
    && (!estado || n.estado === estado) && (!fuente || n.fuente.id === fuente)
    && (!q || `${n.titular} ${n.resumen} ${n.fuente.nombre}`.toLowerCase().includes(q.toLowerCase())));
  const limpiar = () => { setMercado(''); setCat(''); setImp(''); setEstado(''); setFuente(''); setQ(''); };
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Mercado">
        <button className={mercado === '' ? 'chip-sel' : 'chip'} onClick={() => setMercado('')}>Todos los mercados</button>
        {(Object.keys(NOMBRE_MERCADO) as Mercado[]).map((m) => <button key={m} className={mercado === m ? 'chip-sel' : 'chip'} onClick={() => setMercado(m)}>{NOMBRE_MERCADO[m]}</button>)}
      </div>
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <label><span className="etiqueta">Tipo de noticia</span>
          <select className="campo" value={cat} onChange={(e) => setCat(e.target.value as Categoria | '')}><option value="">Todos</option>{(Object.keys(NOMBRE_CATEGORIA) as Categoria[]).map((c) => <option key={c} value={c}>{NOMBRE_CATEGORIA[c]}</option>)}</select></label>
        <label><span className="etiqueta">Importancia</span>
          <select className="campo" value={imp} onChange={(e) => setImp(e.target.value as Importancia | '' | 'am')}><option value="am">Alta y media</option><option value="">Todas</option><option value="alta">Alta</option><option value="media">Media</option><option value="baja">Baja</option></select></label>
        <label><span className="etiqueta">Estado</span>
          <select className="campo" value={estado} onChange={(e) => setEstado(e.target.value as typeof estado)}><option value="">Todos</option><option value="retrasada">Retrasada (últimas 48 h)</option><option value="historica">Histórica</option></select></label>
        <label><span className="etiqueta">Fuente</span>
          <select className="campo" value={fuente} onChange={(e) => setFuente(e.target.value)}><option value="">Todas</option>{FUENTES_NOTICIAS.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}</select></label>
        <label><span className="etiqueta">Buscar</span><input className="campo" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Palabra clave" /></label>
      </div>
      <p className="mb-3 text-xs text-texto-2" data-testid="contador">{lista.length} noticias de {datos.noticias.length} · Actualizado {horaMadrid(datos.generado)} · Se consulta cada {datos.cadaMinutos} minutos.</p>
      {lista.length === 0 ? (
        <div className="tarjeta text-sm">No hay noticias con estos filtros. <button className="enlace" onClick={limpiar}>Quitar filtros</button></div>
      ) : (
        <div className="grid items-start gap-3 lg:grid-cols-2">{lista.slice(0, max).map((n) => <TarjetaNoticia key={n.id} n={n} />)}</div>
      )}
      {lista.length > max && <div className="mt-4 text-center"><button className="boton" onClick={() => setMax(max + 30)}>Ver más noticias</button></div>}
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

function Alertas({ noticias, calendario, al }: { noticias: Noticia[]; calendario: Evento[]; al: ReturnType<typeof useAlertas> }) {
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
        <p className="mt-2 text-xs text-texto-2">Tus preferencias se guardan solo en este navegador. Las alertas funcionan mientras tengas FintradeX abierto: el radar se actualiza cada 10 minutos.</p>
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
            : <div className="grid gap-3">{nuevas.slice(0, 20).map((n) => <TarjetaNoticia key={n.id} n={n} />)}</div>}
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
              <td className="text-xs">{!e ? '—' : e.ok ? <span className="text-sube">Funciona · {e.elementos} elementos</span> : <span className="text-baja">No disponible: {e.error}</span>}</td>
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
      <p className="mb-3 text-sm text-texto-2">El radar solo usa fuentes oficiales y gratuitas. Cada noticia enlaza al documento original. Si una fuente falla, el radar lo indica aquí y sigue con las demás: nunca rellena huecos con noticias inventadas.</p>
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

export default function Radar() {
  const [p, setP] = useState<Pestana>('noticias');
  const n = usarDatos<RespuestaNoticias>('radar/noticias', 600_000);
  const c = usarDatos<RespuestaCalendario>('radar/calendario', 1_800_000);
  const al = useAlertas(n.datos?.generado);
  const avisadas = useRef(new Set<string>());
  const noticias = useMemo(() => n.datos?.noticias ?? [], [n.datos]);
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
    <div>
      <Titulo sub="Noticias económicas y financieras de bancos centrales, organismos de estadística, reguladores y empresas cotizadas, con su calendario. Para aprender qué mueve los mercados.">Radar de noticias</Titulo>
      <div className="mb-4 rounded-xl bg-marino p-4 text-sm text-white">
        <p><strong className="text-oro">Noticias reales de fuentes oficiales.</strong> No es información en directo: el radar consulta las fuentes cada 10 minutos. Las horas se muestran en hora de Madrid. La importancia, los mercados y los activos relacionados se estiman con reglas automáticas. Nada de lo que ves es una recomendación de inversión.</p>
        <p className="mt-1 text-xs text-white/70">Estados: <strong>Retrasada</strong> = publicada en las últimas 48 h · <strong>Histórica</strong> = más antigua · <strong>Simulada</strong> = el radar nunca muestra noticias simuladas (solo los precios del simulador lo son) · <strong>En directo</strong> = no disponible.</p>
      </div>
      <Pestanas<Pestana> valor={p} cambiar={setP} opciones={[
        ['noticias', 'Noticias'], ['calendario', 'Calendario económico'],
        ['alertas', <span key="a">Alertas{nuevas > 0 && <span className="ml-1 rounded-full bg-oro px-1.5 text-xs text-marino">{nuevas}</span>}</span>], ['real', 'Mercado real (TradingView)'], ['fuentes', 'Fuentes y costes'],
      ]} />
      {p === 'noticias' && (n.error ? <Aviso tipo="error">{n.error}</Aviso> : !n.datos ? <Cargando texto="Consultando las fuentes oficiales…" /> : <Noticias datos={n.datos} />)}
      {p === 'calendario' && (c.error ? <Aviso tipo="error">{c.error}</Aviso> : !c.datos ? <Cargando texto="Consultando los calendarios oficiales…" /> : <Calendario datos={c.datos} />)}
      {p === 'alertas' && (!n.datos || !al.listo ? <Cargando /> : <Alertas noticias={noticias} calendario={c.datos?.eventos ?? []} al={al} />)}
      {p === 'real' && <RealTV />}
      {p === 'fuentes' && <Fuentes n={n.datos} c={c.datos} />}
    </div>
  );
}
