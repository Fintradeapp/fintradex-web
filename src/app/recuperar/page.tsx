'use client';
import { useState } from 'react';
import { supabase, errorAuth, urlSitio } from '@/lib/cliente/supabase';
import Link from 'next/link';
import { Aviso } from '@/components/ui';

export default function Recuperar() {
  const [email, setEmail] = useState(''); const [msg, setMsg] = useState<{ t: 'ok' | 'error'; m: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg({ t: 'error', m: 'Introduce un correo electrónico válido.' });
    setEnviando(true);
    const { error } = await supabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: urlSitio('/nueva-contrasena') });
    setEnviando(false);
    // Por seguridad no se dice si el correo está registrado (evita que se puedan averiguar cuentas ajenas).
    setMsg(error ? { t: 'error', m: errorAuth(error) } : { t: 'ok', m: `Si ${email.trim()} tiene una cuenta en FintradeX, te hemos enviado un enlace para crear una contraseña nueva. Puede tardar unos minutos: revisa también la carpeta de spam.` });
  };
  return (
    <form onSubmit={enviar} className="tarjeta mx-auto mt-8 max-w-md space-y-3">
      <h1 className="titulo">Recuperar contraseña</h1>
      <p className="text-sm text-texto-2">Escribe el correo con el que te registraste y te enviaremos un enlace para crear una contraseña nueva.</p>
      <input type="email" className="campo" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" aria-label="Correo electrónico" />
      {msg && <Aviso tipo={msg.t}>{msg.m}</Aviso>}
      <button className="boton-primario w-full" disabled={enviando} data-testid="rec-enviar">{enviando ? 'Enviando…' : msg?.t === 'ok' ? 'Enviar otra vez' : 'Enviar enlace'}</button>
      {msg?.t === 'ok' && (
        <p className="text-xs text-texto-2" data-testid="rec-ayuda">
          ¿No te llega? Comprueba que el correo está bien escrito. Si entrabas con Google o Apple, usa ese botón en <Link href="/entrar" className="enlace">Entrar</Link>.
          Si no tienes cuenta o la eliminaste, <Link href="/registro" className="enlace">crea una nueva</Link>.
        </p>
      )}
    </form>
  );
}
