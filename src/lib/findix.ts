// FindiX AI (modo local): análisis educativo basado en reglas. Explica, revisa y pregunta.
// NUNCA recomienda comprar o vender ni predice precios.
import { estadisticas, porGrupo, cerradas, type Op } from './estadisticas';
import { eur, num } from './cliente/formato';

export const AVISO = 'FindiX AI es un asistente educativo: analiza tus operaciones virtuales. No recomienda comprar ni vender ni predice precios.';
export interface Informe { titulo: string; secciones: { titulo: string; puntos: string[] }[] }
interface Datos { estado: any; posiciones: any[]; operaciones: Op[]; ordenes: any[]; curva: number[]; diario: number }
const p100 = (x: number | null, d = 1) => (x == null ? '—' : `${num(x * 100, d)} %`);

export function detectar(d: Datos) {
  const h: { gravedad: number; titulo: string; n: number; explicacion: string }[] = [];
  const add = (g: number, t: string, n: number, e: string) => n > 0 && h.push({ gravedad: g, titulo: t, n, explicacion: e });
  const aperturas = d.operaciones.filter((o) => o.accion === 'abrir' || o.accion === 'ampliar');
  const ordenDe = new Map(d.ordenes.map((o) => [o.id, o]));
  add(3, 'Operaciones abiertas sin stop loss', aperturas.filter((o) => o.orden_id && !ordenDe.get(o.orden_id)?.stop_loss).length, 'Sin stop no hay riesgo definido: una sola operación puede causar una pérdida muy grande. Puedes añadirlo después en «Stops».');
  add(3, 'Posiciones abiertas ahora mismo sin stop loss', d.posiciones.filter((p) => !p.stop_loss).length, 'Revisa dónde se invalidaría tu idea y coloca el stop ahí.');
  add(3, 'Cierres forzosos por falta de garantía', d.operaciones.filter((o) => o.motivo === 'stop_out').length, 'La cuenta se quedó sin garantía: el tamaño de los CFD era excesivo para tu capital.');
  const c = cerradas(d.operaciones);
  const venganza = d.operaciones.filter((o) => o.accion === 'abrir' && c.some((x) => x.neto < 0 && +new Date(o.fecha) - +new Date(x.fecha) > 0 && +new Date(o.fecha) - +new Date(x.fecha) < 15 * 60000 && Number(o.importe_eur) > Number(x.importe_eur) * 1.3));
  add(3, 'Posibles operaciones de venganza', venganza.length, 'Abriste una operación mayor menos de 15 minutos después de cerrar otra en pérdidas. Es una reacción emocional típica.');
  const dias: Record<string, number> = {};
  for (const o of d.operaciones) { const k = o.fecha.slice(0, 10); dias[k] = (dias[k] ?? 0) + 1; }
  add(2, 'Días con más de 20 operaciones', Object.values(dias).filter((n) => n > 20).length, 'Operar en exceso multiplica las comisiones y suele indicar falta de plan.');
  const garantia = Number(d.estado.garantia), valor = Number(d.estado.valor) || 1;
  add(2, 'Garantía usada superior al 50 % del patrimonio', garantia / valor > 0.5 ? 1 : 0, 'Con tanta garantía comprometida, un movimiento moderado puede provocar un cierre forzoso.');
  const s = estadisticas(d.operaciones);
  if (s.gananciaMedia != null && s.perdidaMedia != null && s.gananciaMedia < Math.abs(s.perdidaMedia) && (s.aciertos ?? 0) > 0.5)
    add(2, 'Ganancias pequeñas y pérdidas grandes', 1, `Tu ganancia media (${eur(s.gananciaMedia)}) es menor que tu pérdida media (${eur(Math.abs(s.perdidaMedia))}): cortas pronto lo que gana y dejas correr lo que pierde.`);
  return h.sort((a, b) => b.gravedad - a.gravedad);
}

