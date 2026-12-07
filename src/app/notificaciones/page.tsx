'use client';
import Link from 'next/link';
import { ConSesion, Cargando, Aviso, Titulo } from '@/components/ui';
import { useSesion } from '@/components/Sesion';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { api } from '@/lib/cliente/api';
import { fecha } from '@/lib/cliente/formato';

function Notificaciones() {
  const { recargar: recargarYo } = useSesion();
  const { datos, error, recargar } = usarDatos<{ notificaciones: any[] }>('notificaciones');
  const leer = async () => { await api('notificaciones', { method: 'POST' }); recargar(); recargarYo(); };
  return (
    <div className="mx-auto max-w-3xl">
      <Titulo>Notificaciones</Titulo>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {!datos ? <Cargando /> : (<>
        {datos.notificaciones.some((n) => !n.leida) && <button className="boton mb-3" onClick={leer} data-testid="marcar-leidas">Marcar todas como leídas</button>}
        {datos.notificaciones.length === 0 ? <p className="tarjeta text-sm">No tienes notificaciones.</p> : (
          <ul className="space-y-2">{datos.notificaciones.map((n) => (
            <li key={n.id} className={`tarjeta text-sm ${n.leida ? '' : 'border-oro'}`}>
              {!n.leida && <span className="chip mr-2">Nueva</span>}
              {n.enlace ? <Link className="enlace" href={n.enlace}>{n.texto}</Link> : n.texto}
              <span className="float-right text-xs text-texto-2">{fecha(n.creada)}</span>
            </li>
          ))}</ul>
        )}
      </>)}
    </div>
  );
}
export default function Pagina() { return <ConSesion><Notificaciones /></ConSesion>; }
