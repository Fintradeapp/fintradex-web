'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ConSesion, Cargando, Aviso, Titulo } from '@/components/ui';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { api } from '@/lib/cliente/api';
import { dinero, fecha } from '@/lib/cliente/formato';
import { useSesion } from '@/components/Sesion';
import { useRouter } from 'next/navigation';

const aLocal = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
const estadoDe = (r: any) => { const a = Date.now(); return a < +new Date(r.inicio) ? 'No empezado' : a < +new Date(r.fin) ? 'En curso' : 'Concluido'; };

function Retos() {
  const { datos, error, recargar } = usarDatos<{ retos: any[] }>('retos');
  const man = new Date(); man.setDate(man.getDate() + 1); man.setHours(9, 0, 0, 0);
  const fin = new Date(man); fin.setDate(fin.getDate() + 30);
  const [f, setF] = useState({ nombre: '', inicio: aLocal(man), fin: aLocal(fin), capital: '10000', divisa: 'EUR' as 'EUR' | 'USD' });
  const { cambiarCuenta } = useSesion();
  const router = useRouter();
  const operar = async (id: string) => { await cambiarCuenta(id); router.push('/simulador'); };
  const [msg, setMsg] = useState<{ t: 'ok' | 'error'; m: string } | null>(null);
  const [codigo, setCodigo] = useState('');
  const crear = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(null);
    const capital = Number(f.capital.replace(/\./g, '').replace(',', '.'));
    if (!(capital >= 500 && capital <= 100000)) return setMsg({ t: 'error', m: 'El capital inicial debe estar entre 500 y 100.000.' });
    try {
      const r = await api<{ reto: any }>('retos', { method: 'POST', body: { nombre: f.nombre, inicio: new Date(f.inicio).toISOString(), fin: new Date(f.fin).toISOString(), capital, divisa: f.divisa } });
      setMsg({ t: 'ok', m: `Reto «${r.reto.nombre}» creado. Comparte el enlace para que se unan.` }); setF({ ...f, nombre: '' }); recargar();
    } catch (e: any) { setMsg({ t: 'error', m: e.message }); }
  };
  return (
    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <section>
        <Titulo sub="Compite con otros inversores durante un periodo. Cada reto tiene su propia cartera: todos empiezan con el mismo capital virtual (de 500 a 100.000, en euros o dólares) y gana quien obtenga más rentabilidad.">Retos</Titulo>
        {error && <Aviso tipo="error">{error}</Aviso>}
        {!datos ? <Cargando /> : datos.retos.length === 0 ? <p className="tarjeta text-sm">Aún no participas en ningún reto. Crea uno o únete con un enlace o código.</p> : (
          <table className="tabla">
            <thead><tr><th>Reto</th><th>Creador</th><th>Capital</th><th>Inicio</th><th>Fin</th><th>Estado</th><th>Participantes</th><th></th></tr></thead>
            <tbody>{datos.retos.map((r) => (
              <tr key={r.id}><td><Link className="enlace" href={`/retos/${r.codigo}`}>{r.nombre}</Link></td><td>{r.creador}</td>
                <td>{r.capital != null ? dinero(r.capital, r.divisa, 0) : <span className="text-xs text-texto-2">Cuenta principal</span>}</td>
                <td>{fecha(r.inicio)}</td><td>{fecha(r.fin)}</td><td>{estadoDe(r)}</td><td>{r.participantes}</td>
                <td>{r.cuenta_id && <button className="boton text-xs" onClick={() => operar(r.cuenta_id)} data-testid={`operar-${r.codigo}`}>{estadoDe(r) === 'Concluido' ? 'Ver cartera' : 'Ir a su cartera'}</button>}</td></tr>
            ))}</tbody>
          </table>
        )}
      </section>
      <aside className="space-y-4">
        <form onSubmit={crear} className="tarjeta space-y-3" data-testid="crear-reto">
          <h2 className="subtitulo">Crear un reto</h2>
          <label className="block"><span className="etiqueta">Nombre</span><input className="campo" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} maxLength={64} required /></label>
          <label className="block"><span className="etiqueta">Inicio</span><input type="datetime-local" className="campo" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} required /></label>
          <label className="block"><span className="etiqueta">Fin</span><input type="datetime-local" className="campo" value={f.fin} onChange={(e) => setF({ ...f, fin: e.target.value })} required /></label>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <label className="block"><span className="etiqueta">Capital inicial (de 500 a 100.000)</span>
              <input type="number" inputMode="decimal" min={500} max={100000} step={100} className="campo" value={f.capital} onChange={(e) => setF({ ...f, capital: e.target.value })} required data-testid="reto-capital" /></label>
            <label className="block"><span className="etiqueta">Moneda</span>
              <select className="campo" value={f.divisa} onChange={(e) => setF({ ...f, divisa: e.target.value as 'EUR' | 'USD' })} data-testid="reto-divisa"><option value="EUR">Euros (€)</option><option value="USD">Dólares ($)</option></select></label>
          </div>
          <p className="text-xs text-texto-2">Cada participante recibe una cartera nueva, solo para este reto, con este capital virtual. Se puede operar en ella desde el inicio hasta el fin del reto. Tu cuenta principal no cambia.</p>
          {msg && <Aviso tipo={msg.t}>{msg.m}</Aviso>}
          <button className="boton-oro w-full">Crear reto</button>
        </form>
        <div className="tarjeta space-y-2">
          <h2 className="subtitulo">Unirse con un código</h2>
          <input className="campo" placeholder="Código del reto" value={codigo} onChange={(e) => setCodigo(e.target.value.trim())} />
          <Link className={`boton w-full ${codigo ? '' : 'pointer-events-none opacity-50'}`} href={`/retos/${encodeURIComponent(codigo)}`}>Ver reto</Link>
        </div>
      </aside>
    </div>
  );
}
export default function Pagina() { return <ConSesion><Retos /></ConSesion>; }
