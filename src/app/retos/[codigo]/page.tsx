'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { ConSesion, Cargando, Aviso, Titulo } from '@/components/ui';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { api } from '@/lib/cliente/api';
import { dinero, fecha, pct, signo } from '@/lib/cliente/formato';
import { useSesion } from '@/components/Sesion';
import { useRouter } from 'next/navigation';

const ESTADO: Record<string, string> = { no_empezado: 'No empezado', activo: 'En curso', concluido: 'Concluido' };

function Reto() {
  const { codigo } = useParams<{ codigo: string }>();
  const { datos, error, recargar } = usarDatos<any>(`retos/${encodeURIComponent(codigo)}`, 60000);
  const { datos: cts, recargar: recargarContactos } = usarDatos<{ contactos: any[] }>('contactos');
  const [msg, setMsg] = useState<{ t: 'ok' | 'error'; m: string } | null>(null);
  const [inv, setInv] = useState('');
  const { cambiarCuenta } = useSesion();
  const router = useRouter();
  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <Cargando />;
  const { reto, estado, participo, ranking } = datos;
  const propio = reto.capital != null;
  const miCuenta = ranking.find((r: any) => r.yo)?.cuenta_id as string | undefined;
  const accion = async (ruta: string, ok: string, body?: object) => {
    setMsg(null);
    try { await api(`retos/${encodeURIComponent(codigo)}/${ruta}`, { method: 'POST', body }); setMsg({ t: 'ok', m: ok }); recargar(); recargarContactos(); }
    catch (e: any) { setMsg({ t: 'error', m: e.message }); }
  };
  const enlace = typeof window !== 'undefined' ? `${location.origin}/retos/${codigo}` : '';
  return (
    <div className="space-y-4">
      <Titulo sub={<>Creado por {reto.creador} · {fecha(reto.inicio)} → {fecha(reto.fin)} · <strong>{ESTADO[estado]}</strong>{propio && <> · Capital inicial <strong>{dinero(reto.capital, reto.divisa, 0)}</strong> por participante</>}</>}>{reto.nombre}</Titulo>
      {propio
        ? <p className="tarjeta text-sm">Cada participante tiene una <strong>cartera propia para este reto</strong>, con {dinero(reto.capital, reto.divisa, 0)} virtuales en {reto.divisa === 'USD' ? 'dólares' : 'euros'}. Se opera en ella entre el inicio y el fin del reto, con los mismos valores del simulador (precios simulados y reales, cada uno marcado). No se puede añadir capital ni resetear. Gana la mayor rentabilidad.</p>
        : <p className="tarjeta text-sm text-texto-2">Reto creado antes de las carteras propias: compara la rentabilidad de la cuenta principal de cada participante.</p>}
      {msg && <Aviso tipo={msg.t}>{msg.m}</Aviso>}
      <div className="flex flex-wrap gap-2">
        {!participo && estado !== 'concluido' && <button className="boton-oro" onClick={() => accion('unirse', propio ? `Te has unido al reto: tienes una cartera nueva con ${dinero(reto.capital, reto.divisa, 0)} virtuales.` : 'Te has unido al reto.')} data-testid="unirse">Unirme al reto</button>}
        {participo && miCuenta && <button className="boton-oro" onClick={async () => { await cambiarCuenta(miCuenta); router.push('/simulador'); }} data-testid="operar-reto">{estado === 'concluido' ? 'Ver mi cartera del reto' : estado === 'activo' ? 'Operar en mi cartera del reto' : 'Ver mi cartera del reto'}</button>}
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
        {estado === 'no_empezado' && <p className="mb-2 text-sm text-texto-2">El reto aún no ha empezado. {propio ? 'Todos empiezan con el mismo capital.' : 'La rentabilidad se mide desde el valor de cada cartera al inicio del reto.'}</p>}
        {estado === 'concluido' && propio && <p className="mb-2 text-sm text-texto-2">Resultado final: valor de cada cartera con los precios de la hora de fin del reto.</p>}
        <table className="tabla" data-testid="ranking-reto">
          <thead><tr><th>#</th><th>Inversor</th>{propio && <th className="text-right">Valor de la cartera</th>}<th>Rentabilidad</th><th>Unido</th></tr></thead>
          <tbody>{ranking.map((r: any, i: number) => (
            <tr key={r.usuario} className={r.yo ? 'bg-oro-claro' : ''}><td>{i + 1}</td><td><Link className="enlace" href={`/inversor/${r.usuario}`}>{r.usuario}</Link></td>{propio && <td className="text-right num">{r.valor == null ? '—' : dinero(r.valor, reto.divisa)}</td>}<td className={signo(r.rentabilidad)}>{r.rentabilidad == null ? '—' : pct(r.rentabilidad)}</td><td>{fecha(r.unido, false)}</td></tr>
          ))}</tbody>
        </table>
      </section>
    </div>
  );
}
export default function Pagina() { return <ConSesion><Reto /></ConSesion>; }
