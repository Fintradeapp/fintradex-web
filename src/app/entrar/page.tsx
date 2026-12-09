'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { supabase, errorAuth } from '@/lib/cliente/supabase';
import { NOTA_REENVIO, textoBoton, useReenvio } from '@/lib/cliente/reenvio';
import { Aviso } from '@/components/ui';
import Mascota from '@/components/Mascota';
import AccesoSocial from '@/components/AccesoSocial';

export default function Entrar() {
  const router = useRouter();
  const [email, setEmail] = useState(''); const [pass, setPass] = useState('');
  const [error, setError] = useState(''); const [enviando, setEnviando] = useState(false);
  const r = useReenvio(email);
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setEnviando(true);
    const { error: e2 } = await supabase().auth.signInWithPassword({ email: email.trim(), password: pass });
    setEnviando(false);
    if (e2) return setError(errorAuth(e2));
    router.push('/simulador');
  };
  return (
    <form onSubmit={enviar} className="tarjeta mx-auto mt-8 max-w-md space-y-3" noValidate>
      <div className="flex items-center gap-3"><Mascota tam={56} /><h1 className="titulo">Entra en FintradeX</h1></div>
      <AccesoSocial />
      <div><label className="etiqueta" htmlFor="e-email">Correo electrónico</label><input id="e-email" type="email" className="campo" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" data-testid="e-email" /></div>
      <div><label className="etiqueta" htmlFor="e-pass">Contraseña</label><input id="e-pass" type="password" className="campo" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" data-testid="e-pass" /></div>
      {error && <Aviso tipo="error">{error}{error.includes('activada') && <>
        <span className="mt-2 block"><button type="button" className="boton py-1 text-sm" onClick={() => r.enviar()} disabled={r.enviando || r.restante > 0} data-testid="e-reenviar">{textoBoton(r.restante, r.enviando)}</button></span>
        <span className="mt-1 block text-xs">{NOTA_REENVIO}</span></>}</Aviso>}
      {r.msg && <Aviso tipo={r.msg.ok ? 'ok' : 'error'}>{r.msg.t}</Aviso>}
      <button className="boton-primario w-full" disabled={enviando} data-testid="e-enviar">{enviando ? 'Entrando…' : 'Entrar'}</button>
      <div className="flex justify-between text-sm"><Link href="/recuperar" className="enlace">¿Has olvidado tu contraseña?</Link><Link href="/registro" className="enlace">Crear cuenta</Link></div>
    </form>
  );
}
