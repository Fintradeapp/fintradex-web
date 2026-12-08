'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useSesion } from '@/components/Sesion';
import { Aviso, Cargando } from '@/components/ui';
import Mascota from '@/components/Mascota';
import { useEnlaceAuth } from '@/lib/cliente/enlaceAuth';
import { supabase, errorAuth, urlSitio } from '@/lib/cliente/supabase';

function Reenviar() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg({ ok: false, t: 'Introduce un correo electrónico válido.' });
    setEnviando(true);
    const { error } = await supabase().auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: urlSitio('/auth/confirmado') } });
    setEnviando(false);
    setMsg(error ? { ok: false, t: errorAuth(error) } : { ok: true, t: 'Si la cuenta está pendiente de activar, te hemos enviado un correo nuevo. Revisa también la carpeta de spam.' });
  };
  return (
    <form onSubmit={enviar} className="mt-4 space-y-2 text-left" noValidate>
      <label className="etiqueta" htmlFor="c-email">¿Aún no has activado la cuenta? Pide un correo nuevo</label>
      <div className="flex gap-2">
        <input id="c-email" type="email" className="campo" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="tu@correo.com" data-testid="c-email" />
        <button className="boton" disabled={enviando} data-testid="c-reenviar">{enviando ? 'Enviando…' : 'Reenviar'}</button>
      </div>
      {msg && <Aviso tipo={msg.ok ? 'ok' : 'error'}>{msg.t}</Aviso>}
    </form>
  );
}

export default function Confirmado() {
  const r = useEnlaceAuth();
  const { sesion, cargando } = useSesion();
  if (r.estado === 'procesando' || cargando) return <Cargando texto="Activando tu cuenta…" />;

  const ok = r.estado === 'ok' || (r.estado === 'sin_enlace' && sesion);
  return (
    <div className="tarjeta mx-auto mt-8 max-w-md text-center" data-testid="confirmado" data-estado={ok ? 'ok' : r.estado}>
      <Mascota tam={90} animo={ok ? 'feliz' : 'pensando'} />
      {ok ? (
        <>
          <h1 className="subtitulo mt-2">{r.estado === 'ok' && r.tipo === 'email_change' ? 'Tu nuevo correo está confirmado' : r.estado === 'ok' && r.tipo === 'code' ? '¡Ya has entrado en FintradeX!' : '¡Bienvenido a FintradeX! Tu cuenta está activada.'}</h1>
          <p className="mt-2 text-sm text-texto-2">Ya tienes tus 6.000 € virtuales para practicar.</p>
          <Link href="/simulador" className="boton-primario mt-4">Ir al simulador</Link>
        </>
      ) : r.estado === 'otro_navegador' ? (
        <>
          <h1 className="subtitulo mt-2">Tu correo está confirmado</h1>
          <p className="mt-2 text-sm">Has abierto el enlace en otro navegador o dispositivo, así que no podemos abrir la sesión aquí automáticamente. Entra con tu correo y tu contraseña.</p>
          <Link href="/entrar" className="boton-primario mt-4">Entrar</Link>
        </>
      ) : r.estado === 'caducado' ? (
        <>
          <h1 className="subtitulo mt-2">El enlace ha caducado o ya se usó</h1>
          <p className="mt-2 text-sm">Si ya activaste la cuenta, simplemente entra con tu correo y contraseña.</p>
          <Link href="/entrar" className="boton-primario mt-4">Entrar</Link>
          <Reenviar />
        </>
      ) : r.estado === 'error' ? (
        <>
          <h1 className="subtitulo mt-2">No hemos podido activar la cuenta</h1>
          <Aviso tipo="error">{r.mensaje}</Aviso>
          <Link href="/entrar" className="boton-primario mt-4">Entrar</Link>
          <Reenviar />
        </>
      ) : (
        <>
          <h1 className="subtitulo mt-2">Activa tu cuenta</h1>
          <p className="mt-2 text-sm">Abre el enlace del correo que te enviamos al registrarte. Si ya la activaste, entra con tu correo y contraseña.</p>
          <Link href="/entrar" className="boton-primario mt-4">Entrar</Link>
          <Reenviar />
        </>
      )}
    </div>
  );
}
