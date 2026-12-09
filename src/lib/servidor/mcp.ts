// Conector MCP de FintradeX: SOLO LECTURA.
// Permite que Claude (u otro cliente MCP) LEA la cuenta de práctica del alumno: cartera virtual, órdenes
// pendientes, operaciones, diario, evolución, estadísticas y precios. No existe ninguna herramienta que
// escriba: no puede crear ni cancelar órdenes, cerrar posiciones, añadir capital ni cambiar el perfil.
// Protocolo: Model Context Protocol sobre HTTP «streamable», sin estado y con respuestas JSON.
import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { INSTRUMENTOS, MAPA } from '../catalogo';
import { HORARIO_TEXTO } from '../mercado';
import { estadisticas, porGrupo, type Op } from '../estadisticas';
import { rpc, ErrorApp } from './db';
import { procesarUsuario, divisaDe, type Cartera } from './proceso';
import { cambioCuenta, cotizaciones, ORIGENES } from './precios';

export const VERSIONES = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'] as const;
export const LIMITE_HORA = 300;
const PREFIJO = 'fxmcp_';

export const nuevaClave = () => PREFIJO + randomBytes(32).toString('base64url');
export const hashClave = (k: string) => createHash('sha256').update(k).digest('hex');
export const formatoClave = (k: string) => /^fxmcp_[A-Za-z0-9_-]{43}$/.test(k);

const AVISO = 'Cuenta de práctica de FintradeX con dinero virtual. Los precios simulados los genera FintradeX (empresas e índices ficticios); los marcados como real_diario son cambios de referencia del BCE, publicados una vez al día. Nada de esto es una recomendación de inversión.';

export const INSTRUCCIONES = [
  'Conector de SOLO LECTURA de FintradeX, un simulador educativo de bolsa con dinero virtual.',
  'Sirve para que el alumno revise con ayuda de Claude su cartera de práctica, sus operaciones, su diario y sus estadísticas.',
  'No puede crear, modificar ni cancelar órdenes, ni conectarse a cuentas reales.',
  'Reglas para el asistente: no recomiendes comprar ni vender; explica, calcula y haz preguntas que ayuden a aprender.',
  'Indica siempre si un precio es simulado o real (cierre diario del BCE). No prometas rentabilidades.',
].join(' ');

// ---------- Herramientas ----------
type Args = Record<string, unknown>;
interface Herramienta {
  name: string; title: string; description: string;
  inputSchema: { type: 'object'; properties: Record<string, unknown>; required?: string[]; additionalProperties: false };
  ejecutar: (uid: string, a: Args) => Promise<unknown>;
}

const r2 = (n: unknown) => (n === null || n === undefined ? null : Math.round(Number(n) * 100) / 100);
const entero = (v: unknown, def: number, min: number, max: number) => {
  if (v === undefined || v === null) return def;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new ErrorApp('param', `Debe ser un número entero entre ${min} y ${max}.`);
  return n;
};
const finito = (n: number | null) => (n === Infinity ? 'infinito (no hay operaciones perdedoras)' : n === null ? null : Math.round(n * 10000) / 10000);

async function cartera(uid: string): Promise<Cartera> {
  const k = await procesarUsuario(uid);
  if (!k.perfil || !k.cuenta) throw new ErrorApp('perfil', 'Esta persona aún no ha completado su perfil en FintradeX. Que entre una vez en la web y vuelva a intentarlo.');
  return k;
}

function tipoPrecio(sim: string) { return MAPA[sim]?.fuente === 'simulado' ? 'simulado' : 'real_diario'; }

