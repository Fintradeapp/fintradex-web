'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/cliente/api';
import { din, num, pct, signo, fecha, ESTADOS_ORDEN } from '@/lib/cliente/formato';
import { MAPA } from '@/lib/catalogo';
import { useSesion, type Yo } from './Sesion';
import { Aviso } from './ui';

export function resultadoPosicion(p: any, q: any) {
  if (!q) return { valor: 0, pnl: 0, pct: 0, actual: 0 };
  const actual = p.lado === 'largo' ? q.bid : q.ask;
  const pnl = (p.lado === 'largo' ? actual - p.precio_medio : p.precio_medio - actual) * p.cantidad * q.cambio;
  const coste = p.precio_medio * p.cantidad * q.cambio;
  return { actual, pnl, pct: (pnl / (p.producto === 'cfd' ? p.garantia || coste : coste)) * 100, valor: p.producto === 'contado' ? actual * p.cantidad * q.cambio : pnl };
}

function FilaPosicion({ p, q }: { p: any; q: any }) {
  const { recargar } = useSesion();
  const [modo, setModo] = useState<'' | 'stops' | 'cerrar'>('');
  const [sl, setSl] = useState(p.stop_loss ?? ''); const [sp, setSp] = useState(p.stop_profit ?? '');
  const [cant, setCant] = useState(String(p.cantidad));
  const [error, setError] = useState(''); const [ocupado, setOcupado] = useState(false);
  const ins = MAPA[p.simbolo]; const r = resultadoPosicion(p, q);
  const hacer = async (f: () => Promise<any>) => { setOcupado(true); setError(''); try { const x = await f(); if (x?.mensaje && x.orden?.estado !== 'ejecutada') setError(x.mensaje); else setModo(''); await recargar(); } catch (e: any) { setError(e.message); } finally { setOcupado(false); } };
  return (
    <>
      <tr data-testid={`posicion-${p.simbolo}`}>
        <td><Link href={`/valor/${p.simbolo}`} className="font-bold hover:underline">{p.simbolo}</Link><span className="block text-[11px] text-texto-2">{p.producto === 'cfd' ? `CFD ${p.lado === 'largo' ? 'compra' : 'venta'}` : 'Acciones'}</span></td>
        <td className="text-right num">{num(p.cantidad, ins?.clase === 'accion' ? 0 : 4)}</td>
        <td className="text-right num">{num(p.precio_medio, ins?.decimales ?? 2)}</td>
        <td className="text-right num">{num(r.actual, ins?.decimales ?? 2)}</td>
        <td className="text-right num">{p.producto === 'contado' ? din(r.valor) : <span title="Garantía">{din(p.garantia)}</span>}</td>
        <td className={`text-right num font-semibold ${signo(r.pnl)}`}>{din(r.pnl)}<span className="block text-[11px]">{pct(r.pct)}</span></td>
        <td className="text-xs num">{p.stop_loss ? `SL ${num(p.stop_loss, ins?.decimales)}` : <span className="text-baja">sin SL</span>}<br />{p.stop_profit ? `SP ${num(p.stop_profit, ins?.decimales)}` : '—'}</td>
        <td className="whitespace-nowrap text-right">
          <button className="boton px-2 py-1 text-xs" onClick={() => setModo(modo === 'stops' ? '' : 'stops')}>Stops</button>{' '}
          <button className="boton-primario px-2 py-1 text-xs" onClick={() => setModo(modo === 'cerrar' ? '' : 'cerrar')} data-testid={`cerrar-${p.simbolo}`}>Cerrar</button>
        </td>
      </tr>
      {modo && (
        <tr><td colSpan={8} className="bg-niebla">
          {modo === 'stops' ? (
            <div className="flex flex-wrap items-end gap-2">
              <label className="etiqueta">Stop loss<input className="campo mt-1 w-32" value={sl} onChange={(e) => setSl(e.target.value)} inputMode="decimal" /></label>
              <label className="etiqueta">Stop profit<input className="campo mt-1 w-32" value={sp} onChange={(e) => setSp(e.target.value)} inputMode="decimal" /></label>
              <button className="boton-primario" disabled={ocupado} onClick={() => hacer(() => api('posiciones/stops', { method: 'POST', body: { id: p.id, stop_loss: sl || null, stop_profit: sp || null } }))}>Aplicar nueva condición</button>
            </div>
          ) : (
            <div className="flex flex-wrap items-end gap-2">
              <label className="etiqueta">Cantidad a cerrar<input className="campo mt-1 w-32" value={cant} onChange={(e) => setCant(e.target.value)} inputMode="decimal" /></label>
              <button className="boton-primario" disabled={ocupado} onClick={() => hacer(() => api('posiciones/cerrar', { method: 'POST', body: { id: p.id, cantidad: Number(cant) === Number(p.cantidad) ? null : Number(cant) } }))} data-testid="confirmar-cierre">Confirmar cierre a mercado</button>
              <span className="text-xs text-texto-2">Resultado estimado: {din(r.pnl * (Number(cant) / p.cantidad || 0))} antes de comisión.</span>
            </div>
          )}
          {error && <div className="mt-2"><Aviso tipo="error">{error}</Aviso></div>}
        </td></tr>
      )}
    </>
  );
}