export function analizarErrores(d: Datos): Informe {
  if (!d.operaciones.length) return { titulo: 'Análisis de errores', secciones: [{ titulo: 'Todavía no hay datos', puntos: ['Haz al menos una operación virtual para que pueda revisarla.'] }] };
  const h = detectar(d);
  const n = cerradas(d.operaciones).length;
  return { titulo: 'Análisis de errores', secciones: [
    { titulo: `${d.operaciones.length} operaciones revisadas (${n} cerradas)`, puntos: n < 20 ? ['Con menos de 20 operaciones cerradas, los patrones son orientativos.'] : [] },
    ...(h.length ? h.map((x) => ({ titulo: `${'●'.repeat(x.gravedad)} ${x.titulo} (${x.n})`, puntos: [x.explicacion] })) : [{ titulo: 'Sin errores de proceso detectados', puntos: ['No encuentro errores en las reglas que reviso (stops, garantía, venganza, exceso de operaciones). Sigue anotando el motivo de cada operación en el diario.'] }]),
  ] };
}

export function revisarRiesgo(d: Datos): Informe {
  const e = d.estado; const v = Number(e.valor) || 1;
  if (!d.posiciones.length) return { titulo: 'Revisión del riesgo', secciones: [{ titulo: 'Sin posiciones abiertas', puntos: [`Valoración: ${eur(e.valor)}. Cuando abras posiciones revisaré el riesgo, la garantía y la concentración.`] }] };
  const sinStop = d.posiciones.filter((p) => !p.stop_loss).map((p) => p.simbolo);
  const porValor = d.posiciones.map((p) => ({ s: p.simbolo, peso: (p.producto === 'cfd' ? Number(p.cantidad) * Number(p.precio_medio) : Number(p.cantidad) * Number(p.precio_medio)) }));
  const total = porValor.reduce((a, b) => a + b.peso, 0) || 1;
  const top = porValor.sort((a, b) => b.peso - a.peso)[0];
  return { titulo: 'Revisión del riesgo', secciones: [
    { titulo: 'Garantía y apalancamiento', puntos: [`Garantía usada: ${eur(e.garantia)} (${p100(e.garantia / v)} del patrimonio). Capital disponible: ${eur(e.disponible)}.`, Number(e.garantia) / v > 0.5 ? 'Es un nivel alto: una caída moderada puede provocar un cierre forzoso (cuando el patrimonio baja del 50 % de la garantía).' : 'Nivel de garantía prudente.'] },
    { titulo: 'Stops', puntos: [sinStop.length ? `Posiciones sin stop loss: ${sinStop.join(', ')}. Su pérdida no está limitada.` : 'Todas tus posiciones tienen stop loss.'] },
    { titulo: 'Concentración', puntos: [d.posiciones.length > 1 && top.peso / total > 0.5 ? `${top.s} supone más de la mitad de tu cartera (en precio de entrada): tu resultado depende sobre todo de un valor.` : 'No detecto concentraciones relevantes.'] },
  ] };
}

export function explicarEstadisticas(d: Datos): Informe {
  const s = estadisticas(d.operaciones, d.curva);
  if (!s.n) return { titulo: 'Tus estadísticas', secciones: [{ titulo: 'Todavía no hay operaciones cerradas', puntos: ['Las estadísticas aparecerán cuando cierres operaciones.'] }] };
  return { titulo: 'Tus estadísticas, explicadas', secciones: [
    { titulo: `Tasa de aciertos: ${p100(s.aciertos)}`, puntos: [`${s.ganadoras} ganadoras de ${s.n}.`, s.aciertoMinimo != null ? `Con tu ganancia y tu pérdida medias necesitas acertar al menos un ${p100(s.aciertoMinimo)} para no perder. ${(s.aciertos ?? 0) >= s.aciertoMinimo ? 'Estás por encima.' : 'Estás por debajo.'}` : ''].filter(Boolean) },
    { titulo: `Profit factor: ${s.profitFactor === Infinity ? 'infinito' : num(s.profitFactor)}`, puntos: ['Ganancias ÷ pérdidas. Por debajo de 1 pierdes dinero; valores muy altos con pocas operaciones suelen deberse al azar.'] },
    { titulo: `Expectativa: ${eur(s.expectativa)} por operación`, puntos: ['Lo que ganas o pierdes de media en cada operación cerrada.'] },
    { titulo: `Caída máxima: ${p100(s.maxDrawdown)}`, puntos: ['La mayor caída de tu valoración desde un máximo. Cuanto mayor, más difícil es recuperarse.'] },
    { titulo: 'Fiabilidad', puntos: [s.n < 30 ? `Con ${s.n} operaciones, cualquier conclusión es provisional (mínimo recomendable: 30).` : `${s.n} operaciones: una muestra útil, aunque las condiciones cambian.`, `Comisiones pagadas: ${eur(s.comisiones)}.`] },
  ] };
}

