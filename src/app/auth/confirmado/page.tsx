'use client';
import Link from 'next/link';
import { useSesion } from '@/components/Sesion';
import { Cargando } from '@/components/ui';
import Mascota from '@/components/Mascota';

export default function Confirmado() {
  const { sesion, cargando } = useSesion();
  if (cargando) return <Cargando texto="Activando tu cuenta…" />;
  return (
    <div className="tarjeta mx-auto mt-8 max-w-md text-center">
      <Mascota tam={90} animo={sesion ? 'feliz' : 'pensando'} />
      {sesion
        ? <><h1 className="subtitulo mt-2">¡Felicidades! Tu cuenta ha sido confirmada.</h1><Link href="/simulador" className="boton-primario mt-4">Ir al simulador</Link></>
        : <><h1 className="subtitulo mt-2">Cuenta activada</h1><p className="mt-2 text-sm">Si el enlace se abrió en otro navegador, entra con tu correo y contraseña.</p><Link href="/entrar" className="boton-primario mt-4">Entrar</Link></>}
    </div>
  );
}
