'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { ConSesion, Cargando, Aviso, Titulo } from '@/components/ui';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { api } from '@/lib/cliente/api';
import { fecha, pct, signo } from '@/lib/cliente/formato';

const ESTADO: Record<string, string> = { no_empezado: 'No empezado', activo: 'En curso', concluido: 'Concluido' };

function Reto() {
  const { codigo } = useParams<{ codigo: string }>();
  const { datos, error, recargar } = usarDatos<any>(`retos/${encodeURIComponent(codigo)}`, 60000);
  const { datos: cts, recargar: recargarContactos } = usarDatos<{ contactos: any[] }>('contactos');
  const [msg, setMsg] = useState<{ t: 'ok' | 'error'; m: string } | null>(null);
  const [inv, setInv] = useState('');
  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <Cargando />;
  const { reto, estado, participo, ranking } = datos;
  const accion = async (ruta: string, ok: string, body?: object) => {
    setMsg(null);
    try { await api(`retos/${encodeURIComponent(codigo)}/${ruta}`, { method: 'POST', body }); setMsg({ t: 'ok', m: ok }); recargar(); recargarContactos(); }
    catch (e: any) { setMsg({ t: 'error', m: e.message }); }
  };
  const enlace = typeof window !== 'undefined' ? `${location.origin}/retos/${codigo}` : '';
  return (
    <div className="space-y-4">
      <Titulo sub={<>Creado por {reto.creador} · {fecha(reto.inicio)} → {fecha(reto.fin)} · <strong>{ESTADO[estado]}</strong></>}>{reto.nombre}</Titulo>
      {msg && <Aviso tipo={msg.t}>{msg.m}</Aviso>}
      <div className="flex flex-wrap gap-2">
        {!participo && estado !== 'concluido' && <button className="boton-oro" onClick={() => accion('unirse', 'Te has unido al reto.')} data-testid="unirse">Unirme al reto</button>}
        {participo && estado !== 'concluido' && <button className="boton-peligro" onClick={() => confirm('¿Seguro que quieres abandonar el reto?') && accion('salir', 'Has abandonado el reto.')}>Abandonar reto</button>}
        {participo && <button className="boton" onClick={() => navigator.clipboard.writeText(enlace).then(() => setMsg({ t: 'ok', m: 'Enlace copiado.' }), () => setMsg({ t: 'error', m: `Copia este enlace: ${enlace}` }))}>Copiar enlace de invitación</button>}
        <Link className="boton" href="/retos">Mis retos</Link>
      </div>
      {participo && estado !== 'concluido' && (
        <div className="tarjeta flex flex-wrap items-end gap-2">
          <label className="grow"><span className="etiqueta">Invitar a un contacto</span>
            <select className="campo" value={inv} onChange={(e) => setInv(e.target.value)}><option value="">Elige un contacto…</option>{cts?.contactos.map((c) => <option key={c.usuario}>{c.usuario}</option>)}</select></label>
          <button className="boton-primario" disabled={!inv} onClick={() => accion('invitar', `Invitación enviada a ${inv}.`, { usuario: inv })}>Invitar</button>
          {cts && cts.contactos.length === 0 && <p className="w-full text-xs text-texto-2">No tienes contactos todavía: comparte el enlace.</p>}
        </div>
      )}
      <section className="tarjeta">
        <h2 className="subtitulo mb-2">Clasificación</h2>
        {estado === 'no_empezado' && <p className="mb-2 text-sm text-texto-2">El reto aún no ha empezado. La rentabilidad se mide desde el valor de cada cartera al inicio del reto.</p>}
        <table className="tabla" data-testid="ranking-reto">
          <thead><tr><th>#</th><th>Inversor</th><th>Rentabilidad</th><th>Unido</th></tr></thead>
          <tbody>{ranking.map((r: any, i: number) => (
            <tr key={r.usuario} className={r.yo ? 'bg-oro-claro' : ''}><td>{i + 1}</td><td><Link className="enlace" href={`/inversor/${r.usuario}`}>{r.usuario}</Link></td><td className={signo(r.rentabilidad)}>{r.rentabilidad == null ? '—' : pct(r.rentabilidad)}</td><td>{fecha(r.unido, false)}</td></tr>
          ))}</tbody>
        </table>
      </section>
    </div>
  );
}
export default function Pagina() { return <ConSesion><Reto /></ConSesion>; }
