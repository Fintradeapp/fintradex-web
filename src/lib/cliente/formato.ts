export type Divisa = 'EUR' | 'USD';
export const dinero = (n: number | null | undefined, divisa: Divisa = 'EUR', d = 2) => (n == null || !Number.isFinite(Number(n)) ? '—' : Number(n).toLocaleString('es-ES', { style: 'currency', currency: divisa, minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' } as Intl.NumberFormatOptions));
/** Importe en euros (cuentas principales de otros inversores, rankings…). */
export const eur = (n: number | null | undefined, d = 2) => dinero(n, 'EUR', d);
// Divisa de la cuenta que se está viendo (la principal en EUR o la cartera de un reto en EUR o USD).
let DIVISA: Divisa = 'EUR';
export const fijarDivisa = (d: string | undefined) => { DIVISA = d === 'USD' ? 'USD' : 'EUR'; };
/** Importe en la divisa de la cuenta activa. */
export const din = (n: number | null | undefined, d = 2) => dinero(n, DIVISA, d);
/** Cambio de una cotización a la divisa de la cuenta. */
export const cambioDe = (q: { cambio: number; cambioUSD?: number }, divisa: string | undefined) => (divisa === 'USD' ? q.cambioUSD ?? NaN : q.cambio);
export const num = (n: number | null | undefined, d = 2) => (n == null || !Number.isFinite(Number(n)) ? '—' : Number(n).toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' } as Intl.NumberFormatOptions));
export const pct = (n: number | null | undefined, d = 2) => (n == null || !Number.isFinite(Number(n)) ? '—' : `${Number(n) > 0 ? '+' : ''}${num(n, d)} %`);
export const signo = (n: number | null | undefined) => (n == null ? '' : Number(n) > 0 ? 'sube' : Number(n) < 0 ? 'baja' : '');
export const fecha = (s: string | number | Date | null | undefined, conHora = true) => (s == null ? '—' : new Date(s).toLocaleString('es-ES', conHora ? { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: '2-digit', year: 'numeric' }));
export const hace = (s: string) => {
  const m = Math.round((Date.now() - new Date(s).getTime()) / 60000);
  if (m < 1) return 'ahora'; if (m < 60) return `hace ${m} min`; const h = Math.round(m / 60); if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24); return d < 30 ? `hace ${d} días` : fecha(s, false);
};
export const ESTADOS_ORDEN: Record<string, string> = {
  pendiente: 'En cola', ejecutada: 'Ejecutada', cancelada_usuario: 'Cancelada por ti', cancelada_capital: 'Cancelada: capital insuficiente',
  cancelada_condicion: 'Cancelada: restricción de precio', caducada: 'Caducada', rechazada: 'Rechazada',
};
export const MOTIVOS: Record<string, string> = { mercado: 'A mercado', condicional: 'Condicional', stop_loss: 'Stop loss', stop_profit: 'Stop profit', stop_out: 'Cierre forzoso', manual: 'Cierre manual' };
