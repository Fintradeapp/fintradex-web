// API de FintradeX. Todas las operaciones con dinero virtual se validan aquí y en la base de datos.
import { actualizarRadar } from '@/lib/servidor/radar';
import { INSTRUMENTOS, MAPA, type DivisaCuenta } from '@/lib/catalogo';
import { RANGOS, HORARIO_TEXTO, proximaApertura, type Cotizacion, type IdRango } from '@/lib/mercado';
import { rpc, usuarioDeToken, borrarUsuario, ErrorApp, configurado } from '@/lib/servidor/db';
import { procesarUsuario, procesarTodos, preciosCartera, valorCartera, divisaDe, type Cartera, type Posicion } from '@/lib/servidor/proceso';
import { cambioCuenta, cotizaciones, cotizar, velasDe, ORIGENES } from '@/lib/servidor/precios';
import { VERSION_LEGAL } from '@/lib/legal';
import { consultarIA, iaDisponible } from '@/lib/servidor/ia';
import { resumenIA } from '@/lib/findix';
import { nuevaClave, hashClave } from '@/lib/servidor/mcp';
import { esLibro, exigirAccesoMateriales, indice, materialesConAcceso } from '@/lib/servidor/contenido';
import { esMuestra, VERSION_LISTA } from '@/lib/materiales';
import { createHash } from 'node:crypto';

type Ctx = { req: Request; url: URL; partes: string[]; uid: string | null; email: string | null; meta: Record<string, unknown>; cuenta: string | null };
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
/**
 * Cuenta sobre la que se opera: la principal (el id del usuario) o, si el navegador envía la cabecera
 * X-Cuenta, la cartera de un reto, siempre que sea de este usuario.
 */
async function cuentaActiva(c: Ctx, uid: string): Promise<string> {
  const x = c.cuenta;
  if (!x || x === uid) return uid;
  if (!/^[0-9a-f-]{36}$/i.test(x)) throw new ErrorApp('cuenta', 'Cartera no válida.');
  await rpc('fx_cuenta_de', { p_uid: uid, p_cuenta: x });
  return x;
}
async function cartera(uid: string, c: Ctx, id = uid): Promise<Cartera> {
  if (id !== uid) return procesarUsuario(id);
  let k = await procesarUsuario(uid);
  if (!k.perfil || !k.cuenta) {
    // primer acceso tras confirmar el email: crear perfil y cuenta con los datos del registro
    const m = c.meta;
    const cons = Array.isArray(m.consentimientos) ? m.consentimientos : [];
    await rpc('fx_iniciar', { p_uid: uid, p_usuario: String(m.usuario ?? ''), p_nombre: String(m.nombre ?? ''), p_pais: String(m.pais ?? ''), p_consentimientos: cons, p_capital: Number(m.capital) || null, p_divisa: m.divisa === 'USD' ? 'USD' : m.divisa === 'EUR' ? 'EUR' : null });
    k = await procesarUsuario(uid);
  }
  return k;
}
function existe(sim: string) {
  if (!MAPA[sim]) throw new ErrorApp('instrumento', 'Instrumento desconocido.', 404);
  return MAPA[sim];
}
async function cotiz(sim: string): Promise<Cotizacion> {
  const ins = existe(sim);
  const q = await cotizar(sim);
  if (!q) throw new ErrorApp('sin_precio', `El precio real de ${ins.nombre} no está disponible ahora mismo (la fuente no responde). Inténtalo en unos minutos.`, 503);
  return q;
}
/** Mensaje para una orden que queda en cola. */
function enCola(sim: string, tipo: string) {
  const f = MAPA[sim].fuente;
  if (f === 'bce') return 'Orden en cola: se ejecutará con el próximo cambio de referencia que publique el BCE (días hábiles, hacia las 16:00, hora central europea).';
  return tipo === 'mercado' ? 'El mercado está cerrado: la orden se ejecutará a la apertura.' : 'Mercado cerrado: el cierre se ejecutará a la apertura.';
}