async function resumen(uid: string) {
  const k = await cartera(uid);
  const div = divisaDe(k);
  const qs = await cotizaciones([...k.posiciones.map((p) => p.simbolo), ...k.pendientes.map((o) => o.simbolo)]);
  const precios: Record<string, { bid: number; ask: number; cambio: number }> = {};
  for (const [s, q] of Object.entries(qs)) precios[s] = { bid: q.bid, ask: q.ask, cambio: cambioCuenta(q, div) };
  for (const p of k.posiciones) if (!precios[p.simbolo] && MAPA[p.simbolo]?.divisa === div) precios[p.simbolo] = { bid: Number(p.precio_medio), ask: Number(p.precio_medio), cambio: 1 };
  const estado = await rpc<Record<string, number>>('fx_estado', { p_uid: uid, p_precios: precios });
  return { k, div, qs, precios, estado };
}

const H: Herramienta[] = [
  {
    name: 'resumen_cuenta', title: 'Resumen de la cuenta virtual',
    description: 'Valor de la cartera de práctica, efectivo, garantías, resultado flotante, capital aportado y rentabilidad, en la moneda de la cuenta (EUR o USD). Solo lectura.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    async ejecutar(uid) {
      const { k, div, estado } = await resumen(uid);
      const dep = Number(estado.depositos);
      return {
        usuario: k.perfil!.usuario, moneda_cuenta: div, dinero: 'virtual',
        valor: estado.valor, efectivo: estado.efectivo, disponible: estado.disponible, invertido_contado: estado.invertido,
        garantia_cfd: estado.garantia, resultado_flotante: estado.flotante, capital_aportado: dep, comisiones_pagadas: r2(estado.comisiones),
        rentabilidad_pct: dep ? r2((Number(estado.valor) / dep - 1) * 100) : null,
        posiciones_abiertas: k.posiciones.length, ordenes_pendientes: k.pendientes.length, aviso: AVISO,
      };
    },
  },
  {
    name: 'ver_posiciones', title: 'Posiciones abiertas',
    description: 'Posiciones abiertas de la cuenta virtual con precio medio, precio actual, resultado flotante, stop loss y stop profit, e indicación de si el precio es simulado o real (cierre diario). Solo lectura.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    async ejecutar(uid) {
      const { k, div, qs, precios } = await resumen(uid);
      return {
        moneda_cuenta: div,
        posiciones: k.posiciones.map((p) => {
          const q = qs[p.simbolo], px = precios[p.simbolo], ins = MAPA[p.simbolo];
          const actual = px ? (p.lado === 'largo' ? px.bid : px.ask) : null;
          const flot = px ? (p.producto === 'contado' ? (px.bid - p.precio_medio) * p.cantidad * px.cambio
            : (p.lado === 'largo' ? px.bid - p.precio_medio : p.precio_medio - px.ask) * p.cantidad * px.cambio) : null;
          return {
            id: p.id, simbolo: p.simbolo, nombre: ins?.nombre ?? p.simbolo, producto: p.producto, lado: p.lado, cantidad: Number(p.cantidad),
            divisa_instrumento: ins?.divisa, precio_medio: Number(p.precio_medio), precio_actual: actual,
            resultado_flotante: r2(flot), garantia: r2(p.garantia), stop_loss: p.stop_loss, stop_profit: p.stop_profit, abierta: p.abierta,
            tipo_precio: tipoPrecio(p.simbolo), mercado_abierto: q?.abierto ?? null, precio_de: q ? new Date(q.t).toISOString() : null,
          };
        }),
        aviso: AVISO,
      };
    },
  },
  {
    name: 'ver_ordenes_pendientes', title: 'Órdenes pendientes',
    description: 'Órdenes de la cuenta virtual que aún no se han ejecutado (condicionales, en cola por mercado cerrado). Solo lectura: este conector no puede crear ni cancelar órdenes.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    async ejecutar(uid) {
      const k = await cartera(uid);
      return {
        ordenes: k.pendientes.map((o) => ({
          id: o.id, simbolo: o.simbolo, nombre: MAPA[o.simbolo]?.nombre, producto: o.producto, sentido: o.sentido, cantidad: Number(o.cantidad), tipo: o.tipo,
          condicion: o.condicion, precio_condicion: o.precio_condicion, precio_cancelar: o.precio_cancelar, fecha_limite: o.fecha_limite,
          stop_loss: o.stop_loss, stop_profit: o.stop_profit, nota: o.nota, creada: o.creada, tipo_precio: tipoPrecio(o.simbolo),
        })),
      };
    },
  },
  {
    name: 'ver_operaciones', title: 'Historial de operaciones',
    description: 'Operaciones ejecutadas en la cuenta virtual (aperturas, ampliaciones, reducciones y cierres), de la más reciente a la más antigua. resultado es el beneficio o pérdida realizado, en la moneda de la cuenta, antes de comisión. Solo lectura.',
    inputSchema: {
      type: 'object', additionalProperties: false,
      properties: {
        limite: { type: 'integer', minimum: 1, maximum: 200, default: 50, description: 'Cuántas operaciones devolver (1–200).' },
        simbolo: { type: 'string', description: 'Opcional: solo las de este símbolo (por ejemplo, IBX o EURUSD.BCE).' },
      },
    },
    async ejecutar(uid, a) {
      await cartera(uid);
      const n = entero(a.limite, 50, 1, 200);
      const sim = a.simbolo ? String(a.simbolo).toUpperCase() : null;
      const h = await rpc<{ operaciones: Op[]; total_operaciones: number }>('fx_historial', { p_uid: uid, p_limite: sim ? 500 : n, p_desde: 0 });
      const ops = h.operaciones.filter((o) => !sim || o.simbolo === sim).slice(0, n);
      return {
        total_en_cuenta: h.total_operaciones,
        operaciones: ops.map((o) => ({
          id: o.id, fecha: o.fecha, simbolo: o.simbolo, producto: o.producto, accion: o.accion, sentido: o.sentido, cantidad: Number(o.cantidad),
          precio: Number(o.precio), importe: r2(o.importe_eur), comision: r2(o.comision), resultado: r2(o.resultado_eur), motivo: o.motivo, tipo_precio: tipoPrecio(o.simbolo),
        })),
      };
    },
  },
  {
    name: 'ver_estadisticas', title: 'Estadísticas de trading',
    description: 'Las mismas métricas que la pestaña Estadísticas del simulador, calculadas sobre las operaciones cerradas (hasta las 500 más recientes): tasa de aciertos, resultado neto, profit factor, expectativa, ganancia y pérdida media, rachas, stops, cierres forzosos, comisiones, drawdown máximo, acierto mínimo necesario y desglose por valor y por producto. Solo lectura.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    async ejecutar(uid) {
      const k = await cartera(uid);
      const h = await rpc<{ operaciones: Op[]; total_operaciones: number }>('fx_historial', { p_uid: uid, p_limite: 500, p_desde: 0 });
      const ev = await rpc<{ valor: number }[]>('fx_evolucion', { p_uid: uid });
      const e = estadisticas(h.operaciones, ev.map((x) => Number(x.valor)));
      const fila = (x: ReturnType<typeof estadisticas> & { grupo?: string }) => ({
        ...(x.grupo ? { grupo: x.grupo } : {}),
        operaciones_cerradas: x.n, ganadoras: x.ganadoras, perdedoras: x.perdedoras, tasa_aciertos: finito(x.aciertos),
        resultado_neto: r2(x.neto), profit_factor: finito(x.profitFactor), expectativa_por_operacion: r2(x.expectativa),
        ganancia_media: r2(x.gananciaMedia), perdida_media: r2(x.perdidaMedia),
      });
      return {
        moneda_cuenta: divisaDe(k), operaciones_analizadas: h.operaciones.length, operaciones_totales: h.total_operaciones,
        general: {
          ...fila(e), mejor: r2(e.mejor), peor: r2(e.peor), peor_racha_perdedora: e.peorRacha, mejor_racha_ganadora: e.mejorRacha,
          cierres_por_stop_loss: e.stops, cierres_por_stop_profit: e.objetivos, cierres_forzosos: e.forzosos,
          comisiones: r2(e.comisiones), drawdown_maximo: finito(e.maxDrawdown), acierto_minimo_para_no_perder: finito(e.aciertoMinimo),
        },
        por_valor: porGrupo(h.operaciones, (o) => o.simbolo).map(fila),
        por_producto: porGrupo(h.operaciones, (o) => o.producto).map(fila),
        nota: 'Tasas, drawdown y acierto mínimo en tanto por uno (0,25 = 25 %). Resultado neto = resultado realizado menos comisiones. Con pocas operaciones estas cifras no son significativas.',
      };
    },
  },
  {
    name: 'ver_diario', title: 'Diario de trading',
    description: 'Entradas del diario de trading del alumno (texto, emoción y operación relacionada), de la más reciente a la más antigua. Solo lectura.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { limite: { type: 'integer', minimum: 1, maximum: 100, default: 30, description: 'Cuántas entradas devolver (1–100).' } } },
    async ejecutar(uid, a) {
      const n = entero(a.limite, 30, 1, 100);
      const d = await rpc<{ id: number; texto: string; emocion: string | null; operacion_id: number | null; creado: string }[]>('fx_diario', { p_uid: uid });
      return { total: d.length, entradas: d.slice(0, n).map((x) => ({ id: x.id, fecha: x.creado, emocion: x.emocion, operacion_id: x.operacion_id, texto: x.texto })) };
    },
  },
  {
    name: 'ver_evolucion', title: 'Evolución del valor de la cuenta',
    description: 'Serie del valor de la cuenta virtual y del capital aportado a lo largo del tiempo (como máximo 120 puntos, repartidos de forma uniforme). Solo lectura.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    async ejecutar(uid) {
      const k = await cartera(uid);
      const ev = await rpc<{ t: number; valor: number; depositos: number }[]>('fx_evolucion', { p_uid: uid });
      const paso = Math.max(1, Math.ceil(ev.length / 120));
      const pts = ev.filter((_, i) => i % paso === 0 || i === ev.length - 1);
      return { moneda_cuenta: divisaDe(k), puntos_totales: ev.length, puntos: pts.map((x) => ({ fecha: new Date(x.t * 1000).toISOString(), valor: r2(x.valor), capital_aportado: r2(x.depositos) })) };
    },
  },
  {
    name: 'consultar_precios', title: 'Precios de instrumentos',
    description: 'Precio de compra (ask) y de venta (bid) de hasta 20 instrumentos de FintradeX, con su origen: simulado (generado por FintradeX, instrumentos ficticios) o real_diario (cambio de referencia del BCE, una vez al día). No son cotizaciones de bolsa en tiempo real.',
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['simbolos'],
      properties: { simbolos: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 20, description: 'Símbolos de FintradeX (ver listar_instrumentos), por ejemplo ["IBX", "EURUSD.BCE"].' } },
    },
    async ejecutar(_uid, a) {
      if (!Array.isArray(a.simbolos) || !a.simbolos.length) throw new ErrorApp('param', 'Indica al menos un símbolo.');
      const pedidos = a.simbolos.slice(0, 20).map((s) => String(s).toUpperCase());
      const desconocidos = pedidos.filter((s) => !MAPA[s]);
      const qs = await cotizaciones(pedidos.filter((s) => MAPA[s]));
      return {
        precios: pedidos.filter((s) => MAPA[s]).map((s) => {
          const q = qs[s];
          return q ? { simbolo: s, nombre: MAPA[s].nombre, divisa: MAPA[s].divisa, bid: q.bid, ask: q.ask, variacion_24h_pct: r2(q.var24), mercado_abierto: q.abierto, fecha_precio: new Date(q.t).toISOString(), tipo_precio: q.origen, fuente: q.fuente }
            : { simbolo: s, nombre: MAPA[s].nombre, error: 'Precio no disponible ahora mismo (la fuente no responde).' };
        }),
        ...(desconocidos.length ? { desconocidos } : {}),
        origenes: ORIGENES,
      };
    },
  },
  {
    name: 'listar_instrumentos', title: 'Instrumentos disponibles',
    description: 'Catálogo de instrumentos del simulador: símbolo, nombre, mercado, clase, divisa, horario y si el precio es simulado (empresa o índice ficticio) o real (cierre diario del BCE).',
    inputSchema: { type: 'object', additionalProperties: false, properties: { mercado: { type: 'string', description: 'Opcional: filtra por mercado (por ejemplo, España o Criptomonedas).' } } },
    async ejecutar(_uid, a) {
      const m = a.mercado ? String(a.mercado).toLowerCase() : null;
      return {
        instrumentos: INSTRUMENTOS.filter((i) => !m || i.mercado.toLowerCase().includes(m)).map((i) => ({
          simbolo: i.simbolo, nombre: i.nombre, mercado: i.mercado, clase: i.clase, divisa: i.divisa, sector: i.sector ?? null,
          contado: i.contado, garantia_cfd: i.margen, horario: HORARIO_TEXTO[i.sesion], tipo_precio: i.fuente === 'simulado' ? 'simulado' : 'real_diario',
        })),
      };
    },
  },
];

