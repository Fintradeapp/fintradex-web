'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent, type ReactNode } from 'react';
import { ConSesion, Aviso, Titulo } from '@/components/ui';
import { useSesion } from '@/components/Sesion';
import { api } from '@/lib/cliente/api';
import { supabase, errorAuth, urlSitio } from '@/lib/cliente/supabase';
import { din, dinero } from '@/lib/cliente/formato';
import BarraCapital, { CAPITAL_DEFECTO, type Moneda } from '@/components/BarraCapital';
import { PAISES, validarPassword } from '@/lib/paises';
import ConectorClaude from '@/components/ConectorClaude';

type Msg = { t: 'ok' | 'error'; m: string } | null;
function Bloque({ id, titulo, children }: { id?: string; titulo: string; children: ReactNode }) {
  return <section id={id} className="tarjeta space-y-3"><h2 className="subtitulo">{titulo}</h2>{children}</section>;
}
const useAccion = () => {
  const [msg, setMsg] = useState<Msg>(null); const [ocupado, setOcupado] = useState(false);
  const correr = async (f: () => Promise<string>) => { setMsg(null); setOcupado(true); try { setMsg({ t: 'ok', m: await f() }); } catch (e: any) { setMsg({ t: 'error', m: e.message }); } finally { setOcupado(false); } };
  return { msg, ocupado, correr };
};

