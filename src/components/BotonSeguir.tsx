'use client';
import { useState } from 'react';
import { api } from '@/lib/cliente/api';
import { useSesion } from './Sesion';

export default function BotonSeguir({ simbolo }: { simbolo: string }) {
  const { yo, sesion, recargar } = useSesion();
  const [ocupado, setOcupado] = useState(false);
  if (!sesion || !yo) return null;
  const sigo = yo.seguimiento.includes(simbolo);
  return (
    <button className={`boton text-xs ${sigo ? 'border-oro text-oro-oscuro' : ''}`} disabled={ocupado} data-testid="seguir"
      onClick={async () => { setOcupado(true); try { await api('seguimiento', { method: 'POST', body: { simbolo, seguir: !sigo } }); await recargar(); } finally { setOcupado(false); } }}>
      {sigo ? '★ En seguimiento' : '☆ Seguir'}
    </button>
  );
}
