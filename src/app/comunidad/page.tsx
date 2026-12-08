'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ConSesion, Cargando, Aviso, Titulo, Pestanas } from '@/components/ui';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { api } from '@/lib/cliente/api';
import { dinero, fecha, hace, num, pct, signo, MOTIVOS } from '@/lib/cliente/formato';

const ACC: Record<string, string> = { abrir: 'abre', ampliar: 'amplía', reducir: 'reduce', cerrar: 'cierra' };

function Muro() {
  const { datos, error } = usarDatos<{ muro: any[] }>('muro', 60000);
  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <Cargando />;
  if (!datos.muro.length) return <p className="tarjeta text-sm">Aquí verás tus operaciones y las de tus contactos (según la privacidad de cada uno). Añade contactos en la pestaña Contactos.</p>;
  return (
    <ul className="space-y-2" data-testid="muro">{datos.muro.map((o) => (
      <li key={o.id} className="tarjeta text-sm">
        <strong>{o.propia ? 'Tú' : <Link className="enlace" href={`/inversor/${o.usuario}`}>{o.usuario}</Link>}</strong> {ACC[o.accion]} {o.sentido === 'compra' ? 'compra' : 'venta'} de {num(o.cantidad, 4)} <Link className="enlace" href={`/valor/${o.simbolo}`}>{o.simbolo}</Link> ({o.producto.toUpperCase()}) a {num(o.precio, 4)}
        {o.resultado_eur != null && <> · resultado <span className={signo(o.resultado_eur)}>{dinero(o.resultado_eur, o.divisa === 'USD' ? 'USD' : 'EUR')}</span></>} · {MOTIVOS[o.motivo] ?? o.motivo}
        <span className="float-right text-xs text-texto-2" title={fecha(o.fecha)}>{hace(o.fecha)}</span>
      </li>
    ))}</ul>
  );
}

function Inversores() {
  const [q, setQ] = useState(''); const [b, setB] = useState('');
  const { datos, error } = usarDatos<{ inversores: any[] }>(`inversores${b ? `?q=${encodeURIComponent(b)}` : ''}`);
  return (
    <div className="space-y-3">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setB(q.trim()); }}><input className="campo" placeholder="Buscar por usuario o nombre" value={q} onChange={(e) => setQ(e.target.value)} /><button className="boton-primario">Buscar</button></form>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {!datos ? <Cargando /> : (
        <table className="tabla"><thead><tr><th>Usuario</th><th>Nombre</th><th>País</th><th>Rentabilidad</th><th>Desde</th></tr></thead>
          <tbody>{datos.inversores.map((u) => <tr key={u.usuario}><td><Link className="enlace" href={`/inversor/${u.usuario}`}>{u.usuario}</Link></td><td>{u.nombre ?? '—'}</td><td>{u.pais ?? '—'}</td><td className={signo(u.rentabilidad)}>{pct(u.rentabilidad)}</td><td>{fecha(u.desde, false)}</td></tr>)}</tbody></table>
      )}
    </div>
  );
}

function Contactos() {
  const { datos, error, recargar } = usarDatos<{ contactos: any[] }>('contactos');
  const [u, setU] = useState(''); const [msg, setMsg] = useState<{ t: 'ok' | 'error'; m: string } | null>(null);
  const hacer = async (p: Promise<unknown>, ok: string) => { setMsg(null); try { await p; setMsg({ t: 'ok', m: ok }); recargar(); } catch (e: any) { setMsg({ t: 'error', m: e.message }); } };
  return (
    <div className="space-y-3">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); hacer(api('contactos', { method: 'POST', body: { usuario: u.trim() } }), `${u.trim()} añadido a tus contactos.`).then(() => setU('')); }}>
        <input className="campo" placeholder="Usuario a añadir" value={u} onChange={(e) => setU(e.target.value)} required /><button className="boton-primario" data-testid="anadir-contacto">Añadir contacto</button>
      </form>
      {msg && <Aviso tipo={msg.t}>{msg.m}</Aviso>}{error && <Aviso tipo="error">{error}</Aviso>}
      {!datos ? <Cargando /> : datos.contactos.length === 0 ? <p className="text-sm text-texto-2">No tienes contactos. Los participantes de tus retos se añaden automáticamente.</p> : (
        <table className="tabla"><thead><tr><th>Usuario</th><th>Nombre</th><th>País</th><th></th></tr></thead>
          <tbody>{datos.contactos.map((c) => <tr key={c.usuario}><td><Link className="enlace" href={`/inversor/${c.usuario}`}>{c.usuario}</Link></td><td>{c.nombre ?? '—'}</td><td>{c.pais ?? '—'}</td>
            <td><button className="boton-peligro text-xs" onClick={() => hacer(api(`contactos?usuario=${encodeURIComponent(c.usuario)}`, { method: 'DELETE' }), `${c.usuario} eliminado de tus contactos.`)}>Quitar</button></td></tr>)}</tbody></table>
      )}
    </div>
  );
}

function Comunidad() {
  const [t, setT] = useState<'muro' | 'inversores' | 'contactos'>('muro');
  return (
    <div>
      <Titulo sub="Las operaciones que se muestran son virtuales y dependen de la privacidad elegida por cada usuario.">Comunidad</Titulo>
      <Pestanas opciones={[['muro', 'Tu Rincón'], ['inversores', 'Inversores'], ['contactos', 'Contactos']]} valor={t} cambiar={setT} />
      {t === 'muro' ? <Muro /> : t === 'inversores' ? <Inversores /> : <Contactos />}
    </div>
  );
}
export default function Pagina() { return <ConSesion><Comunidad /></ConSesion>; }
