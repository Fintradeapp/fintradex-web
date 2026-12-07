// API de FintradeX. Todas las operaciones con dinero virtual se validan aquí y en la base de datos.
import { INSTRUMENTOS, MAPA } from '@/lib/catalogo';
import { cotizacion, velas, RANGOS, HORARIO_TEXTO, proximaApertura, type IdRango } from '@/lib/mercado';
import { rpc, usuarioDeToken, borrarUsuario, ErrorApp, configurado } from '@/lib/servidor/db';
import { procesarUsuario, procesarTodos, preciosCartera, valorCartera, type Cartera, type Posicion } from '@/lib/servidor/proceso';
import { VERSION_LEGAL } from '@/lib/legal';
import { consultarIA, iaDisponible } from '@/lib/servidor/ia';
import { resumenIA } from '@/lib/findix';

type Ctx = { req: Request; url: URL; partes: string[]; uid: string | null; email: string | null; meta: Record<string, unknown> };
type Manejador = (c: Ctx) => Promise<unknown>;

const json = (d: unknown, estado = 200) => Response.json(d, { status: estado, headers: { 'Cache-Control': 'no-store' } });
async function cuerpo<T = Record<string, unknown>>(req: Request): Promise<T> {
  try { return (await req.json()) as T; } catch { throw new ErrorApp('json', 'Petición no válida.'); }
}
const num = (v: unknown, nombre: string, opcional = false): number | null => {
  if (v === null || v === undefined || v === '') { if (opcional) return null; throw new ErrorApp('param', `Falta ${nombre}.`); }
  const n = Number(v);
  if (!Number.isFinite(n)) throw new ErrorApp('param', `${nombre} no es un número válido.`);
  return n;
};
function requiere(c: Ctx): string {
  if (!c.uid) throw new ErrorApp('sesion', 'Tienes que abrir una sesión para hacer esto.', 401);
  return c.uid;
}
async function cartera(uid: string, c: Ctx): Promise<Cartera> {
  let k = await procesarUsuario(uid);
  if (!k.perfil || !k.cuenta) {
    // primer acceso tras confirmar el email: crear perfil y cuenta con los datos del registro
    const m = c.meta;
    const cons = Array.isArray(m.consentimientos) ? m.consentimientos : [];
    await rpc('fx_iniciar', { p_uid: uid, p_usuario: String(m.usuario ?? ''), p_nombre: String(m.nombre ?? ''), p_pais: String(m.pais ?? ''), p_consentimientos: cons });
    k = await procesarUsuario(uid);
  }
  return k;
}
function cotiz(sim: string) {
  const ins = MAPA[sim];
  if (!ins) throw new ErrorApp('instrumento', 'Instrumento desconocido.', 404);
  return cotizacion(sim);
}

