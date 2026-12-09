import type { ReactNode } from 'react';
import { TITULAR, VERSION_LEGAL } from '@/lib/legal';

export function PaginaLegal({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <article className="tarjeta mx-auto max-w-3xl space-y-4 text-sm leading-relaxed [&_h2]:mt-6 [&_h2]:text-base [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc">
      <h1 className="titulo">{titulo}</h1>
      {!TITULAR.completo && <p className="rounded-lg border border-oro bg-oro-claro p-3 text-xs"><strong>Borrador pendiente de completar:</strong> faltan los datos del titular (variables NEXT_PUBLIC_TITULAR_*). Debe revisarlo un profesional jurídico antes de publicar.</p>}
      {children}
      <p className="text-xs text-texto-2">Versión {VERSION_LEGAL}.</p>
    </article>
  );
}
export const Titular = () => <>{TITULAR.nombre}, con NIF {TITULAR.nif} y domicilio en {TITULAR.direccion}. Contacto: {TITULAR.email}{TITULAR.registro ? `. ${TITULAR.registro}` : ''}</>;