export function compararResultados(d: Datos): Informe {
  const c = cerradas(d.operaciones);
  if (c.length < 4) return { titulo: 'Comparar resultados', secciones: [{ titulo: 'Muestra insuficiente', puntos: ['Necesito al menos 4 operaciones cerradas para comparar.'] }] };
  const mitad = Math.floor(c.length / 2);
  const a = estadisticas(c.slice(0, mitad)), z = estadisticas(c.slice(mitad));
  const fila = (t: string, x: typeof a) => `${t}: ${x.n} op. · aciertos ${p100(x.aciertos)} · expectativa ${eur(x.expectativa)}`;
  return { titulo: 'Comparar resultados', secciones: [
    { titulo: 'Primera mitad frente a segunda', puntos: [fila('Antes', a), fila('Después', z), (z.expectativa ?? 0) > (a.expectativa ?? 0) ? 'Has mejorado. ¿Qué cambiaste? Anótalo en el diario.' : 'No has mejorado. Revisa si repites los mismos errores.'] },
    { titulo: 'Por valor (de peor a mejor)', puntos: porGrupo(d.operaciones, (o) => o.simbolo).map((g) => `${g.grupo}: ${g.n} op., ${eur(g.neto)}${g.n < 10 ? ' (muestra pequeña)' : ''}`) },
    { titulo: 'Acciones frente a CFD', puntos: porGrupo(d.operaciones, (o) => (o.producto === 'cfd' ? 'CFD' : 'Contado')).map((g) => `${g.grupo}: ${g.n} op., ${eur(g.neto)}`) },
  ] };
}

export function preguntas(d: Datos): Informe {
  const q = ['¿Cuál era el motivo exacto de tu última operación y qué la habría invalidado?', '¿Seguiste tu plan en todas las operaciones? Si no, ¿qué te lo impidió?'];
  const h = detectar(d).map((x) => x.titulo);
  if (h.some((t) => t.includes('sin stop'))) q.push('¿Dónde habrías puesto el stop en tus operaciones sin stop? ¿Por qué no lo pusiste?');
  if (h.some((t) => t.includes('venganza'))) q.push('¿Cómo te sentías al abrir justo después de una pérdida? ¿Qué regla te ayudaría a parar?');
  if (h.some((t) => t.includes('Garantía'))) q.push('Si todas tus posiciones CFD cayeran un 5 % a la vez, ¿cuánto perderías? ¿Estarías cómodo?');
  if (d.diario < cerradas(d.operaciones).length / 2) q.push('Tienes menos entradas de diario que operaciones cerradas. ¿Qué te impide anotar cada operación?');
  q.push('¿Qué harás diferente en las próximas 10 operaciones? Elige solo una cosa.');
  return { titulo: 'Preguntas para mejorar', secciones: [{ titulo: 'Responde por escrito en tu diario', puntos: q }] };
}

export const FUNCIONES: [string, string, (d: Datos) => Informe][] = [
  ['errores', 'Analizar mis errores', analizarErrores], ['riesgo', 'Revisar mi riesgo', revisarRiesgo],
  ['estadisticas', 'Explicar mis estadísticas', explicarEstadisticas], ['comparar', 'Comparar resultados', compararResultados], ['preguntas', 'Preguntas para mejorar', preguntas],
];

/** Resumen sin datos personales para el modo avanzado (Claude). */
export function resumenIA(d: Datos) {
  return { estado: d.estado, estadisticas: estadisticas(d.operaciones, d.curva), errores: detectar(d).map(({ titulo, n }) => ({ titulo, n })),
    ultimas: d.operaciones.slice(0, 15).map((o) => ({ simbolo: o.simbolo, producto: o.producto, accion: o.accion, sentido: o.sentido, resultado: o.resultado_eur, motivo: o.motivo })),
    posiciones: d.posiciones.map((p) => ({ simbolo: p.simbolo, producto: p.producto, lado: p.lado, con_stop: Boolean(p.stop_loss) })), datos: 'simulados' };
}
