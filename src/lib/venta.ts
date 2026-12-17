// Interruptor de venta. Mientras falten las variables, la web dice que el pack no está a la venta.
// Pack: NEXT_PUBLIC_PACK_URL_COMPRA + NEXT_PUBLIC_PACK_PRECIO. Cada material: NEXT_PUBLIC_LIBRO_PRECIO +
// NEXT_PUBLIC_URL_COMPRA_<EBOOK|CURSO_CLAUDE|PROMPTS|CASOS>. Solo valen enlaces reales de Stripe (no test_).
type IdMaterial = 'ebook' | 'curso-claude' | 'prompts' | 'casos';

const enlace = (u: string | undefined) => {
  const url = (u ?? '').trim();
  return /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9_]+$/.test(url) && !url.startsWith('https://buy.stripe.com/test_') ? url : null;
};
const precioValido = (p: string | undefined) => { const x = (p ?? '').trim(); return x.length > 0 && x.length <= 20 ? x : null; };

const urlPack = enlace(process.env.NEXT_PUBLIC_PACK_URL_COMPRA);
const precioPack = precioValido(process.env.NEXT_PUBLIC_PACK_PRECIO);
const precioLibro = precioValido(process.env.NEXT_PUBLIC_LIBRO_PRECIO);
// Referencias literales: Next.js solo incrusta las variables NEXT_PUBLIC_ escritas así.
const urlsLibro: Record<IdMaterial, string | null> = {
  ebook: enlace(process.env.NEXT_PUBLIC_URL_COMPRA_EBOOK),
  'curso-claude': enlace(process.env.NEXT_PUBLIC_URL_COMPRA_CURSO_CLAUDE),
  prompts: enlace(process.env.NEXT_PUBLIC_URL_COMPRA_PROMPTS),
  casos: enlace(process.env.NEXT_PUBLIC_URL_COMPRA_CASOS),
};

const abierta = !!(urlPack && precioPack);
export const VENTA = {
  abierta,
  url: urlPack ?? '',
  precio: precioPack ?? '',
  /** Precio de cada material suelto, o null si no se venden por separado. */
  precioLibro: abierta && precioLibro ? precioLibro : null,
  /** Enlace de compra de un material suelto, o null. */
  urlLibro: (id: string): string | null => (abierta && precioLibro ? urlsLibro[id as IdMaterial] ?? null : null),
} as const;

/** Añade el correo de la cuenta a la página de pago para que la compra quede ligada a ella. */
export const conEmail = (url: string, email?: string | null) => (email ? `${url}?prefilled_email=${encodeURIComponent(email)}` : url);
export const urlCompra = (email?: string | null) => conEmail(VENTA.url, email);

export const ESTADO_PACK = VENTA.abierta
  ? `a la venta por ${VENTA.precio}${VENTA.precioLibro ? ` el pack completo o ${VENTA.precioLibro} cada material` : ''} (pago único, IVA incluido)`
  : 'todavía no está a la venta';
