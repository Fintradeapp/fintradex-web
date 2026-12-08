'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { supabase, errorAuth, urlSitio } from '@/lib/cliente/supabase';
import { Aviso } from '@/components/ui';
import Mascota from '@/components/Mascota';
import AccesoSocial from '@/components/AccesoSocial';

export default function Entrar() {
  const router = useRouter();
  const [email, setEmail] = useState(''); const [pass, setPass] = useState('');
  const [error, setError] = useState(''); const [enviando, setEnviando] = useState(false);
  const [reenvio, setReenvio] = useState('');
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setReenvio(''); setEnviando(true);
    const { error: e2 } = await supabase().auth.signInWithPassword({ email: email.trim(), password: pass });
    setEnviando(false);
    if (e2) return setError(errorAuth(e2));
    router.push('/simulador');
  };
  const reenviar = async () => {
    const { error: e2 } = await supabase().auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: urlSitio('/auth/confirmado') } });
    setReenvio(e2 ? errorAuth(e2) : 'Te hemos enviado de nuevo el correo de activación.');
  };
  return (
    <form onSubmit={enviar} className="tarjeta mx-auto mt-8 max-w-md space-y-3" noValidate>
      <div className="flex items-center gap-3"><Mascota tam={56} /><h1 className="titulo">Entra en FintradeX</h1></div>
      <AccesoSocial />
      <div><label className="etiqueta" htmlFor="e-email">Correo electrónico</label><input id="e-email" type="email" className="campo" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" data-testid="e-email" /></div>
      <div><label className="etiqueta" htmlFor="e-pass">Contraseña</label><input id="e-pass" type="password" className="campo" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" data-testid="e-pass" /></div>
      {error && <Aviso tipo="error">{error}{error.includes('activada') && <> <button type="button" className="enlace" onClick={reenviar}>Reenviar el correo</button></>}</Aviso>}
      {reenvio && <Aviso tipo="ok">{reenvio}</Aviso>}
      <button className="boton-primario w-full" disabled={enviando} data-testid="e-enviar">{enviando ? 'Entrando…' : 'Entrar'}</button>
      <div className="flex justify-between text-sm"><Link href="/recuperar" className="enlace">¿Has olvidado tu contraseña?</Link><Link href="/registro" className="enlace">Crear cuenta</Link></div>
    </form>
  );
}