const R: Record<string, Partial<Record<'GET' | 'POST' | 'PATCH' | 'DELETE', Manejador>>> = {
  // ---------- Mercado (público) ----------
  'mercado/instrumentos': {
    GET: async () => {
      const qs = await cotizaciones(INSTRUMENTOS.map((i) => i.simbolo));
      return {
        origen: 'Cada precio indica su procedencia: simulado por FintradeX o real (cambio de referencia del BCE, cierre diario).',
        origenes: ORIGENES,
        instrumentos: INSTRUMENTOS.filter((i) => qs[i.simbolo]).map((i) => ({ ...i, base: undefined, vol: undefined, idFuente: undefined, horario: HORARIO_TEXTO[i.sesion], cotizacion: qs[i.simbolo] })),
        sin_precio: INSTRUMENTOS.filter((i) => !qs[i.simbolo]).map((i) => i.simbolo),
      };
    },
  },
  'mercado/cotizaciones': {
    GET: async ({ url }) => ({ cotizaciones: Object.values(await cotizaciones((url.searchParams.get('s') ?? '').split(',').filter((s) => MAPA[s]).slice(0, 100))) }),
  },
  'mercado/velas': {
    GET: async ({ url }) => {
      const s = url.searchParams.get('s') ?? '';
      const r = (url.searchParams.get('r') ?? '1M') as IdRango;
      const q = await cotiz(s);
      if (!RANGOS.some((x) => x.id === r)) throw new ErrorApp('rango', 'Rango no válido.');
      const ins = MAPA[s];
      const ap = ins.fuente === 'simulado' ? proximaApertura(ins, Date.now()) : null;
      const v = await velasDe(s, r).catch(() => { throw new ErrorApp('sin_precio', 'El historial de precios reales no está disponible ahora mismo. Inténtalo en unos minutos.', 503); });
      return { simbolo: s, rango: r, velas: v.velas, nota: v.nota, cotizacion: q, horario: HORARIO_TEXTO[ins.sesion], proxima_apertura: ap, origen: q.origen, fuente: q.fuente };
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
      const id = await cuentaActiva(c, uid);
      const k = await cartera(uid, c, id);
      const precios = await preciosCartera(k);
      const estado = await rpc('fx_estado', { p_uid: id, p_precios: precios });
      const simbolos = [...k.posiciones.map((p) => p.simbolo), ...k.pendientes.map((o) => o.simbolo), ...k.seguimiento];
      const carteras = id === uid && !k.perfil ? [] : await rpc('fx_carteras', { p_uid: uid });
      return { email: c.email, ...k, divisa: divisaDe(k), cuenta_activa: id, principal: id === uid, carteras, estado, cotizaciones: await cotizaciones(simbolos) };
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
      return { perfil: await rpc('fx_iniciar', { p_uid: uid, p_usuario: String(b.usuario ?? ''), p_nombre: String(b.nombre ?? ''), p_pais: String(b.pais ?? ''), p_consentimientos: cons, p_capital: Number(b.capital) || null, p_divisa: b.divisa === 'USD' || b.divisa === 'EUR' ? b.divisa : null }) };
    },
  },

  // ---------- Órdenes ----------
  ordenes: {
    POST: async (c) => {
      const uid = requiere(c);
      const b = await cuerpo(c.req);
      const sim = String(b.simbolo ?? '');
      const q = await cotiz(sim);
      const id = await cuentaActiva(c, uid);
      const k = await cartera(uid, c, id);
      const cambio = cambioCuenta(q, divisaDe(k));
      const sentido = b.sentido === 'venta' ? 'venta' : 'compra';
      const precio = sentido === 'compra' ? q.ask : q.bid;
      const tipo = b.tipo === 'condicional' ? 'condicional' : 'mercado';
      const r = await rpc<{ estado: string; motivo: string | null; id: number }>('fx_orden', {
        p_uid: id, p_simbolo: sim, p_producto: b.producto === 'cfd' ? 'cfd' : 'contado', p_sentido: sentido,
        p_cantidad: num(b.cantidad, 'la cantidad'), p_tipo: tipo,
        p_condicion: tipo === 'condicional' ? b.condicion : null, p_precio_condicion: num(b.precio_condicion, 'el precio de la condición', tipo !== 'condicional'),
        p_precio_cancelar: num(b.precio_cancelar, 'el precio de cancelación', true), p_fecha_limite: b.fecha_limite || null,
        p_stop_loss: num(b.stop_loss, 'el stop loss', true), p_stop_profit: num(b.stop_profit, 'el stop profit', true), p_nota: b.nota ?? null,
        p_ejecutar_ya: q.abierto, p_precio: precio, p_cambio: cambio, p_precios: await preciosCartera(k, [sim]),
      });
      const mensaje = r.estado === 'ejecutada' ? `Orden ejecutada a ${precio}.`
        : r.estado === 'pendiente' ? (tipo === 'mercado' ? enCola(sim, 'mercado') : 'Orden condicional en cola: se ejecutará cuando se cumpla la condición.')
        : r.motivo ?? r.estado;
      return { orden: r, mensaje };
    },
    DELETE: async (c) => {
      const uid = requiere(c);
      return { orden: await rpc('fx_cancelar', { p_uid: await cuentaActiva(c, uid), p_orden_id: num(c.url.searchParams.get('id'), 'la orden'), p_estado: 'cancelada_usuario', p_motivo: 'Esta operación fue cancelada por ti.' }) };
    },
  },
  'posiciones/cerrar': {
    POST: async (c) => {
      const uid = requiere(c);
      const b = await cuerpo(c.req);
      const id = await cuentaActiva(c, uid);
      const k = await cartera(uid, c, id);
      const p = k.posiciones.find((x) => x.id === Number(b.id));
      if (!p) throw new ErrorApp('posicion', 'La posición ya no existe.', 404);
      const q = await cotiz(p.simbolo);
      const r = await rpc<{ estado: string; motivo: string | null }>('fx_cerrar', {
        p_uid: id, p_posicion_id: p.id, p_cantidad: num(b.cantidad, 'la cantidad', true),
        p_precio: q.abierto ? (p.lado === 'largo' ? q.bid : q.ask) : null, p_cambio: cambioCuenta(q, divisaDe(k)), p_motivo: 'manual', p_precios: await preciosCartera(k),
      });
      return { orden: r, mensaje: r.estado === 'ejecutada' ? 'Posición cerrada.' : r.estado === 'pendiente' ? enCola(p.simbolo, 'cierre') : r.motivo };
    },
  },
  'posiciones/stops': {
    POST: async (c) => {
      const uid = requiere(c);
      const b = await cuerpo(c.req);
      const id = await cuentaActiva(c, uid);
      const k = await cartera(uid, c, id);
      const p = k.posiciones.find((x) => x.id === Number(b.id));
      if (!p) throw new ErrorApp('posicion', 'La posición ya no existe.', 404);
      const q = await cotiz(p.simbolo);
      return { posicion: await rpc('fx_stops', { p_uid: id, p_posicion_id: p.id, p_stop_loss: num(b.stop_loss, 'el stop loss', true), p_stop_profit: num(b.stop_profit, 'el stop profit', true), p_precio: p.lado === 'largo' ? q.bid : q.ask }) };
    },
  },
  historial: {
    GET: async (c) => {
      const uid = requiere(c);
      const id = await cuentaActiva(c, uid);
      await cartera(uid, c, id);
      return rpc('fx_historial', { p_uid: id, p_limite: Math.min(500, Number(c.url.searchParams.get('n') ?? 200)), p_desde: Number(c.url.searchParams.get('desde') ?? 0) });
    },
  },
  evolucion: { GET: async (c) => ({ puntos: await rpc('fx_evolucion', { p_uid: await cuentaActiva(c, requiere(c)) }) }) },

  // ---------- Cuenta ----------
  'cuenta/capital': {
    POST: async (c) => {
      const uid = requiere(c);
      if ((await cuentaActiva(c, uid)) !== uid) throw new ErrorApp('reto', 'En la cartera de un reto no se puede añadir capital: todos compiten con el mismo. Vuelve a tu cuenta principal para hacerlo.');
      const b = await cuerpo(c.req);
      return { cuenta: await rpc('fx_anadir_capital', { p_uid: uid, p_importe: num(b.importe, 'el importe') }) };
    },
  },
  'cuenta/reset': {
    POST: async (c) => {
      const uid = requiere(c);
      if ((await cuentaActiva(c, uid)) !== uid) throw new ErrorApp('reto', 'La cartera de un reto no se puede resetear. Vuelve a tu cuenta principal para reiniciarla.');
      const b = await cuerpo(c.req).catch(() => ({} as Record<string, unknown>));
      return { cuenta: await rpc('fx_resetear', { p_uid: uid, p_capital: b.capital == null ? null : Number(b.capital), p_divisa: b.divisa === 'USD' || b.divisa === 'EUR' ? b.divisa : null }) };
    },
  },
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
      const capital = num(b.capital, 'el capital inicial')!;
      if (capital < 500 || capital > 100000) throw new ErrorApp('capital', 'El capital inicial del reto debe estar entre 500 y 100.000.');
      if (b.divisa !== 'EUR' && b.divisa !== 'USD') throw new ErrorApp('divisa', 'Elige la moneda del reto: euros (EUR) o dólares (USD).');
      return { reto: await rpc('fx_crear_reto', { p_uid: uid, p_nombre: b.nombre, p_inicio: b.inicio, p_fin: b.fin, p_capital: capital, p_divisa: b.divisa }) };
    },
  },
  'retos/:codigo': {
    GET: async (c) => {
      type Part = Record<string, unknown> & { posiciones: Posicion[]; cuenta_id: string | null; divisa: DivisaCuenta; valor_fijado?: boolean };
      const leer = () => rpc<{ reto: { inicio: string; fin: string; creador: string; capital: number | null; divisa: DivisaCuenta | null; codigo: string }; creador: string; participantes: Part[] } | null>('fx_reto', { p_codigo: c.partes[1] });
      let d = await leer();
      if (!d) throw new ErrorApp('reto', 'El reto no existe.', 404);
      const ahora = Date.now(), ini = new Date(d.reto.inicio).getTime(), fin = new Date(d.reto.fin).getTime();
      const estado = ahora < ini ? 'no_empezado' : ahora < fin ? 'activo' : 'concluido';
      const propio = d.reto.capital != null;
      // Reto con cartera propia concluido: se fija el valor final de cada cartera con los precios de la hora de fin
      if (propio && estado === 'concluido' && d.participantes.some((p) => !p.valor_fijado && p.cuenta_id)) {
        for (const p of d.participantes) if (!p.valor_fijado && p.cuenta_id) await procesarUsuario(p.cuenta_id).catch((e) => console.error('fijar final', e));
        d = (await leer())!;
      }
      const filas = (await Promise.all(d.participantes.map(async (p) => {
        const base = p.balance_inicial == null ? null : Number(p.balance_inicial);
        const valor = estado === 'concluido' && p.valor_final != null ? Number(p.valor_final) : await valorCartera(Number(p.efectivo), p.posiciones, p.divisa === 'USD' ? 'USD' : 'EUR');
        const ajuste = propio ? 0 : (Number(p.comisiones) - Number(p.comisiones_inicio ?? p.comisiones)) - (Number(p.depositos) - Number(p.depositos_inicio ?? p.depositos));
        const rent = base ? ((valor + ajuste) / base - 1) * 100 : null;
        return { usuario: p.usuario, unido: p.unido, valor: propio && estado !== 'no_empezado' ? Math.round(valor * 100) / 100 : null, rentabilidad: rent === null ? null : Math.round(rent * 100) / 100, yo: p.user_id === c.uid, cuenta_id: p.user_id === c.uid ? p.cuenta_id : undefined };
      }))).sort((a, b) => (b.rentabilidad ?? -1e9) - (a.rentabilidad ?? -1e9));
      const participo = d.participantes.some((p) => p.user_id === c.uid);
      return { reto: { ...d.reto, creador: d.creador, codigo: participo ? d.reto.codigo : undefined }, estado, participo, ranking: filas };
    },
  },
  'retos/:codigo/unirse': {
    POST: async (c) => {
      const uid = requiere(c);
      const k = await cartera(uid, c);
      const est = await rpc<{ valor: number }>('fx_estado', { p_uid: uid, p_precios: await preciosCartera(k) });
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
      if (s) existe(s);
      return { mensajes: await rpc('fx_mensajes', { p_simbolo: s || null, p_limite: s ? 200 : 60 }) };
    },
    POST: async (c) => {
      const uid = requiere(c);
      await cartera(uid, c);
      const b = await cuerpo(c.req);
      existe(String(b.simbolo ?? ''));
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
      existe(String(b.simbolo ?? ''));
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

  // ---------- Conector MCP de solo lectura (claves personales) ----------
  'conector/claves': {
    GET: async (c) => ({ claves: await rpc('fx_mcp_claves', { p_uid: requiere(c) }) }),
    POST: async (c) => {
      const uid = requiere(c);
      const b = await cuerpo<{ nombre?: string }>(c.req);
      const clave = nuevaClave();
      const k = await rpc<{ id: number; prefijo: string; nombre: string; creada: string }>('fx_mcp_crear', { p_uid: uid, p_hash: hashClave(clave), p_prefijo: clave.slice(0, 12), p_nombre: String(b.nombre ?? '') });
      // La clave completa solo se devuelve ahora: en la base de datos se guarda su hash.
      return { clave: { ...k, valor: clave } };
    },
  },
  'conector/claves/:id': {
    DELETE: async (c) => { await rpc('fx_mcp_revocar', { p_uid: requiere(c), p_id: num(c.partes[2], 'la clave') }); return { ok: true }; },
  },

  // Materiales de formación: muestras para registrados; el texto completo, solo con acceso de compra.
  'lectura/acceso': {
    GET: async (c) => { const m = await materialesConAcceso(c.uid); return { sesion: !!c.uid, acceso: m.length === 4, materiales: m }; },
  },
  // Formulario de contacto: abierto a todos; tamaños validados aquí y en la base de datos, y límite por IP.
  contacto: {
    POST: async (c) => {
      const b = await cuerpo<{ nombre?: unknown; email?: unknown; asunto?: unknown; mensaje?: unknown; acepto?: unknown; web?: unknown }>(c.req);
      if (typeof b.web === 'string' && b.web) return { ok: true }; // campo trampa para robots
      const nombre = String(b.nombre ?? '').trim(), email = String(b.email ?? '').trim(), mensaje = String(b.mensaje ?? '').trim();
      const asunto = ['general', 'privacidad', 'pack', 'contenido', 'error'].includes(String(b.asunto)) ? String(b.asunto) : 'general';
      if (!nombre || nombre.length > 80) throw new ErrorApp('nombre', 'Escribe tu nombre (máximo 80 caracteres).');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new ErrorApp('email', 'Escribe un correo electrónico válido.');
      if (mensaje.length < 10 || mensaje.length > 3000) throw new ErrorApp('mensaje', 'El mensaje debe tener entre 10 y 3.000 caracteres.');
      if (b.acepto !== true) throw new ErrorApp('consentimiento', 'Tienes que aceptar la política de privacidad para que podamos responderte.');
      const ip = (c.req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'desconocida';
      const huella = createHash('sha256').update(`contacto:${ip}`).digest('hex').slice(0, 32);
      await rpc('fx_contacto', { p_nombre: nombre, p_email: email, p_asunto: asunto, p_mensaje: mensaje, p_uid: c.uid, p_huella: huella });
      return { ok: true };
    },
  },
  // Lista de espera del pack: solo usuarios registrados y con consentimiento expreso.
  'pack/lista': {
    GET: async (c) => ({ sesion: !!c.uid, apuntado: c.uid ? await rpc<boolean>('fx_lista_espera', { p_uid: c.uid, p_accion: 'estado' }) : false }),
    POST: async (c) => {
      const uid = requiere(c);
      const b = await cuerpo<{ consentir?: boolean }>(c.req);
      if (b.consentir !== true) throw new ErrorApp('consentimiento', 'Para apuntarte tienes que aceptar que te escribamos sobre el pack.');
      return { apuntado: await rpc<boolean>('fx_lista_espera', { p_uid: uid, p_accion: 'alta', p_version: VERSION_LISTA }) };
    },
    DELETE: async (c) => ({ apuntado: await rpc<boolean>('fx_lista_espera', { p_uid: requiere(c), p_accion: 'baja', p_version: VERSION_LISTA }) }),
  },
  'lectura/prompts': {
    GET: async (c) => {
      await exigirAccesoMateriales(c.uid, 'prompts');
      const t = await rpc<string | null>('fx_material', { p_libro: 'prompts', p_seccion: 'biblioteca' });
      if (!t) throw new ErrorApp('material', 'La biblioteca de prompts no está disponible ahora mismo.', 503);
      return JSON.parse(t);
    },
  },
  'lectura/:libro/:seccion': {
    GET: async (c) => {
      const [, libro, seccion] = c.partes;
      if (!esLibro(libro) || !indice(libro).some((e) => e.id === seccion)) throw new ErrorApp('material', 'Esa sección no existe.', 404);
      await exigirAccesoMateriales(c.uid, libro, { muestra: esMuestra(libro, seccion) });
      const html = await rpc<string | null>('fx_material', { p_libro: libro, p_seccion: seccion });
      if (!html) throw new ErrorApp('material', 'Esta sección no está disponible ahora mismo.', 503);
      return { html };
    },
  },

  ia: {
    GET: async () => ({ disponible: iaDisponible() }),
    POST: async (c) => {
      const uid = requiere(c);
      const b = await cuerpo<{ accion?: string; consentir?: boolean }>(c.req);
      if (b.consentir !== true) throw new ErrorApp('consentimiento', 'Debes aceptar el envío del resumen de tu cuenta virtual a la IA.');
      const k = await cartera(uid, c);
      const estado = await rpc('fx_estado', { p_uid: uid, p_precios: await preciosCartera(k) });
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
      const [cuentas] = await Promise.all([procesarTodos(), actualizarRadar().catch((e) => { console.error('[radar] cron', e); })]);
      return cuentas;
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
    return json(await m({ req, url: new URL(req.url), partes: r[1], uid: u?.id ?? null, email: u?.email ?? null, meta: u?.meta ?? {}, cuenta: req.headers.get('x-cuenta') }));
  } catch (e) {
    if (e instanceof ErrorApp) return json({ error: e.message, codigo: e.codigo }, e.estado);
    console.error(e);
    return json({ error: 'Se ha producido un error. Por favor, reinténtalo más tarde.' }, 500);
  }
}

export { atender as GET, atender as POST, atender as PATCH, atender as DELETE };
