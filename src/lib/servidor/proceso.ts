// Vigilante de órdenes: ejecuta condicionales, stops, caducidades y cierres forzosos
// con los precios del simulador, y guarda la valoración de la cuenta.
import 'server-only';
import { MAPA } from '../catalogo';
import { cotizacion, preciosPara, primerCruce, proximaApertura, cambioEUR } from '../mercado';
import { rpc, ErrorApp } from './db';

export interface Posicion { id: number; user_id: string; simbolo: string; producto: 'contado' | 'cfd'; lado: 'largo' | 'corto'; cantidad: number; precio_medio: number; garantia: number; stop_loss: number | null; stop_profit: number | null; abierta: string; revisada: string; nota: string | null }
export interface Orden { id: number; user_id: string; simbolo: string; producto: 'contado' | 'cfd'; sentido: 'compra' | 'venta'; cantidad: number; tipo: 'mercado' | 'condicional' | 'cierre'; condicion: 'mayor' | 'menor' | null; precio_condicion: number | null; precio_cancelar: number | null; fecha_limite: string | null; stop_loss: number | null; stop_profit: number | null; posicion_id: number | null; nota: string | null; estado: string; motivo: string | null; creada: string; revisada: string; ejecutada: string | null; precio_ejecucion: number | null }
export interface Cartera { perfil: Record<string, unknown> | null; cuenta: { efectivo: number; depositos: number; comisiones: number } | null; posiciones: Posicion[]; pendientes: Orden[]; seguimiento: string[]; no_leidas: number; retos_sin_balance: number[] }

const ms = (s: string) => new Date(s).getTime();
const fmt = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 6 });

export function preciosCartera(c: Pick<Cartera, 'posiciones' | 'pendientes'>, extra: string[] = [], t = Date.now()) {
  return preciosPara([...c.posiciones.map((p) => p.simbolo), ...c.pendientes.map((o) => o.simbolo), ...extra], t);
}

async function seguro(f: () => Promise<unknown>) {
  try { await f(); } catch (e) { if (!(e instanceof ErrorApp) || e.estado >= 500) throw e; }
}

