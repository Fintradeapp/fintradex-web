'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Cargando, Aviso, Titulo } from '@/components/ui';
import { useSesion } from '@/components/Sesion';
import GraficoLinea from '@/components/GraficoLinea';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { api } from '@/lib/cliente/api';
import { dinero, fecha, num, signo } from '@/lib/cliente/formato';

const PRIV: Record<string, string> = { todos: 'Operaciones visibles para todos', contactos: 'Operaciones visibles solo para sus contactos', nadie: 'Operaciones privadas' };

export default function Inversor() {
  const { usuario } = useParams<{ usuario: string }>();
  const { sesion } = useSesion();
  const { datos, error } = usarDatos<any>(`inversores/${encodeURIComponent(usuario)}`);
  const { datos: cts, recargar } = usarDatos<{ contactos: any[] }>(sesion ? 'contactos' : null);
  const [msg, setMsg] = useState<{ t: 'ok' | 'error'; m: string } | null>(null);
  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <Cargando />;
  const { perfil: p, evolucion, operaciones, retos, es_yo } = datos;
  const mon = datos.divisa === 'USD' ? 'USD' : 'EUR';
  const eur = (n: number | null | undefined) => dinero(n, mon); // importes en la moneda de su cuenta
  const esContacto = cts?.contactos.some((c) => c.usuario.toLowerCase() === p.usuario.toLowerCase());
  const cambiar = async () => {
    setMsg(null);
    try {
      if (esContacto) await api(`contactos?usuario=${encodeURIComponent(p.usuario)}`, { method: 'DELETE' }); else await api('contactos', { method: 'POST', body: { usuario: p.usuario } });
      setMsg({ t: 'ok', m: esContacto ? 'Contacto eliminado.' : 'Contacto añadido.' }); recargar();
    } catch (e: any) { setMsg({ t: 'error', m: e.message }); }
  };
  return (
    <div className="space-y-4">
      <Titulo sub={<>{p.nombre ? `${p.nombre} · ` : ''}{p.pais ?? 'País no indicado'} · en FintradeX desde {fecha(p.desde, false)} · {retos} retos · {PRIV[p.privacidad_ops]}</>}>{p.usuario}</Titulo>
      {p.bio && <p className="tarjeta text-sm">{p.bio}</p>}
      {msg && <Aviso tipo={msg.t}>{msg.m}</Aviso>}
      {sesion && !es_yo && cts && <button className={esContacto ? 'boton' : 'boton-oro'} onClick={cambiar}>{esContacto ? 'Quitar de mis contactos' : 'Añadir a mis contactos'}</button>}
      {es_yo && <Link className="boton" href="/cuenta">Editar mi perfil</Link>}
      <section className="tarjeta">
        <h2 className="subtitulo mb-2">Evolución de la cartera virtual</h2>
        {evolucion.length < 2 ? <p className="text-sm text-texto-2">No hay datos visibles suficientes.</p> : <GraficoLinea series={[
          { nombre: 'Valor', color: '#0B1F3A', puntos: evolucion.map((x: any) => ({ t: x.t, v: Number(x.valor) })) },
          { nombre: 'Capital aportado', color: '#C9A227', discontinua: true, puntos: evolucion.map((x: any) => ({ t: x.t, v: Number(x.depositos) })) },
        ]} />}
      </section>
      <section className="tarjeta">
        <h2 className="subtitulo mb-2">Últimas operaciones visibles</h2>
        {operaciones.length === 0 ? <p className="text-sm text-texto-2">No hay operaciones visibles (por privacidad o porque aún no ha operado).</p> : (
          <table className="tabla"><thead><tr><th>Fecha</th><th>Valor</th><th>Producto</th><th>Acción</th><th>Cantidad</th><th>Precio</th><th>Resultado</th></tr></thead>
            <tbody>{operaciones.map((o: any, i: number) => <tr key={i}><td>{fecha(o.fecha)}</td><td><Link className="enlace" href={`/valor/${o.simbolo}`}>{o.simbolo}</Link></td><td>{o.producto.toUpperCase()}</td><td>{o.accion} · {o.sentido}</td><td>{num(o.cantidad, 4)}</td><td>{num(o.precio, 4)}</td><td className={signo(o.resultado_eur)}>{o.resultado_eur == null ? '—' : eur(o.resultado_eur)}</td></tr>)}</tbody></table>
        )}
      </section>
    </div>
  );
}
