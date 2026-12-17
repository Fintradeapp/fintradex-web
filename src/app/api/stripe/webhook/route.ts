// Webhook de Stripe: registra las compras del pack o de cada material (Payment Links con Managed Payments) y los reembolsos.
// Solo lee lo que Stripe envía; no llama a la API de Stripe ni necesita su clave secreta de API.
// Variables de entorno (Vercel, nunca en el repositorio):
//   STRIPE_WEBHOOK_SECRET  secreto de firma del endpoint (whsec_...), del panel de Stripe → Webhooks.
//   STRIPE_ENLACES_PACK    ids de los Payment Links que dan acceso al pack completo (plink_...), separados por comas.
//   STRIPE_ENLACES_LIBROS  Payment Links de cada material suelto: plink_...=ebook,plink_...=curso-claude,... (prompts, casos).
import { rpc } from '@/lib/servidor/db';
import { firmaValida } from '@/lib/servidor/stripe';

const r = (estado: number, cuerpo: Record<string, unknown>) =>
  Response.json(cuerpo, { status: estado, headers: { 'Cache-Control': 'no-store' } });

type Sesion = { id: string; mode?: string; payment_status?: string; payment_intent?: string | null; payment_link?: string | null;
  amount_total?: number | null; currency?: string | null; customer_details?: { email?: string | null } | null; customer_email?: string | null };
type Cargo = { payment_intent?: string | null; refunded?: boolean };

const MATERIALES = ['ebook', 'curso-claude', 'prompts', 'casos'];
/** Qué da cada Payment Link: 'pack', un material o null (se registra sin acceso). */
function productoDeEnlace(enlace: string | null): string | null {
  if (!enlace) return null;
  const pack = (process.env.STRIPE_ENLACES_PACK ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  if (pack.includes(enlace)) return 'pack';
  for (const par of (process.env.STRIPE_ENLACES_LIBROS ?? '').split(',')) {
    const [id, mat] = par.split('=').map((x) => x.trim());
    if (id === enlace && MATERIALES.includes(mat)) return mat;
  }
  return null;
}

export async function POST(req: Request) {
  const secreto = (process.env.STRIPE_WEBHOOK_SECRET ?? '').trim(); // sin espacios ni saltos de línea al pegarlo
  if (!secreto) return r(503, { error: 'Webhook de Stripe sin configurar.' });
  const cuerpo = await req.text();
  if (!firmaValida(cuerpo, req.headers.get('stripe-signature'), secreto)) return r(400, { error: 'Firma no válida.' });

  let ev: { type?: string; livemode?: boolean; data?: { object?: unknown } };
  try { ev = JSON.parse(cuerpo); } catch { return r(400, { error: 'JSON no válido.' }); }
  const obj = ev.data?.object;
  try {
    if (ev.type === 'checkout.session.completed' || ev.type === 'checkout.session.async_payment_succeeded') {
      const s = obj as Sesion;
      // Con pagos asíncronos (p. ej. SEPA) «completed» llega sin cobrar: se registra con async_payment_succeeded.
      if (s.mode !== 'payment' || s.payment_status !== 'paid') return r(200, { ok: true, ignorado: 'sin cobrar' });
      const email = s.customer_details?.email ?? s.customer_email ?? null;
      if (!email) { console.error(`stripe: sesión ${s.id} sin correo`); return r(200, { ok: true, ignorado: 'sin correo' }); }
      const producto = productoDeEnlace(s.payment_link ?? null);
      if (!producto) console.warn(`stripe: la sesión ${s.id} (enlace ${s.payment_link ?? 'ninguno'}) no está en STRIPE_ENLACES_PACK ni en STRIPE_ENLACES_LIBROS; se registra sin acceso`);
      await rpc('fx_registrar_compra', { p_sesion: s.id, p_pago: s.payment_intent ?? null, p_email: email, p_enlace: s.payment_link ?? null,
        p_importe: s.amount_total ?? null, p_moneda: s.currency ?? null, p_da_acceso: !!producto, p_modo: ev.livemode ? 'real' : 'prueba', p_producto: producto });
      return r(200, { ok: true, acceso: producto });
    }
    if (ev.type === 'charge.refunded') {
      const c = obj as Cargo;
      // Solo el reembolso total retira el acceso; uno parcial no.
      if (!c.refunded || !c.payment_intent) return r(200, { ok: true, ignorado: 'reembolso parcial' });
      const n = await rpc<number>('fx_reembolsar_compra', { p_pago: c.payment_intent });
      // Reembolso de una compra aún no registrada (avisos desordenados): error para que Stripe reintente.
      if (n < 0) return r(409, { error: 'Compra aún no registrada. Stripe reintentará.' });
      return r(200, { ok: true, compras: n });
    }
    return r(200, { ok: true, ignorado: ev.type ?? 'sin tipo' });
  } catch (e) {
    console.error('stripe webhook', e);
    return r(500, { error: 'No se ha podido registrar. Stripe reintentará.' }); // Stripe reintenta los envíos fallidos
  }
}
