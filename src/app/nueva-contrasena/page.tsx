'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { supabase, errorAuth } from '@/lib/cliente/supabase';
import { validarPassword } from '@/lib/paises';
import { useSesion } from '@/components/Sesion';
import { Aviso, Cargando } from '@/components/ui';
import Link from 'next/link';
import { useEnlaceAuth } from '@/lib/cliente/enlaceAuth';

export default function NuevaContrasena() {
  const r = useEnlaceAuth();
  const { sesion, cargando } = useSesion();
  const router = useRouter();
  const [p1, setP1] = useState(''); const [p2, setP2] = useState(''); const [error, setError] = useState(''); const [ok, setOk] = useState(false);
  if (cargando || r.estado === 'procesando') return <Cargando texto="Comprobando el enlace…" />;
  if (!sesion) return (
    <div className="tarjeta mx-auto mt-8 max-w-md space-y-3 text-center">
      <h1 className="subtitulo">No podemos cambiar la contraseña con este enlace</h1>
      <p className="text-sm">{r.estado === 'otro_navegador'
        ? 'Has abierto el enlace en otro navegador o dispositivo. Pide un enlace nuevo y ábrelo en este mismo navegador.'
        : 'El enlace no es válido, ha caducado o ya se usó. Pide uno nuevo.'}</p>
      <Link href="/recuperar" className="boton-primario">Pedir un enlace nuevo</Link>
    </div>
  );
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validarPassword(p1) ?? (p1 !== p2 ? 'Las contraseñas no coinciden.' : null);
    if (err) return setError(err);
    const { error: e2 } = await supabase().auth.updateUser({ password: p1 });
    if (e2) return setError(errorAuth(e2));
    setOk(true); setTimeout(() => router.push('/simulador'), 1500);
  };
  return (
    <form onSubmit={enviar} className="tarjeta mx-auto mt-8 max-w-md space-y-3">
      <h1 className="titulo">Nueva contraseña</h1>
      <input type="password" className="campo" value={p1} onChange={(e) => setP1(e.target.value)} placeholder="Nueva contraseña" aria-label="Nueva contraseña" autoComplete="new-password" />
      <input type="password" className="campo" value={p2} onChange={(e) => setP2(e.target.value)} placeholder="Repite nueva contraseña" aria-label="Repite nueva contraseña" autoComplete="new-password" />
      {error && <Aviso tipo="error">{error}</Aviso>}
      {ok && <Aviso tipo="ok">El password ha sido cambiado con éxito.</Aviso>}
      <button className="boton-primario w-full">Guardar</button>
    </form>
  );
}
