'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ConSesion, Cargando, Pestanas, Titulo } from '@/components/ui';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { eur, num, fecha, signo, ESTADOS_ORDEN, MOTIVOS } from '@/lib/cliente/formato';

function Historial() {
  const { datos, cargando } = usarDatos<any>('historial?n=500');
  const [tab, setTab] = useState<'operaciones' | 'ordenes' | 'movimientos'>('operaciones');
  if (cargando || !datos) return <Cargando />;
  return (
    <div>
      <Titulo sub={<>Todas tus operaciones ejecutadas, órdenes y movimientos de capital. <Link href="/simulador" className="enlace">Volver a Mi Cartera</Link></>}>Historial</Titulo>
      <div className="tarjeta">
        <Pestanas valor={tab} cambiar={setTab} opciones={[['operaciones', `Operaciones (${datos.total_operaciones})`], ['ordenes', 'Órdenes'], ['movimientos', 'Capital']]} />
        <div className="overflow-x-auto">
          {tab === 'operaciones' && (datos.operaciones.length ? (
            <table className="tabla"><thead><tr><th>Fecha</th><th>Valor</th><th>Operación</th><th className="text-right">Cantidad</th><th className="text-right">Precio</th><th className="text-right">Importe</th><th className="text-right">Comisión</th><th className="text-right">Resultado</th><th>Motivo</th></tr></thead>
              <tbody>{datos.operaciones.map((o: any) => (
                <tr key={o.id}><td className="text-xs">{fecha(o.fecha)}</td><td className="font-bold">{o.simbolo}</td><td className="text-xs">{o.sentido === 'compra' ? 'Compra' : 'Venta'} {o.producto === 'cfd' ? 'CFD' : ''} · {o.accion}</td><td className="text-right num">{num(o.cantidad, 4)}</td><td className="text-right num">{num(o.precio, 4)}</td><td className="text-right num">{eur(o.importe_eur)}</td><td className="text-right num">{eur(o.comision)}</td><td className={`text-right num ${signo(o.resultado_eur)}`}>{o.resultado_eur == null ? '—' : eur(o.resultado_eur)}</td><td className="text-xs">{MOTIVOS[o.motivo] ?? o.motivo}{o.nota && <span className="block text-texto-2" title={o.nota}>📝 {o.nota.slice(0, 40)}</span>}</td></tr>
              ))}</tbody></table>
          ) : <p className="py-4 text-sm text-texto-2">Aún no has hecho ninguna operación.</p>)}
          {tab === 'ordenes' && (
            <table className="tabla"><thead><tr><th>#</th><th>Creada</th><th>Valor</th><th>Orden</th><th>Estado</th><th>Detalle</th></tr></thead>
              <tbody>{datos.ordenes.map((o: any) => (
                <tr key={o.id}><td>{o.id}</td><td className="text-xs">{fecha(o.creada)}</td><td className="font-bold">{o.simbolo}</td><td className="text-xs">{o.tipo === 'cierre' ? 'Cierre' : `${o.sentido} ${num(o.cantidad, 4)} ${o.tipo}`}{o.condicion ? ` (${o.condicion} de ${o.precio_condicion})` : ''}</td><td className="text-xs font-semibold">{ESTADOS_ORDEN[o.estado]}</td><td className="text-xs">{o.estado === 'ejecutada' ? `a ${num(o.precio_ejecucion, 4)} el ${fecha(o.ejecutada)}` : o.motivo ?? ''}</td></tr>
              ))}</tbody></table>
          )}
          {tab === 'movimientos' && (
            <table className="tabla"><thead><tr><th>Fecha</th><th>Movimiento</th><th className="text-right">Importe</th></tr></thead>
              <tbody>{datos.movimientos.map((m: any, i: number) => <tr key={i}><td className="text-xs">{fecha(m.fecha)}</td><td>{{ inicial: 'Capital inicial', deposito: 'Nuevo depósito virtual', reset: 'Cuenta reseteada' }[m.tipo as string]}</td><td className="text-right num">{eur(m.importe)}</td></tr>)}</tbody></table>
          )}
        </div>
      </div>
    </div>
  );
}
export default function Pagina() { return <ConSesion><Historial /></ConSesion>; }
