'use client';
// Enlace al pack de pago: solo para usuarios con la sesión iniciada.
import Link from 'next/link';
import { useSesion } from './Sesion';
export default function EnlacePack({ className }: { className?: string }) {
  const { sesion } = useSesion();
  if (!sesion) return null;
  return <li><Link href="/pack" className={className}>Pack de materiales</Link></li>;
}