export const HERRAMIENTAS = H.map(({ name, title, description, inputSchema }) => ({ name, title, description, inputSchema, annotations: { title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } }));
const POR_NOMBRE = Object.fromEntries(H.map((h) => [h.name, h]));

// ---------- JSON-RPC ----------
type Mensaje = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
const ok = (id: Mensaje['id'], result: unknown) => ({ jsonrpc: '2.0', id, result });
const fallo = (id: Mensaje['id'], code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

/** Atiende un mensaje JSON-RPC. Devuelve null para las notificaciones (sin respuesta). */
export async function atenderMensaje(m: Mensaje, uid: string): Promise<object | null> {
  if (!m || typeof m !== 'object' || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return fallo(m?.id, -32600, 'Petición JSON-RPC no válida.');
  const notificacion = m.id === undefined;
  if (notificacion) return null;
  switch (m.method) {
    case 'initialize': {
      const pedida = String(m.params?.protocolVersion ?? '');
      return ok(m.id, {
        protocolVersion: (VERSIONES as readonly string[]).includes(pedida) ? pedida : VERSIONES[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'fintradex', title: 'FintradeX (solo lectura)', version: '1.0.0' },
        instructions: INSTRUCCIONES,
      });
    }
    case 'ping': return ok(m.id, {});
    case 'tools/list': return ok(m.id, { tools: HERRAMIENTAS });
    case 'tools/call': {
      const nombre = String(m.params?.name ?? '');
      const h = POR_NOMBRE[nombre];
      if (!h) return fallo(m.id, -32602, `Herramienta desconocida: ${nombre}. Este conector solo tiene herramientas de lectura.`);
      const args = (m.params?.arguments ?? {}) as Args;
      try {
        const datos = await h.ejecutar(uid, typeof args === 'object' && args ? args : {});
        return ok(m.id, { content: [{ type: 'text', text: JSON.stringify(datos) }], structuredContent: datos, isError: false });
      } catch (e) {
        const msg = e instanceof ErrorApp && e.estado < 500 ? e.message : 'No se han podido leer los datos ahora mismo. Inténtalo de nuevo en unos minutos.';
        if (!(e instanceof ErrorApp)) console.error('[mcp]', nombre, e);
        return ok(m.id, { content: [{ type: 'text', text: msg }], isError: true });
      }
    }
    case 'resources/list': return ok(m.id, { resources: [] });
    case 'prompts/list': return ok(m.id, { prompts: [] });
    default: return fallo(m.id, -32601, `Método no disponible: ${m.method}.`);
  }
}

