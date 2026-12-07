// Estadísticas de las operaciones cerradas (reducciones y cierres con resultado realizado).
export interface Op { id: number; simbolo: string; producto: string; accion: string; sentido: string; cantidad: number; precio: number; importe_eur: number; comision: number; resultado_eur: number | null; motivo: string; fecha: string; orden_id: number | null }

export function cerradas(ops: Op[]) {
  return ops.filter((o) => o.resultado_eur != null).map((o) => ({ ...o, neto: Number(o.resultado_eur) - Number(o.comision) })).sort((a, b) => +new Date(a.fecha) - +new Date(b.fecha));
}

export function drawdown(valores: number[]) {
  let pico = -Infinity, max = 0;
  for (const v of valores) { if (v > pico) pico = v; if (pico > 0) max = Math.min(max, (v - pico) / pico); }
  return max;
}

export function estadisticas(ops: Op[], curva: number[] = []) {
  const c = cerradas(ops); const n = c.length;
  const g = c.filter((o) => o.neto > 0), p = c.filter((o) => o.neto < 0);
  const sg = g.reduce((s, o) => s + o.neto, 0), sp = -p.reduce((s, o) => s + o.neto, 0);
  let racha = 0, peor = 0, rg = 0, mejor = 0;
  for (const o of c) { if (o.neto < 0) { racha++; rg = 0; } else if (o.neto > 0) { rg++; racha = 0; } peor = Math.max(peor, racha); mejor = Math.max(mejor, rg); }
  return {
    n, ganadoras: g.length, perdedoras: p.length,
    aciertos: n ? g.length / n : null,
    neto: c.reduce((s, o) => s + o.neto, 0),
    gananciaMedia: g.length ? sg / g.length : null, perdidaMedia: p.length ? -sp / p.length : null,
    profitFactor: sp > 0 ? sg / sp : sg > 0 ? Infinity : null,
    expectativa: n ? c.reduce((s, o) => s + o.neto, 0) / n : null,
    comisiones: ops.reduce((s, o) => s + Number(o.comision), 0),
    mejor: n ? Math.max(...c.map((o) => o.neto)) : null, peor: n ? Math.min(...c.map((o) => o.neto)) : null,
    peorRacha: peor, mejorRacha: mejor,
    stops: c.filter((o) => o.motivo === 'stop_loss').length, objetivos: c.filter((o) => o.motivo === 'stop_profit').length, forzosos: c.filter((o) => o.motivo === 'stop_out').length,
    maxDrawdown: drawdown(curva),
    aciertoMinimo: g.length && p.length ? (sp / p.length) / (sg / g.length + sp / p.length) : null,
  };
}

export function porGrupo(ops: Op[], clave: (o: Op) => string) {
  const m: Record<string, Op[]> = {};
  for (const o of ops) (m[clave(o)] ||= []).push(o);
  return Object.entries(m).map(([k, v]) => ({ grupo: k, ...estadisticas(v) })).filter((x) => x.n > 0).sort((a, b) => a.neto - b.neto);
}
