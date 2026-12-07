'use client';
// Procesa los enlaces de los correos de Supabase Auth (activación, recuperación y cambio de email).
// Admite los dos formatos:
//  - ?token_hash=…&type=…  (plantillas de FintradeX: funcionan aunque el correo se abra en otro dispositivo)
//  - ?code=…               (plantillas por defecto con PKCE: solo abren sesión en el mismo navegador)
// y los errores que Supabase añade a la URL (?error=… o #error=…).
import { useEffect, useState } from 'react';
import type { EmailOtpType } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type EstadoEnlace =
  | { estado: 'procesando' }
  | { estado: 'ok'; tipo: string }
  | { estado: 'sin_enlace' }
  | { estado: 'otro_navegador' }
  | { estado: 'caducado' }
  | { estado: 'error'; mensaje: string };

const TIPOS: EmailOtpType[] = ['signup', 'email', 'recovery', 'email_change', 'invite', 'magiclink'];

function limpiarUrl() {
  history.replaceState(null, '', location.pathname);
}

async function procesar(): Promise<EstadoEnlace> {
  const q = new URLSearchParams(location.search);
  const h = new URLSearchParams(location.hash.replace(/^#/, ''));
  const err = q.get('error_code') ?? h.get('error_code') ?? q.get('error') ?? h.get('error');
  if (err) {
    limpiarUrl();
    if (/otp_expired|expired|access_denied/i.test(err)) return { estado: 'caducado' };
    return { estado: 'error', mensaje: (q.get('error_description') ?? h.get('error_description') ?? 'No se ha podido validar el enlace.').replace(/\+/g, ' ') };
  }
  const tokenHash = q.get('token_hash');
  const tipo = q.get('type') as EmailOtpType | null;
  if (tokenHash && tipo && TIPOS.includes(tipo)) {
    const { error } = await supabase().auth.verifyOtp({ token_hash: tokenHash, type: tipo });
    limpiarUrl();
    if (error) return /expired|invalid|not found/i.test(error.message) || error.code === 'otp_expired' ? { estado: 'caducado' } : { estado: 'error', mensaje: error.message };
    return { estado: 'ok', tipo };
  }
  if (q.get('code')) {
    // El cliente intercambia el código solo (detectSessionInUrl). getSession espera a que termine.
    const { data } = await supabase().auth.getSession();
    limpiarUrl();
    return data.session ? { estado: 'ok', tipo: 'code' } : { estado: 'otro_navegador' };
  }
  return { estado: 'sin_enlace' };
}

export function useEnlaceAuth(): EstadoEnlace {
  const [r, setR] = useState<EstadoEnlace>({ estado: 'procesando' });
  useEffect(() => {
    let vivo = true;
    procesar().then((x) => { if (vivo) setR(x); }, (e) => { if (vivo) setR({ estado: 'error', mensaje: String(e?.message ?? e) }); });
    return () => { vivo = false; };
  }, []);
  return r;
}
