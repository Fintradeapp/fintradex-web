// Acceso a la base de datos desde el SERVIDOR (nunca desde el navegador).
// Usa la clave secreta de Supabase, que solo existe en las variables de entorno del servidor.
import 'server-only';

const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const PUBLICA = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
const SECRETA = process.env.SUPABASE_SECRET_KEY ?? '';

export class ErrorApp extends Error {
  constructor(public codigo: string, mensaje: string, public estado = 400) { super(mensaje); }
}

export function configurado() { return Boolean(URL_SB && PUBLICA && SECRETA); }

/** Llama a una función fx_* de la base de datos. */
export async function rpc<T = unknown>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!configurado()) throw new ErrorApp('config', 'El servidor no tiene configurada la base de datos (variables SUPABASE).', 503);
  const r = await fetch(`${URL_SB}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SECRETA, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(args),
    cache: 'no-store',
  });
  const texto = await r.text();
  if (!r.ok) {
    let m = texto;
    try { m = JSON.parse(texto).message ?? texto; } catch { /* texto plano */ }
    const [codigo, ...resto] = String(m).split('|');
    if (resto.length) throw new ErrorApp(codigo, resto.join('|'));
    console.error(`rpc ${fn} ${r.status}: ${m}`);
    throw new ErrorApp('bd', 'Error de la base de datos. Inténtalo de nuevo.', 500);
  }
  return (texto ? JSON.parse(texto) : null) as T;
}

/** Comprueba el token de sesión del usuario contra Supabase Auth. */
export async function usuarioDeToken(token: string | null): Promise<{ id: string; email: string; meta: Record<string, unknown> } | null> {
  if (!token || !URL_SB) return null;
  const r = await fetch(`${URL_SB}/auth/v1/user`, { headers: { apikey: PUBLICA, Authorization: `Bearer ${token}` }, cache: 'no-store' });
  if (!r.ok) return null;
  const u = await r.json();
  if (!u?.id) return null;
  return { id: u.id, email: u.email, meta: u.user_metadata ?? {} };
}

/** Borra el usuario de Supabase Auth (y en cascada todos sus datos). */
export async function borrarUsuario(id: string) {
  const r = await fetch(`${URL_SB}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: { apikey: SECRETA } });
  if (!r.ok) throw new ErrorApp('baja', 'No ha sido posible dar de baja tu cuenta. Inténtalo más tarde.', 500);
}
