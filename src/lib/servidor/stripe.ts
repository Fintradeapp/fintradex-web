// Verificación de los webhooks de Stripe sin su librería: solo HMAC-SHA256, como indica su documentación.
import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

const TOLERANCIA_S = 300; // la misma que usan las librerías oficiales de Stripe

/** Verificación de la cabecera Stripe-Signature (esquema v1: HMAC-SHA256 de "t.cuerpo"). */
export function firmaValida(cuerpo: string, cabecera: string | null, secreto: string, ahora = Math.floor(Date.now() / 1000)): boolean {
  if (!cabecera || !secreto) return false;
  let t = NaN; const v1: string[] = [];
  for (const parte of cabecera.split(',')) {
    const i = parte.indexOf('='); if (i < 0) continue;
    const k = parte.slice(0, i).trim(), v = parte.slice(i + 1).trim();
    if (k === 't') t = Number(v); else if (k === 'v1') v1.push(v);
  }
  if (!Number.isFinite(t) || !v1.length || Math.abs(ahora - t) > TOLERANCIA_S) return false;
  const esperada = createHmac('sha256', secreto).update(`${t}.${cuerpo}`, 'utf8').digest();
  return v1.some((f) => { const b = Buffer.from(f, 'hex'); return b.length === esperada.length && timingSafeEqual(b, esperada); });
}