export function TablaPosiciones({ yo }: { yo: Yo }) {
  if (!yo.posiciones.length) return <p className="py-4 text-sm text-texto-2">No tienes posiciones abiertas. Busca un valor y lanza tu primera orden.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="tabla">
        <thead><tr><th>Valor</th><th className="text-right">Cantidad</th><th className="text-right">Precio medio</th><th className="text-right">Actual</th><th className="text-right">Valor / garantía</th><th className="text-right">Resultado</th><th>Stops</th><th /></tr></thead>
        <tbody>{yo.posiciones.map((p) => <FilaPosicion key={p.id} p={p} q={yo.cotizaciones[p.simbolo]} />)}</tbody>
      </table>
    </div>
  );
}

export function TablaPendientes({ yo }: { yo: Yo }) {
  const { recargar } = useSesion();
  const [error, setError] = useState('');
  if (!yo.pendientes.length) return <p className="py-4 text-sm text-texto-2">No hay órdenes en cola.</p>;
  return (
    <div className="overflow-x-auto">
      {error && <Aviso tipo="error">{error}</Aviso>}
      <table className="tabla">
        <thead><tr><th>#</th><th>Valor</th><th>Orden</th><th>Condición</th><th>Caduca</th><th>Estado</th><th /></tr></thead>
        <tbody>
          {yo.pendientes.map((o) => (
            <tr key={o.id} data-testid={`pendiente-${o.id}`}>
              <td>{o.id}</td>
              <td className="font-bold">{o.simbolo}</td>
              <td className="text-xs">{o.tipo === 'cierre' ? 'Cierre de posición' : `${o.sentido === 'compra' ? 'Compra' : 'Venta'} ${num(o.cantidad, 4)} ${o.producto === 'cfd' ? '(CFD)' : ''}`}</td>
              <td className="text-xs">{o.tipo === 'condicional' ? `${o.condicion === 'mayor' ? 'mayor de' : 'menor de'} ${o.precio_condicion}${o.precio_cancelar ? ` · cancelar en ${o.precio_cancelar}` : ''}` : 'a la apertura del mercado'}</td>
              <td className="text-xs">{o.fecha_limite ? fecha(o.fecha_limite) : '—'}</td>
              <td className="text-xs">{ESTADOS_ORDEN[o.estado]}</td>
              <td className="text-right"><button className="boton px-2 py-1 text-xs" onClick={async () => { setError(''); try { await api(`ordenes?id=${o.id}`, { method: 'DELETE' }); await recargar(); } catch (e: any) { setError(e.message); } }}>Cancelar esta operación</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-xs text-texto-2">Órdenes revisadas cada minuto con el mercado abierto (y siempre que abres la app).</p>
    </div>
  );
}
