// Vigilante de órdenes: ejecuta condicionales, stops, caducidades y cierres forzosos
// con los precios de cada instrumento (simulados o reales) y guarda la valoración de la cuenta.
// Trabaja sobre una CUENTA: la principal de un usuario (su propio id) o la cartera de un reto.
import 'server-only';
import { MAPA, type DivisaCuenta } from '../catalogo';
import { cambioCuenta, cotizaciones, cruce, preciosCuenta, siguientePrecio } from './precios';
import { rpc, ErrorApp } from './db';

export interface Posicion { id: number; user_id: string; simbolo: string; producto: 'contado' | 'cfd'; lado: 'largo' | 'corto'; cantidad: number; precio_medio: number; garantia: number; stop_loss: number | null; stop_profit: number | null; abierta: string; revisada: string; nota: string | null }
export interface Orden { id: number; user_id: string; simbolo: string; producto: 'contado' | 'cfd'; sentido: 'compra' | 'venta'; cantidad: number; tipo: 'mercado' | 'condicional' | 'cierre'; condicion: 'mayor' | 'menor' | null; precio_condicion: number | null; precio_cancelar: number | null; fecha_limite: string | null; stop_loss: number | null; stop_profit: number | null; posicion_id: number | null; nota: string | null; estado: string; motivo: string | null; creada: string; revisada: string; ejecutada: string | null; precio_ejecucion: number | null }
export interface Cuenta { user_id: string; efectivo: number; depositos: number; comisiones: number; divisa?: DivisaCuenta; propietario?: string; reto_id?: number | null; creada: string }
export interface RetoCuenta { id: number; nombre: string; codigo: string; inicio: string; fin: string; capital: number; divisa: DivisaCuenta }
export interface Cartera { perfil: Record<string, unknown> | null; cuenta: Cuenta | null; reto: RetoCuenta | null; posiciones: Posicion[]; pendientes: Orden[]; seguimiento: string[]; no_leidas: number; retos_sin_balance: number[] }

const ms = (s: string) => new Date(s).getTime();
const fmt = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 6 });
export const divisaDe = (c: Pick<Cartera, 'cuenta'>): DivisaCuenta => (c.cuenta?.divisa === 'USD' ? 'USD' : 'EUR');

/**
 * Precios de todo lo que hay en la cartera, en la divisa de la cuenta.
 * Si un precio real no está disponible (la fuente no responde y no hay dato guardado), la posición se
 * valora a su precio de entrada cuando no hace falta cambio de divisa, para no bloquear la cuenta.
 */
export async function preciosCartera(c: Pick<Cartera, 'posiciones' | 'pendientes' | 'cuenta'>, extra: string[] = [], t = Date.now()) {
  const divisa = divisaDe(c);
  const sims = [...c.posiciones.map((p) => p.simbolo), ...c.pendientes.map((o) => o.simbolo), ...extra];
  const r = await preciosCuenta(sims, divisa, t);
  for (const p of c.posiciones) {
    if (!r[p.simbolo] && MAPA[p.simbolo]?.divisa === divisa) r[p.simbolo] = { bid: Number(p.precio_medio), ask: Number(p.precio_medio), cambio: 1 };
  }
  return r;
}

async function seguro(f: () => Promise<unknown>) {
  try { await f(); } catch (e) { if (!(e instanceof ErrorApp) || e.estado >= 500) throw e; }
}