const R: Record<string, Partial<Record<'GET' | 'POST' | 'PATCH' | 'DELETE', Manejador>>> = {
  // ---------- Mercado (público) ----------
  'mercado/instrumentos': {
    GET: async () => ({
      origen: 'Precios SIMULADOS por FintradeX. No son cotizaciones reales.',
      instrumentos: INSTRUMENTOS.map((i) => ({ ...i, base: undefined, vol: undefined, horario: HORARIO_TEXTO[i.sesion], cotizacion: cotizacion(i.simbolo) })),
    }),
  },
  'mercado/cotizaciones': {
    GET: async ({ url }) => ({ cotizaciones: (url.searchParams.get('s') ?? '').split(',').filter((s) => MAPA[s]).slice(0, 100).map((s) => cotizacion(s)) }),
  },
  'mercado/velas': {
    GET: async ({ url }) => {
      const s = url.searchParams.get('s') ?? '';
      const r = (url.searchParams.get('r') ?? '1M') as IdRango;
      cotiz(s);
      if (!RANGOS.some((x) => x.id === r)) throw new ErrorApp('rango', 'Rango no válido.');
      const ins = MAPA[s];
      const ap = proximaApertura(ins, Date.now());
      return { simbolo: s, rango: r, velas: velas(s, r), cotizacion: cotizacion(s), horario: HORARIO_TEXTO[ins.sesion], proxima_apertura: ap, origen: 'simulado' };
    },
  },
  estado: { GET: async () => ({ base_datos: configurado(), legal: VERSION_LEGAL }) },

  // ---------- Usuario ----------
  'usuario-libre': {
    GET: async ({ url }) => {
      const u = url.searchParams.get('u') ?? '';
      if (!/^[A-Za-z0-9_]{5,64}$/.test(u)) return { libre: false, motivo: 'Entre 5 y 64 caracteres: letras, números y _ (sin espacios ni símbolos).' };
      return { libre: await rpc<boolean>('fx_usuario_libre', { p_usuario: u }) };
    },
  },
  yo: {
    GET: async (c) => {
      const uid = requiere(c);
      const k = await cartera(uid, c);
      const precios = preciosCartera(k);
      const estado = await rpc('fx_estado', { p_uid: uid, p_precios: precios });
      const simbolos = [...new Set([...k.posiciones.map((p) => p.simbolo), ...k.pendientes.map((o) => o.simbolo), ...k.seguimiento])];
      return { email: c.email, ...k, estado, cotizaciones: Object.fromEntries(simbolos.map((s) => [s, cotizacion(s)])) };
    },
  },

  'yo/iniciar': {
    POST: async (c) => {
      const uid = requiere(c);
      const b = await cuerpo(c.req);
      if (b.edad_14 !== true || b.terminos !== true) throw new ErrorApp('consentimiento', 'Debes confirmar que tienes al menos 14 años y aceptar las condiciones y la política de privacidad.');
      const cons = [
        { tipo: 'edad_14', version: VERSION_LEGAL, aceptado: true },
        { tipo: 'terminos', version: VERSION_LEGAL, aceptado: true },
        { tipo: 'privacidad', version: VERSION_LEGAL, aceptado: true },
        { tipo: 'comunicaciones', version: VERSION_LEGAL, aceptado: b.comunicaciones === true },
      ];
      return { perfil: await rpc('fx_iniciar', { p_uid: uid, p_usuario: String(b.usuario ?? ''), p_nombre: String(b.nombre ?? ''), p_pais: String(b.pais ?? ''), p_consentimientos: cons }) };
    },
  },

  // ---------- Órdenes ----------
  ordenes: {
    POST: async (c) => {
      const uid = requiere(c);
      const b = await cuerpo(c.req);
      const sim = String(b.simbolo ?? '');
      const q = cotiz(sim);
      const k = await cartera(uid, c);
      const sentido = b.sentido === 'venta' ? 'venta' : 'compra';
      const precio = sentido === 'compra' ? q.ask : q.bid;
      const tipo = b.tipo === 'condicional' ? 'condicional' : 'mercado';
      const r = await rpc<{ estado: string; motivo: string | null; id: number }>('fx_orden', {
        p_uid: uid, p_simbolo: sim, p_producto: b.producto === 'cfd' ? 'cfd' : 'contado', p_sentido: sentido,
        p_cantidad: num(b.cantidad, 'la cantidad'), p_tipo: tipo,
        p_condicion: tipo === 'condicional' ? b.condicion : null, p_precio_condicion: num(b.precio_condicion, 'el precio de la condición', tipo !== 'condicional'),
        p_precio_cancelar: num(b.precio_cancelar, 'el precio de cancelación', true), p_fecha_limite: b.fecha_limite || null,
        p_stop_loss: num(b.stop_loss, 'el stop loss', true), p_stop_profit: num(b.stop_profit, 'el stop profit', true), p_nota: b.nota ?? null,
        p_ejecutar_ya: q.abierto, p_precio: precio, p_cambio: q.cambio, p_precios: preciosCartera(k, [sim]),
      });
      const mensaje = r.estado === 'ejecutada' ? `Orden ejecutada a ${precio}.`
        : r.estado === 'pendiente' ? (tipo === 'mercado' ? 'El mercado está cerrado: la orden se ejecutará a la apertura.' : 'Orden condicional en cola: se ejecutará cuando se cumpla la condición.')
        : r.motivo ?? r.estado;
      return { orden: r, mensaje };
    },
    DELETE: async (c) => {
      const uid = requiere(c);
      return { orden: await rpc('fx_cancelar', { p_uid: uid, p_orden_id: num(c.url.searchParams.get('id'), 'la orden'), p_estado: 'cancelada_usuario', p_motivo: 'Esta operación fue cancelada por ti.' }) };
    },
  },
  'posiciones/cerrar': {
    POST: async (c) => {
      const uid = requiere(c);
      const b = await cuerpo(c.req);
      const k = await cartera(uid, c);
      const p = k.posiciones.find((x) => x.id === Number(b.id));
      if (!p) throw new ErrorApp('posicion', 'La posición ya no existe.', 404);
      const q = cotiz(p.simbolo);
      const r = await rpc<{ estado: string; motivo: string | null }>('fx_cerrar', {
        p_uid: uid, p_posicion_id: p.id, p_cantidad: num(b.cantidad, 'la cantidad', true),
        p_precio: q.abierto ? (p.lado === 'largo' ? q.bid : q.ask) : null, p_cambio: q.cambio, p_motivo: 'manual', p_precios: preciosCartera(k),
      });
      return { orden: r, mensaje: r.estado === 'ejecutada' ? 'Posición cerrada.' : r.estado === 'pendiente' ? 'Mercado cerrado: el cierre se ejecutará a la apertura.' : r.motivo };
    },
  },
  'posiciones/stops': {
    POST: async (c) => {
      const uid = requiere(c);
      const b = await cuerpo(c.req);
      const k = await cartera(uid, c);
      const p = k.posiciones.find((x) => x.id === Number(b.id));
      if (!p) throw new ErrorApp('posicion', 'La posición ya no existe.', 404);
      const q = cotiz(p.simbolo);
      return { posicion: await rpc('fx_stops', { p_uid: uid, p_posicion_id: p.id, p_stop_loss: num(b.stop_loss, 'el stop loss', true), p_stop_profit: num(b.stop_profit, 'el stop profit', true), p_precio: p.lado === 'largo' ? q.bid : q.ask }) };
    },
  },
  historial: {
    GET: async (c) => {
      const uid = requiere(c);
      await cartera(uid, c);
      return rpc('fx_historial', { p_uid: uid, p_limite: Math.min(500, Number(c.url.searchParams.get('n') ?? 200)), p_desde: Number(c.url.searchParams.get('desde') ?? 0) });
    },
  },
  evolucion: { GET: async (c) => ({ puntos: await rpc('fx_evolucion', { p_uid: requiere(c) }) }) },

  // ---------- Cuenta ----------
  'cuenta/capital': {
    POST: async (c) => {
      const uid = requiere(c);
      const b = await cuerpo(c.req);
      return { cuenta: await rpc('fx_anadir_capital', { p_uid: uid, p_importe: num(b.importe, 'el importe') }) };
    },
  },
  'cuenta/reset': { POST: async (c) => ({ cuenta: await rpc('fx_resetear', { p_uid: requiere(c) }) }) },
  'cuenta/perfil': {
    PATCH: async (c) => {
      const uid = requiere(c);
      const b = await cuerpo(c.req);
      const permitido = ['nombre', 'pais', 'bio', 'privacidad_ops', 'retraso_horas', 'emails_avisos', 'comunicaciones'];
      const p = Object.fromEntries(Object.entries(b).filter(([k]) => permitido.includes(k)));
      if (p.privacidad_ops && !['todos', 'contactos', 'nadie'].includes(String(p.privacidad_ops))) throw new ErrorApp('param', 'Privacidad no válida.');
      if (p.retraso_horas !== undefined) { const h = Number(p.retraso_horas); if (!Number.isInteger(h) || h < 0 || h > 168) throw new ErrorApp('param', 'El retraso debe estar entre 0 y 168 horas.'); }
      if (typeof p.bio === 'string' && p.bio.length > 280) throw new ErrorApp('param', 'La presentación admite 280 caracteres.');
      if (typeof p.nombre === 'string' && p.nombre.length > 64) throw new ErrorApp('param', 'El nombre admite 64 caracteres.');
      return { perfil: await rpc('fx_actualizar_perfil', { p_uid: uid, p }) };
    },
  },
  'cuenta/exportar': { GET: async (c) => ({ email: c.email, ...(await rpc<object>('fx_exportar', { p_uid: requiere(c) })) }) },
  cuenta: {
    DELETE: async (c) => {
      const uid = requiere(c);
      const b = await cuerpo<{ confirmar?: string }>(c.req);
      if (b.confirmar !== 'ELIMINAR') throw new ErrorApp('confirmar', 'Escribe ELIMINAR para confirmar.');
      await borrarUsuario(uid);
      return { ok: true };
    },
  },

  // ---------- Retos ----------
  retos: {
    GET: async (c) => ({ retos: await rpc('fx_mis_retos', { p_uid: requiere(c) }) }),
    POST: async (c) => {
      const uid = requiere(c);
      await cartera(uid, c);
      const b = await cuerpo(c.req);
      return { reto: await rpc('fx_crear_reto', { p_uid: uid, p_nombre: b.nombre, p_inicio: b.inicio, p_fin: b.fin }) };
    },
  },
  'retos/:codigo': {
    GET: async (c) => {
      const d = await rpc<{ reto: { inicio: string; fin: string; creador: string }; creador: string; participantes: (Posicion[] | Record<string, unknown>)[] } | null>('fx_reto', { p_codigo: c.partes[1] });
      if (!d) throw new ErrorApp('reto', 'El reto no existe.', 404);
      const ahora = Date.now(), ini = new Date(d.reto.inicio).getTime(), fin = new Date(d.reto.fin).getTime();
      const estado = ahora < ini ? 'no_empezado' : ahora < fin ? 'activo' : 'concluido';
      const filas = (d.participantes as Record<string, unknown>[]).map((p) => {
        const base = p.balance_inicial == null ? null : Number(p.balance_inicial);
        const valor = estado === 'concluido' && p.valor_final != null ? Number(p.valor_final) : valorCartera(Number(p.efectivo), p.posiciones as Posicion[]);
        const ajuste = (Number(p.comisiones) - Number(p.comisiones_inicio ?? p.comisiones)) - (Number(p.depositos) - Number(p.depositos_inicio ?? p.depositos));
        const rent = base ? ((valor + ajuste) / base - 1) * 100 : null;
        return { usuario: p.usuario, unido: p.unido, rentabilidad: rent === null ? null : Math.round(rent * 100) / 100, yo: p.user_id === c.uid };
      }).sort((a, b) => (b.rentabilidad ?? -1e9) - (a.rentabilidad ?? -1e9));
      const participo = (d.participantes as Record<string, unknown>[]).some((p) => p.user_id === c.uid);
      return { reto: { ...d.reto, creador: d.creador, codigo: participo ? (d.reto as Record<string, unknown>).codigo : undefined }, estado, participo, ranking: filas };
    },
  },
  'retos/:codigo/unirse': {
    POST: async (c) => {
      const uid = requiere(c);
      const k = await cartera(uid, c);
      const est = await rpc<{ valor: number }>('fx_estado', { p_uid: uid, p_precios: preciosCartera(k) });
      return { reto: await rpc('fx_unirse_reto', { p_uid: uid, p_codigo: c.partes[1], p_valor: est.valor }) };
    },
  },
  'retos/:codigo/salir': {
    POST: async (c) => {
      const uid = requiere(c);
      const d = await rpc<{ reto: { id: number } } | null>('fx_reto', { p_codigo: c.partes[1] });
      if (!d) throw new ErrorApp('reto', 'El reto no existe.', 404);
      await rpc('fx_salir_reto', { p_uid: uid, p_reto_id: d.reto.id });
      return { ok: true };
    },
  },
  'retos/:codigo/invitar': {
    POST: async (c) => {
      const uid = requiere(c);
      const b = await cuerpo<{ usuario?: string }>(c.req);
      const contactos = await rpc<{ usuario: string }[]>('fx_contactos', { p_uid: uid });
      if (!contactos.some((x) => x.usuario.toLowerCase() === String(b.usuario ?? '').toLowerCase())) throw new ErrorApp('contacto', 'Solo puedes invitar a tus contactos. A otras personas, envíales el enlace del reto.');
      const d = await rpc<{ reto: { nombre: string } } | null>('fx_reto', { p_codigo: c.partes[1] });
      if (!d) throw new ErrorApp('reto', 'El reto no existe.', 404);
      const perfil = await rpc<{ id: string } | null>('fx_perfil_id', { p_usuario: b.usuario });
      const yo = (await rpc<Cartera>('fx_cartera', { p_uid: uid })).perfil as { usuario: string };
      if (perfil) await rpc('fx_notificar', { p_uid: perfil.id, p_texto: `${yo.usuario} te invita al reto «${d.reto.nombre}».`, p_enlace: `/retos/${c.partes[1]}` });
      return { ok: true };
    },
  },
  ranking: { GET: async () => ({ ranking: await rpc('fx_ranking', { p_limite: 100 }) }) },

  // ---------- Comunidad ----------
  inversores: { GET: async (c) => ({ inversores: await rpc('fx_inversores', { p_busqueda: c.url.searchParams.get('q') || null, p_limite: 100 }) }) },
  'inversores/:usuario': {
    GET: async (c) => {
      const d = await rpc('fx_perfil_publico', { p_usuario: c.partes[1], p_lector: c.uid });
      if (!d) throw new ErrorApp('usuario', 'Ese inversor no existe.', 404);
      return d;
    },
  },
  contactos: {
    GET: async (c) => ({ contactos: await rpc('fx_contactos', { p_uid: requiere(c) }) }),
    POST: async (c) => { const b = await cuerpo(c.req); await rpc('fx_anadir_contacto', { p_uid: requiere(c), p_usuario: b.usuario }); return { ok: true }; },
    DELETE: async (c) => { await rpc('fx_quitar_contacto', { p_uid: requiere(c), p_usuario: c.url.searchParams.get('usuario') }); return { ok: true }; },
  },
  muro: { GET: async (c) => ({ muro: await rpc('fx_muro', { p_uid: requiere(c), p_limite: 100 }) }) },
  foros: {
    GET: async (c) => {
      const s = c.url.searchParams.get('s');
      if (s) cotiz(s);
      return { mensajes: await rpc('fx_mensajes', { p_simbolo: s || null, p_limite: s ? 200 : 60 }) };
    },
    POST: async (c) => {
      const uid = requiere(c);
      await cartera(uid, c);
      const b = await cuerpo(c.req);
      cotiz(String(b.simbolo ?? ''));
      return { mensaje: await rpc('fx_publicar', { p_uid: uid, p_simbolo: b.simbolo, p_texto: b.texto, p_padre: num(b.padre_id, 'el mensaje', true) }) };
    },
  },
  'foros/:id': {
    PATCH: async (c) => { const b = await cuerpo(c.req); await rpc('fx_editar_mensaje', { p_uid: requiere(c), p_id: Number(c.partes[1]), p_texto: b.texto }); return { ok: true }; },
    DELETE: async (c) => { await rpc('fx_borrar_mensaje', { p_uid: requiere(c), p_id: Number(c.partes[1]) }); return { ok: true }; },
  },
  'foros/:id/denunciar': {
    POST: async (c) => { const b = await cuerpo(c.req); return { oculto: await rpc('fx_denunciar', { p_uid: requiere(c), p_id: Number(c.partes[1]), p_motivo: b.motivo }) }; },
  },
  seguimiento: {
    POST: async (c) => {
      const uid = requiere(c);
      await cartera(uid, c);
      const b = await cuerpo(c.req);
      cotiz(String(b.simbolo ?? ''));
      await rpc('fx_seguir', { p_uid: uid, p_simbolo: b.simbolo, p_seguir: Boolean(b.seguir) });
      return { ok: true };
    },
  },
  notificaciones: {
    GET: async (c) => ({ notificaciones: await rpc('fx_notificaciones', { p_uid: requiere(c) }) }),
    POST: async (c) => { await rpc('fx_leer_notificaciones', { p_uid: requiere(c) }); return { ok: true }; },
  },
  diario: {
    GET: async (c) => ({ diario: await rpc('fx_diario', { p_uid: requiere(c) }) }),
    POST: async (c) => {
      const uid = requiere(c);
      await cartera(uid, c);
      const b = await cuerpo(c.req);
      return { entrada: await rpc('fx_diario_nuevo', { p_uid: uid, p_texto: b.texto, p_emocion: b.emocion ?? null, p_operacion: num(b.operacion_id, 'la operación', true) }) };
    },
    DELETE: async (c) => { await rpc('fx_diario_borrar', { p_uid: requiere(c), p_id: num(c.url.searchParams.get('id'), 'la entrada') }); return { ok: true }; },
  },

  ia: {
    GET: async () => ({ disponible: iaDisponible() }),
    POST: async (c) => {
      const uid = requiere(c);
      const b = await cuerpo<{ accion?: string; consentir?: boolean }>(c.req);
      if (b.consentir !== true) throw new ErrorApp('consentimiento', 'Debes aceptar el envío del resumen de tu cuenta virtual a la IA.');
      const k = await cartera(uid, c);
      const estado = await rpc('fx_estado', { p_uid: uid, p_precios: preciosCartera(k) });
      const h = await rpc<{ operaciones: any[]; ordenes: any[] }>('fx_historial', { p_uid: uid, p_limite: 500, p_desde: 0 });
      const ev = await rpc<{ valor: number }[]>('fx_evolucion', { p_uid: uid });
      await rpc('fx_consentir', { p_uid: uid, p_tipo: 'ia_avanzada', p_version: VERSION_LEGAL, p_aceptado: true });
      return consultarIA(uid, String(b.accion), resumenIA({ estado, posiciones: k.posiciones, operaciones: h.operaciones, ordenes: h.ordenes, curva: ev.map((x) => Number(x.valor)), diario: 0 }));
    },
  },

  // ---------- Proceso programado ----------
  cron: {
    GET: async ({ req }) => {
      const clave = process.env.CRON_SECRET;
      if (!clave || req.headers.get('authorization') !== `Bearer ${clave}`) throw new ErrorApp('cron', 'No autorizado.', 401);
      return procesarTodos();
    },
  },
};