function Cuenta() {
  const { yo, recargar, salir, cambiarCuenta } = useSesion();
  const router = useRouter();
  const p = yo!.perfil!;
  const [perfil, setPerfil] = useState({ nombre: p.nombre ?? '', pais: p.pais ?? '', bio: p.bio ?? '' });
  const [priv, setPriv] = useState({ privacidad_ops: p.privacidad_ops, retraso_horas: p.retraso_horas, emails_avisos: p.emails_avisos });
  const [com, setCom] = useState(false);
  const [pw, setPw] = useState({ a: '', b: '' }); const [email, setEmail] = useState('');
  const [importe, setImporte] = useState('1000'); const [conf, setConf] = useState('');
  const [nuevo, setNuevo] = useState<{ capital: number; moneda: Moneda } | null>(null);
  const a1 = useAccion(), a2 = useAccion(), a3 = useAccion(), a4 = useAccion(), a5 = useAccion(), a6 = useAccion();
  const guardar = (body: object) => async () => { await api('cuenta/perfil', { method: 'PATCH', body }); await recargar(); return 'Cambios guardados.'; };
  const sub = (f: () => void) => (e: FormEvent) => { e.preventDefault(); f(); };

  const exportar = async () => {
    const d = await api('cuenta/exportar');
    const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `fintradex-mis-datos-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(url);
    return 'Descarga iniciada.';
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Titulo sub={<>Conectado como <strong>{p.usuario}</strong> · {yo!.email} · <Link className="enlace" href={`/inversor/${p.usuario}`}>Ver mi perfil público</Link></>}>Mi cuenta</Titulo>

      <Bloque titulo="Perfil">
        <form className="space-y-3" onSubmit={sub(() => a1.correr(guardar(perfil)))}>
          <label className="block"><span className="etiqueta">Nombre (opcional, público)</span><input className="campo" maxLength={64} value={perfil.nombre} onChange={(e) => setPerfil({ ...perfil, nombre: e.target.value })} /></label>
          <label className="block"><span className="etiqueta">País</span><select className="campo" value={perfil.pais} onChange={(e) => setPerfil({ ...perfil, pais: e.target.value })}><option value="">Sin indicar</option>{PAISES.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className="block"><span className="etiqueta">Presentación (pública, máx. 280)</span><textarea className="campo" rows={3} maxLength={280} value={perfil.bio} onChange={(e) => setPerfil({ ...perfil, bio: e.target.value })} /></label>
          {a1.msg && <Aviso tipo={a1.msg.t}>{a1.msg.m}</Aviso>}<button className="boton-primario" disabled={a1.ocupado}>Guardar perfil</button>
        </form>
      </Bloque>

      <Bloque id="privacidad" titulo="Privacidad y avisos">
        <form className="space-y-3" onSubmit={sub(() => a2.correr(guardar({ ...priv, comunicaciones: com })))}>
          <label className="block"><span className="etiqueta">¿Quién puede ver mis operaciones?</span>
            <select className="campo" value={priv.privacidad_ops} onChange={(e) => setPriv({ ...priv, privacidad_ops: e.target.value })} data-testid="privacidad-ops">
              <option value="todos">Todos los usuarios</option><option value="contactos">Solo mis contactos</option><option value="nadie">Nadie</option></select></label>
          <label className="block"><span className="etiqueta">Retrasar la publicación de mis operaciones (horas, 0–168)</span><input type="number" min={0} max={168} step={1} className="campo" value={priv.retraso_horas} onChange={(e) => setPriv({ ...priv, retraso_horas: Number(e.target.value) })} /></label>
          <label className="flex gap-2 text-sm"><input type="checkbox" checked={priv.emails_avisos} onChange={(e) => setPriv({ ...priv, emails_avisos: e.target.checked })} />Quiero recibir por email los avisos del servicio (órdenes ejecutadas, retos). De momento los avisos solo aparecen en Notificaciones; el envío por email llegará más adelante.</label>
          <label className="flex gap-2 text-sm"><input type="checkbox" checked={com} onChange={(e) => setCom(e.target.checked)} />Acepto recibir comunicaciones comerciales de FintradeX (opcional; puedes retirarlo cuando quieras desmarcando y guardando).</label>
          <p className="text-xs text-texto-2">Más información en la <Link className="enlace" href="/legal/privacidad">política de privacidad</Link>.</p>
          {a2.msg && <Aviso tipo={a2.msg.t}>{a2.msg.m}</Aviso>}<button className="boton-primario" disabled={a2.ocupado}>Guardar privacidad</button>
        </form>
      </Bloque>

      <Bloque titulo="Acceso">
        <form className="space-y-2" onSubmit={sub(() => a3.correr(async () => {
          const v = validarPassword(pw.a); if (v) throw new Error(v); if (pw.a !== pw.b) throw new Error('Las contraseñas no coinciden.');
          const { error } = await supabase().auth.updateUser({ password: pw.a }); if (error) throw new Error(errorAuth(error)); setPw({ a: '', b: '' }); return 'Contraseña cambiada.';
        }))}>
          <input type="password" className="campo" placeholder="Nueva contraseña" autoComplete="new-password" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} required />
          <input type="password" className="campo" placeholder="Repite la contraseña" autoComplete="new-password" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} required />
          {a3.msg && <Aviso tipo={a3.msg.t}>{a3.msg.m}</Aviso>}<button className="boton" disabled={a3.ocupado}>Cambiar contraseña</button>
        </form>
        <form className="space-y-2 border-t border-linea pt-3" onSubmit={sub(() => a4.correr(async () => {
          const { error } = await supabase().auth.updateUser({ email }, { emailRedirectTo: urlSitio('/auth/confirmado') }); if (error) throw new Error(errorAuth(error));
          return 'Te hemos enviado un email de confirmación. El cambio se aplica cuando lo confirmes.';
        }))}>
          <input type="email" className="campo" placeholder="Nuevo email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          {a4.msg && <Aviso tipo={a4.msg.t}>{a4.msg.m}</Aviso>}<button className="boton" disabled={a4.ocupado}>Cambiar email</button>
        </form>
      </Bloque>

      <Bloque id="capital" titulo="Capital virtual">
        {!yo!.principal ? (
          <div className="space-y-2 text-sm" data-testid="capital-reto">
            <p>Ahora estás viendo la cartera del reto «{yo!.reto?.nombre}». En los retos todos compiten con el mismo capital, así que no se puede añadir capital ni reiniciar esa cartera.</p>
            <button type="button" className="boton" onClick={() => cambiarCuenta(null)}>Volver a mi cuenta principal</button>
          </div>
        ) : <>
        <p className="text-sm">Valor actual de la cartera: <strong>{din(yo!.estado.valor)}</strong> · Capital aportado: {din(yo!.estado.depositos)}. Añadir capital no cuenta como rentabilidad.</p>
        <form className="flex flex-wrap gap-2" onSubmit={sub(() => a5.correr(async () => { await api('cuenta/capital', { method: 'POST', body: { importe: Number(importe) } }); await recargar(); return `${din(Number(importe))} virtuales añadidos.`; }))}>
          <input type="number" min={1} step="any" className="campo w-40" value={importe} onChange={(e) => setImporte(e.target.value)} required /><button className="boton-oro" disabled={a5.ocupado}>Añadir capital virtual</button>
        </form>
        <div className="mt-4 space-y-2 border-t border-linea pt-4" data-testid="reiniciar">
          <h3 className="text-sm font-bold text-marino">Reiniciar la cuenta</h3>
          <p className="text-xs text-texto-2">Empiezas de cero con el capital y la moneda que elijas. Se cierran las posiciones, se cancelan las órdenes y se borra el historial de tu cuenta principal.</p>
          {(() => {
            const k = nuevo ?? { capital: Number(yo!.cuenta?.capital_inicial) || CAPITAL_DEFECTO, moneda: (yo!.cuenta?.divisa ?? 'EUR') as Moneda };
            return <>
              <BarraCapital capital={k.capital} moneda={k.moneda} cambiar={(capital, moneda) => setNuevo({ capital, moneda })} id="reset-capital" />
              <button type="button" className="boton-peligro" disabled={a5.ocupado} data-testid="reiniciar-cuenta"
                onClick={() => confirm(`Tu cuenta principal empezará de nuevo con ${dinero(k.capital, k.moneda, 0)} virtuales. Se cerrarán posiciones, se cancelarán órdenes y se borrará su historial. Saldrás de los retos ya empezados que usan la cuenta principal (las carteras propias de los retos no cambian). ¿Continuar?`) && a5.correr(async () => { await api('cuenta/reset', { method: 'POST', body: { capital: k.capital, divisa: k.moneda } }); setNuevo(null); await recargar(); return `Cuenta reiniciada con ${dinero(k.capital, k.moneda, 0)} virtuales.`; })}>Reiniciar con {dinero(k.capital, k.moneda, 0)}</button>
            </>;
          })()}
        </div>
        {a5.msg && <Aviso tipo={a5.msg.t}>{a5.msg.m}</Aviso>}
      </>}
      </Bloque>

      <Bloque id="claude" titulo="Conectar con Claude (solo lectura)">
        {!yo!.principal && <p className="text-xs text-texto-2">El conector lee siempre tu cuenta principal, no la cartera del reto que estás viendo.</p>}
        <ConectorClaude />
      </Bloque>

      <Bloque titulo="Mis datos (RGPD)">
        <p className="text-sm">Puedes descargar una copia de todos tus datos (derecho de acceso y portabilidad) o eliminar tu cuenta y todos sus datos (derecho de supresión).</p>
        <button className="boton" onClick={() => a6.correr(exportar)} disabled={a6.ocupado} data-testid="exportar">Descargar mis datos (JSON)</button>
        <div className="space-y-2 border-t border-linea pt-3">
          <label className="block"><span className="etiqueta">Para eliminar tu cuenta escribe ELIMINAR</span><input className="campo" value={conf} onChange={(e) => setConf(e.target.value)} /></label>
          <button className="boton-peligro" disabled={conf !== 'ELIMINAR' || a6.ocupado} data-testid="eliminar-cuenta" onClick={() => a6.correr(async () => {
            await api('cuenta', { method: 'DELETE', body: { confirmar: conf } }); await salir(); router.push('/'); return 'Cuenta eliminada.';
          })}>Eliminar mi cuenta definitivamente</button>
        </div>
        {a6.msg && <Aviso tipo={a6.msg.t}>{a6.msg.m}</Aviso>}
      </Bloque>
    </div>
  );
}
export default function Pagina() { return <ConSesion><Cuenta /></ConSesion>; }
