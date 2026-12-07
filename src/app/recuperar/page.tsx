'use client';
import { useState } from 'react';
import { supabase, errorAuth, urlSitio } from '@/lib/cliente/supabase';
import { Aviso } from '@/components/ui';

export default function Recuperar() {
  const [email, setEmail] = useState(''); const [msg, setMsg] = useState<{ t: 'ok' | 'error'; m: string } | null>(null);
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg({ t: 'error', m: 'Introduce un correo electrónico válido.' });
    const { error } = await supabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: urlSitio('/nueva-contrasena') });
    setMsg(error ? { t: 'error', m: errorAuth(error) } : { t: 'ok', m: 'Si existe una cuenta con ese correo, te hemos enviado las instrucciones para recuperarla.' });
  };
  return (
    <form onSubmit={enviar} className="tarjeta mx-auto mt-8 max-w-md space-y-3">
      <h1 className="titulo">Recuperar contraseña</h1>
      <p className="text-sm text-texto-2">Escribe el correo con el que te registraste y te enviaremos un enlace para crear una contraseña nueva.</p>
      <input type="email" className="campo" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" aria-label="Correo electrónico" />
      {msg && <Aviso tipo={msg.t}>{msg.m}</Aviso>}
      <button className="boton-primario w-full">Enviar enlace</button>
    </form>
  );
}