function buscar(partes: string[]): [Partial<Record<string, Manejador>>, string[]] | null {
  const exacta = R[partes.join('/')];
  if (exacta) return [exacta, partes];
  for (const [patron, m] of Object.entries(R)) {
    const p = patron.split('/');
    if (p.length === partes.length && p.every((x, i) => x.startsWith(':') || x === partes[i])) return [m, partes];
  }
  return null;
}

async function atender(req: Request, ctx: { params: Promise<{ ruta: string[] }> }) {
  try {
    const { ruta } = await ctx.params;
    const r = buscar(ruta.map(decodeURIComponent));
    if (!r) return json({ error: 'No encontrado.' }, 404);
    const m = r[0][req.method];
    if (!m) return json({ error: 'Método no permitido.' }, 405);
    const token = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? null;
    const u = ruta[0] === 'cron' ? null : await usuarioDeToken(token);
    return json(await m({ req, url: new URL(req.url), partes: r[1], uid: u?.id ?? null, email: u?.email ?? null, meta: u?.meta ?? {} }));
  } catch (e) {
    if (e instanceof ErrorApp) return json({ error: e.message, codigo: e.codigo }, e.estado);
    console.error(e);
    return json({ error: 'Se ha producido un error. Por favor, reinténtalo más tarde.' }, 500);
  }
}

export { atender as GET, atender as POST, atender as PATCH, atender as DELETE };