/** Revisa todo lo pendiente de un usuario hasta ahora. Devuelve la cartera actualizada. */
export async function procesarUsuario(uid: string, ahora = Date.now()): Promise<Cartera> {
  let c = await rpc<Cartera>('fx_cartera', { p_uid: uid });
  if (!c.cuenta) return c;
  let cambios = false;
  const revisadasO: number[] = [], revisadasP: number[] = [];
  const precios = () => preciosCartera(c, [], ahora);

  for (const o of c.pendientes) {
    const ins = MAPA[o.simbolo];
    if (!ins) continue;
    const lado = o.sentido === 'compra' ? 'ask' : 'bid';
    if (o.tipo === 'mercado' || o.tipo === 'cierre') {
      // en cola porque el mercado estaba cerrado: se ejecuta a la apertura
      const ap = proximaApertura(ins, ms(o.revisada));
      if (ap !== null && ap <= ahora) {
        const q = cotizacion(o.simbolo, ap);
        await seguro(() => rpc('fx_ejecutar', { p_orden_id: o.id, p_precio: q[lado], p_cambio: q.cambio, p_motivo: o.tipo === 'cierre' ? 'manual' : 'mercado', p_precios: precios() }));
        cambios = true;
      }
      continue;
    }
    // condicional
    const limite = o.fecha_limite ? Math.min(ahora, ms(o.fecha_limite)) : ahora;
    const desde = ms(o.revisada);
    const dir = o.condicion === 'mayor' ? 'arriba' : 'abajo';
    const cruce = limite > desde ? primerCruce(o.simbolo, desde, limite, Number(o.precio_condicion), dir, lado) : null;
    const cancel = o.precio_cancelar && limite > desde ? primerCruce(o.simbolo, desde, limite, Number(o.precio_cancelar), dir === 'arriba' ? 'abajo' : 'arriba', lado) : null;
    if (cancel && (!cruce || cancel.t < cruce.t)) {
      await seguro(() => rpc('fx_cancelar', { p_uid: null, p_orden_id: o.id, p_estado: 'cancelada_condicion', p_motivo: `El precio llegó a ${fmt(Number(o.precio_cancelar))} antes de cumplirse la condición.` }));
      await rpc('fx_notificar', { p_uid: uid, p_texto: `Orden #${o.id} (${o.simbolo}) cancelada por la restricción de precio.`, p_enlace: '/simulador/ordenes' });
      cambios = true;
    } else if (cruce) {
      const r = await rpc<Orden>('fx_ejecutar', { p_orden_id: o.id, p_precio: cruce.precio, p_cambio: cambioEUR(ins.divisa, cruce.t), p_motivo: 'condicional', p_precios: precios() }).catch(() => null);
      if (r) await rpc('fx_notificar', { p_uid: uid, p_texto: r.estado === 'ejecutada' ? `Se cumplió la condición: orden #${o.id} de ${o.simbolo} ejecutada a ${fmt(cruce.precio)}.` : `Orden #${o.id} (${o.simbolo}): ${r.motivo ?? r.estado}`, p_enlace: '/simulador/ordenes' });
      cambios = true;
    } else if (o.fecha_limite && ahora >= ms(o.fecha_limite)) {
      await seguro(() => rpc('fx_cancelar', { p_uid: null, p_orden_id: o.id, p_estado: 'caducada', p_motivo: 'Esta operación caducó y fue cancelada automáticamente.' }));
      await rpc('fx_notificar', { p_uid: uid, p_texto: `Orden #${o.id} (${o.simbolo}) caducada.`, p_enlace: '/simulador/ordenes' });
      cambios = true;
    } else revisadasO.push(o.id);
  }

  for (const p of c.posiciones) {
    if (p.stop_loss == null && p.stop_profit == null) continue;
    const lado = p.lado === 'largo' ? 'bid' : 'ask';
    const desde = ms(p.revisada);
    if (ahora <= desde) continue;
    const sl = p.stop_loss != null ? primerCruce(p.simbolo, desde, ahora, Number(p.stop_loss), p.lado === 'largo' ? 'abajo' : 'arriba', lado) : null;
    const sp = p.stop_profit != null ? primerCruce(p.simbolo, desde, ahora, Number(p.stop_profit), p.lado === 'largo' ? 'arriba' : 'abajo', lado) : null;
    const disparo = sl && (!sp || sl.t <= sp.t) ? { ...sl, motivo: 'stop_loss', nombre: 'STOP LOSS' } : sp ? { ...sp, motivo: 'stop_profit', nombre: 'STOP PROFIT' } : null;
    if (disparo) {
      const ins = MAPA[p.simbolo];
      await seguro(() => rpc('fx_cerrar', { p_uid: uid, p_posicion_id: p.id, p_cantidad: null, p_precio: disparo.precio, p_cambio: cambioEUR(ins.divisa, disparo.t), p_motivo: disparo.motivo, p_precios: precios() }));
      await rpc('fx_notificar', { p_uid: uid, p_texto: `${disparo.nombre} ejecutado: ${p.simbolo} cerrado a ${fmt(disparo.precio)}.`, p_enlace: '/simulador/historial' });
      cambios = true;
    } else revisadasP.push(p.id);
  }

  if (cambios) c = await rpc<Cartera>('fx_cartera', { p_uid: uid });
  if (c.posiciones.some((p) => p.producto === 'cfd')) {
    const n = await rpc<number>('fx_stop_out', { p_uid: uid, p_precios: precios() });
    if (n > 0) c = await rpc<Cartera>('fx_cartera', { p_uid: uid });
  }
  if (revisadasO.length || revisadasP.length) await rpc('fx_revisado', { p_ordenes: revisadasO, p_posiciones: revisadasP, p_hasta: new Date(ahora).toISOString() });

  const est = await rpc<{ valor: number }>('fx_estado', { p_uid: uid, p_precios: precios() });
  await rpc('fx_valoracion', { p_uid: uid, p_valor: est.valor, p_min_minutos: 55 });
  if (c.retos_sin_balance.length) await rpc('fx_fijar_balance', { p_uid: uid, p_valor: est.valor });
  return c;
}

/** Valor actual de una cartera (para rankings de retos). */
export function valorCartera(efectivo: number, posiciones: Posicion[], t = Date.now()) {
  let v = Number(efectivo);
  for (const p of posiciones) {
    const q = cotizacion(p.simbolo, t);
    if (p.producto === 'contado') v += p.cantidad * q.bid * q.cambio;
    else v += (p.lado === 'largo' ? q.bid - p.precio_medio : p.precio_medio - q.ask) * p.cantidad * q.cambio;
  }
  return v;
}

/** Proceso programado: todos los usuarios. */
export async function procesarTodos() {
  const ids = await rpc<string[]>('fx_usuarios');
  let errores = 0;
  for (const id of ids) {
    try { await procesarUsuario(id); } catch (e) { errores++; console.error('proceso', id, e); }
  }
  return { usuarios: ids.length, errores };
}
