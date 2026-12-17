// Estado de la venta del pack. Se abre solo cuando en Vercel están las dos variables:
//   NEXT_PUBLIC_PACK_URL_COMPRA  enlace de pago de Stripe del pack (https://buy.stripe.com/...)
//   NEXT_PUBLIC_PACK_PRECIO      precio tal como se muestra, con IVA incluido (p. ej. «29 €»)
// Mientras falte alguna, la web dice «todavía no está a la venta» y no muestra botón de compra.
// Un enlace del modo de prueba (buy.stripe.com/test_...) no abre la venta en producción.
const url = (process.env.NEXT_PUBLIC_PACK_URL_COMPRA ?? '').trim();
const precio = (process.env.NEXT_PUBLIC_PACK_PRECIO ?? '').trim();
const enlaceValido = /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9_]+$/.test(url) && !url.startsWith('https://buy.stripe.com/test_');

export const VENTA = { abierta: enlaceValido && precio.length > 0 && precio.length <= 20, url, precio } as const;

/** Enlace de compra con el correo de la cuenta ya escrito: el acceso se da a la cuenta con ese correo. */
export const urlCompra = (email?: string | null) =>
  email ? `${VENTA.url}?prefilled_email=${encodeURIComponent(email)}` : VENTA.url;

/** Frase corta para los textos que hablan del pack. */
export const ESTADO_PACK = VENTA.abierta ? `a la venta por ${VENTA.precio} (pago único, IVA incluido)` : 'todavía no está a la venta';
