'use client';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cliente: SupabaseClient | null = null;
export function supabase(): SupabaseClient {
  if (!cliente) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !clave) throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
    cliente = createClient(url, clave, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } });
  }
  return cliente;
}

/**
 * Dirección pública de la web para los enlaces de los correos (activación, recuperación, cambio de email).
 * Usa NEXT_PUBLIC_SITE_URL si está definida; si no, el dominio desde el que se abre la app.
 * Debe estar en Supabase → Authentication → URL Configuration → Redirect URLs.
 */
export function urlSitio(ruta: string): string {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || location.origin).replace(/\/+$/, '');
  return `${base}${ruta}`;
}

/** Traduce los mensajes de error de Supabase Auth. */
export function errorAuth(e: { message?: string; code?: string } | null | undefined): string {
  const m = (e?.message ?? '').toLowerCase(), c = e?.code ?? '';
  if (c === 'invalid_credentials' || m.includes('invalid login')) return 'Correo o contraseña incorrectos.';
  if (c === 'email_not_confirmed' || m.includes('not confirmed')) return 'Atención, tu cuenta aún no está activada. Revisa tu correo y pulsa el enlace de activación.';
  if (c === 'user_already_exists' || m.includes('already registered')) return 'Ya existe una cuenta con ese correo.';
  if (c === 'weak_password' || m.includes('password should')) return 'La contraseña es demasiado débil.';
  // Supabase limita los envíos: uno por minuto a la misma dirección y un máximo por hora para toda la app.
  const seg = m.match(/after (\d+) seconds?/)?.[1];
  if (seg) return `Ya te hemos enviado un correo hace un momento. Revisa tu bandeja de entrada y la carpeta de spam; si no ha llegado, podrás pedir otro en ${seg} segundos.`;
  if (c === 'over_email_send_rate_limit' || m.includes('rate limit')) return 'Ahora mismo no podemos enviar más correos. Revisa tu bandeja de entrada y la carpeta de spam por si ya te llegó, o inténtalo de nuevo en unos minutos.';
  if (c === 'otp_expired' || m.includes('expired') || m.includes('invalid or has expired')) return 'El enlace ha caducado o ya se usó.';
  if (c === 'same_password') return 'La nueva contraseña debe ser distinta de la actual.';
  if (m.includes('failed to fetch') || m.includes('network')) return 'No se ha podido conectar. Revisa tu conexión.';
  return e?.message || 'Se ha producido un error. Por favor, reinténtalo más tarde.';
}
