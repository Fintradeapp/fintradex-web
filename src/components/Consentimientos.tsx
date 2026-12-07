'use client';
import Link from 'next/link';

export interface ValorConsent { edad: boolean; terminos: boolean; comunicaciones: boolean }
export default function Consentimientos({ v, cambiar }: { v: ValorConsent; cambiar: (v: ValorConsent) => void }) {
  return (
    <fieldset className="space-y-2 rounded-lg border border-linea p-3 text-sm">
      <legend className="px-1 text-xs font-semibold text-texto-2">Antes de continuar</legend>
      <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={v.edad} onChange={(e) => cambiar({ ...v, edad: e.target.checked })} data-testid="chk-edad" /> <span>Confirmo que tengo <strong>14 años o más</strong>.</span></label>
      <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={v.terminos} onChange={(e) => cambiar({ ...v, terminos: e.target.checked })} data-testid="chk-terminos" /> <span>He leído y acepto las <Link href="/legal/condiciones" target="_blank" className="enlace">condiciones de uso</Link> y la <Link href="/legal/privacidad" target="_blank" className="enlace">política de privacidad</Link>.</span></label>
      <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={v.comunicaciones} onChange={(e) => cambiar({ ...v, comunicaciones: e.target.checked })} /> <span>Quiero recibir novedades de FintradeX por correo (opcional; puedes retirarlo cuando quieras).</span></label>
    </fieldset>
  );
}