/** Revisa todo lo pendiente de una cuenta hasta ahora (o hasta el fin del reto). Devuelve la cartera actualizada. */
export async function procesarUsuario(id: string, ahoraReal = Date.now()): Promise<Cartera> {
  let c = await rpc<Cartera>('fx_cartera', { p_uid: id });
  if (!c.cuenta) return c;
  const divisa = divisaDe(c);
  // La cartera de un reto solo se mueve hasta la hora de fin del reto.
  const ahora = c.reto ? Math.min(ahoraReal, ms(c.reto.fin)) : ahoraReal;
  let cambios = false;
  const revisadasO: number[] = [], revisadasP: number[] = [];
  let px = await preciosCartera(c, [], ahora);
  const cambioEn = async (sim: string, t: number) => {
    const q = (await cotizaciones([sim], t))[sim];
    return q ? cambioCuenta(q, divisa) : px[sim]?.cambio;
  };

  for (const o of c.pendientes) {
    const ins = MAPA[o.simbolo];
    if (!ins) continue;
    const lado = o.sentido === 'compra' ? 'ask' : 'bid';
    if (o.tipo === 'mercado' || o.tipo === 'cierre') {
      // en cola (mercado cerrado o precio de cierre diario): se ejecuta con el siguiente precio disponible
      const q = await siguientePrecio(o.simbolo, ms(o.revisada), ahora);
      if (q) {
        const cambio = cambioCuenta(q, divisa);
        if (Number.isFinite(cambio) && cambio > 0) {
          await seguro(() => rpc('fx_ejecutar', { p_orden_id: o.id, p_precio: q[lado], p_cambio: cambio, p_motivo: o.tipo === 'cierre' ? 'manual' : 'mercado', p_precios: px }));
          cambios = true;
        }
      }
      continue;
    }
    // condicional
    const limite = o.fecha_limite ? Math.min(ahora, ms(o.fecha_limite)) : ahora;
    const desde = ms(o.revisada);
    const dir = o.condicion === 'mayor' ? 'arriba' : 'abajo';
    const cr = limite > desde ? await cruce(o.simbolo, desde, limite, Number(o.precio_condicion), dir, lado) : null;
    const cancel = o.precio_cancelar && limite > desde ? await cruce(o.simbolo, desde, limite, Number(o.precio_cancelar), dir === 'arriba' ? 'abajo' : 'arriba', lado) : null;
    if (cancel && (!cr || cancel.t < cr.t)) {
      await seguro(() => rpc('fx_cancelar', { p_uid: null, p_orden_id: o.id, p_estado: 'cancelada_condicion', p_motivo: `El precio llegó a ${fmt(Number(o.precio_cancelar))} antes de cumplirse la condición.` }));
      await rpc('fx_notificar', { p_uid: id, p_texto: `Orden #${o.id} (${o.simbolo}) cancelada por la restricción de precio.`, p_enlace: '/simulador/ordenes' });
      cambios = true;
    } else if (cr) {
      const r = await rpc<Orden>('fx_ejecutar', { p_orden_id: o.id, p_precio: cr.precio, p_cambio: await cambioEn(o.simbolo, cr.t), p_motivo: 'condicional', p_precios: px }).catch(() => null);
      if (r) await rpc('fx_notificar', { p_uid: id, p_texto: r.estado === 'ejecutada' ? `Se cumplió la condición: orden #${o.id} de ${o.simbolo} ejecutada a ${fmt(cr.precio)}.` : `Orden #${o.id} (${o.simbolo}): ${r.motivo ?? r.estado}`, p_enlace: '/simulador/ordenes' });
      cambios = true;
    } else if (o.fecha_limite && ahora >= ms(o.fecha_limite)) {
      await seguro(() => rpc('fx_cancelar', { p_uid: null, p_orden_id: o.id, p_estado: 'caducada', p_motivo: 'Esta operación caducó y fue cancelada automáticamente.' }));
      await rpc('fx_notificar', { p_uid: id, p_texto: `Orden #${o.id} (${o.simbolo}) caducada.`, p_enlace: '/simulador/ordenes' });
      cambios = true;
    } else revisadasO.push(o.id);
  }

  for (const p of c.posiciones) {
    if (p.stop_loss == null && p.stop_profit == null) continue;
    const lado = p.lado === 'largo' ? 'bid' : 'ask';
    const desde = ms(p.revisada);
    if (ahora <= desde) continue;
    const sl = p.stop_loss != null ? await cruce(p.simbolo, desde, ahora, Number(p.stop_loss), p.lado === 'largo' ? 'abajo' : 'arriba', lado) : null;
    const sp = p.stop_profit != null ? await cruce(p.simbolo, desde, ahora, Number(p.stop_profit), p.lado === 'largo' ? 'arriba' : 'abajo', lado) : null;
    const disparo = sl && (!sp || sl.t <= sp.t) ? { ...sl, motivo: 'stop_loss', nombre: 'STOP LOSS' } : sp ? { ...sp, motivo: 'stop_profit', nombre: 'STOP PROFIT' } : null;
    if (disparo) {
      await seguro(async () => rpc('fx_cerrar', { p_uid: id, p_posicion_id: p.id, p_cantidad: null, p_precio: disparo.precio, p_cambio: await cambioEn(p.simbolo, disparo.t), p_motivo: disparo.motivo, p_precios: px }));
      await rpc('fx_notificar', { p_uid: id, p_texto: `${disparo.nombre} ejecutado: ${p.simbolo} cerrado a ${fmt(disparo.precio)}.`, p_enlace: '/simulador/historial' });
      cambios = true;
    } else revisadasP.push(p.id);
  }

  if (cambios) { c = await rpc<Cartera>('fx_cartera', { p_uid: id }); px = await preciosCartera(c, [], ahora); }
  if (c.posiciones.some((p) => p.producto === 'cfd')) {
    const n = await rpc<number>('fx_stop_out', { p_uid: id, p_precios: px });
    if (n > 0) c = await rpc<Cartera>('fx_cartera', { p_uid: id });
  }
  if (revisadasO.length || revisadasP.length) await rpc('fx_revisado', { p_ordenes: revisadasO, p_posiciones: revisadasP, p_hasta: new Date(ahora).toISOString() });

  const est = await rpc<{ valor: number }>('fx_estado', { p_uid: id, p_precios: px });
  if (c.reto && ahoraReal >= ms(c.reto.fin)) {
    // Reto concluido: el valor final se fija una vez, con los precios de la hora de fin
    await rpc('fx_fijar_final', { p_cuenta: id, p_valor: est.valor });
  } else {
    await rpc('fx_valoracion', { p_uid: id, p_valor: est.valor, p_min_minutos: 55 });
    if (c.retos_sin_balance.length) await rpc('fx_fijar_balance', { p_uid: id, p_valor: est.valor });
  }
  return c;
}

/** Valor actual de una cartera en la divisa de la cuenta (para rankings de retos). */
export async function valorCartera(efectivo: number, posiciones: Posicion[], divisa: DivisaCuenta, t = Date.now()) {
  const px = await preciosCartera({ posiciones, pendientes: [], cuenta: { divisa } as Cuenta }, [], t);
  let v = Number(efectivo);
  for (const p of posiciones) {
    const q = px[p.simbolo];
    if (!q) continue;
    if (p.producto === 'contado') v += p.cantidad * q.bid * q.cambio;
    else v += (p.lado === 'largo' ? q.bid - p.precio_medio : p.precio_medio - q.ask) * p.cantidad * q.cambio;
  }
  return v;
}

/** Proceso programado: todas las cuentas (principales y de retos en curso). */
export async function procesarTodos() {
  const ids = await rpc<string[]>('fx_usuarios');
  let errores = 0;
  for (const id of ids) {
    try { await procesarUsuario(id); } catch (e) { errores++; console.error('proceso', id, e); }
  }
  return { cuentas: ids.length, errores };
}
