'use client';
// Reenvío del correo de activación: Supabase solo deja enviar uno por minuto a cada dirección.
// Guardamos cuándo se envió el último (por dirección) para mostrar una cuenta atrás, también tras recargar.
import { useCallback, useEffect, useState } from 'react';
import { supabase, errorAuth, urlSitio } from './supabase';

export const ESPERA_REENVIO = 60;
const CLAVE = 'fintradex.reenvio.';
const norm = (e: string) => e.trim().toLowerCase();
const leer = (email: string) => { try { return Number(localStorage.getItem(CLAVE + norm(email))) || 0; } catch { return 0; } };

/** Anota que acaba de enviarse un correo a esa dirección (o que hay que esperar `s` segundos). */
export function marcarEnvio(email: string, s = ESPERA_REENVIO) {
  try { localStorage.setItem(CLAVE + norm(email), String(Date.now() + s * 1000)); } catch { /* sin almacenamiento */ }
}

/** Segundos que pide esperar Supabase en su mensaje de error, si los indica. */
export const segundosError = (m?: string) => { const x = m?.match(/after (\d+) seconds?/i); return x ? Number(x[1]) : null; };

export function useReenvio(email: string) {
  const [ahora, setAhora] = useState(() => Date.now());
  const [, setVersion] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 1000); return () => clearInterval(t); }, []);
  const restante = email ? Math.max(0, Math.ceil((leer(email) - ahora) / 1000)) : 0;
  const enviar = useCallback(async (textoOk = 'Te hemos enviado otro correo de activación. Revisa también la carpeta de spam.') => {
    if (!email || leer(email) > Date.now()) return;
    setEnviando(true); setMsg(null);
    const { error } = await supabase().auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: urlSitio('/auth/confirmado') } });
    setEnviando(false);
    const s = error ? segundosError(error.message) : ESPERA_REENVIO;
    if (s) marcarEnvio(email, s);
    setAhora(Date.now()); setVersion((v) => v + 1);
    setMsg(error ? { ok: false, t: errorAuth(error) } : { ok: true, t: textoOk });
  }, [email]);
  return { restante, enviando, msg, enviar };
}

/** Texto del botón y aviso de la espera entre correos. */
export const textoBoton = (restante: number, enviando: boolean, texto = 'Reenviar el correo') =>
  enviando ? 'Enviando…' : restante > 0 ? `${texto} (${restante} s)` : texto;
export const NOTA_REENVIO = 'Puedes pedir otro correo una vez por minuto: si no te llega, espera a que termine la cuenta atrás y vuelve a pulsar.';
