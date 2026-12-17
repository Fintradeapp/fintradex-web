'use client';
// Partes interactivas de la página del pack: lista de espera (con consentimiento) y recurso gratuito.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSesion } from './Sesion';
import { api, ErrorApi } from '@/lib/cliente/api';
import { supabase } from '@/lib/cliente/supabase';
import { RECURSO_GRATIS, TEXTO_CONSENTIMIENTO_LISTA } from '@/lib/materiales';
import { VENTA, conEmail, urlCompra } from '@/lib/venta';

function Registrate({ que }: { que: string }) {
  return (
    <div className="space-y-3">
      <p className="text-sm">{que}</p>
      <div className="flex flex-wrap gap-2">
        <Link href="/registro" className="boton-oro">Regístrate gratis</Link>
        <Link href="/entrar" className="boton-primario">Entra</Link>
      </div>
    </div>
  );
}

export function ListaEspera() {
  const { sesion, cargando } = useSesion();
  const [apuntado, setApuntado] = useState<boolean | null>(null);
  const [acepto, setAcepto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (cargando || !sesion) return;
    let vivo = true;
    api<{ apuntado: boolean }>('pack/lista').then((r) => vivo && setApuntado(r.apuntado), (e: ErrorApi) => vivo && setError(e.message));
    return () => { vivo = false; };
  }, [sesion, cargando]);
  const enviar = async (metodo: 'POST' | 'DELETE') => {
    setOcupado(true); setError('');
    try {
      const r = await api<{ apuntado: boolean }>('pack/lista', { method: metodo, body: metodo === 'POST' ? { consentir: acepto } : undefined });
      setApuntado(r.apuntado); setAcepto(false);
    } catch (e) { setError(e instanceof ErrorApi ? e.message : 'No se ha podido guardar. Inténtalo de nuevo.'); }
    setOcupado(false);
  };
  if (cargando) return <p className="text-sm text-texto-2">Cargando…</p>;
  if (!sesion) return <Registrate que="La lista de espera es para usuarios registrados: así sabemos que el correo es tuyo, porque lo confirmaste al crear la cuenta." />;
  if (apuntado === null && !error) return <p className="text-sm text-texto-2">Cargando…</p>;
  return (
    <div className="space-y-3" data-testid="lista-espera">
      {apuntado ? (
        <>
          <p className="rounded-lg border border-sube/40 bg-green-50 px-3 py-2 text-sm text-sube" role="status" data-testid="lista-apuntado">Estás en la lista de espera. Te escribiremos al correo de tu cuenta cuando abra la venta.</p>
          <button type="button" className="boton" onClick={() => enviar('DELETE')} disabled={ocupado} data-testid="lista-baja">{ocupado ? 'Guardando…' : 'Darme de baja de la lista'}</button>
        </>
      ) : (
        <>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} data-testid="lista-consentimiento" />
            <span>{TEXTO_CONSENTIMIENTO_LISTA} Más información en la <Link className="enlace" href="/legal/privacidad">política de privacidad</Link>.</span>
          </label>
          <button type="button" className="boton-oro" onClick={() => enviar('POST')} disabled={!acepto || ocupado} data-testid="lista-alta">{ocupado ? 'Guardando…' : 'Apuntarme a la lista de espera'}</button>
        </>
      )}
      {error && <p className="text-sm text-baja" role="alert">{error}</p>}
    </div>
  );
}

export function DescargaRecurso() {
  const { sesion, cargando } = useSesion();
  const [estado, setEstado] = useState<'' | 'bajando' | 'error'>('');
  if (cargando) return null;
  if (!sesion) return <Registrate que="Con una cuenta gratuita descargas el PDF al momento. No te apuntamos a ninguna lista por descargarlo." />;
  const bajar = async () => {
    setEstado('bajando');
    try {
      const { data } = await supabase().auth.getSession();
      const r = await fetch(`/api/descargas/${RECURSO_GRATIS.id}`, { headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` }, cache: 'no-store' });
      if (!r.ok) throw new Error();
      const url = URL.createObjectURL(await r.blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: RECURSO_GRATIS.pdf });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setEstado('');
    } catch { setEstado('error'); }
  };
  return (
    <span className="inline-flex flex-col">
      <button type="button" className="boton-oro" onClick={bajar} disabled={estado === 'bajando'} data-testid="recurso-pdf">{estado === 'bajando' ? 'Preparando PDF…' : 'Descargar el PDF gratis'}</button>
      {estado === 'error' && <span className="mt-1 text-xs text-baja" role="alert">No se ha podido descargar. Reinténtalo.</span>}
    </span>
  );
}

/** Botón de compra del pack (solo con la venta abierta). Lleva el correo de la cuenta a la página de pago de Stripe. */
export function BotonCompra() {
  const { sesion } = useSesion();
  if (!VENTA.abierta) return null;
  const email = sesion?.user?.email ?? null;
  return (
    <div className="mt-5 space-y-2" data-testid="pack-compra">
      <p className="text-2xl font-bold text-oro">{VENTA.precio} <span className="text-sm font-normal text-white/80">los cuatro materiales · pago único · IVA incluido</span></p>
      <a href={urlCompra(email)} className="boton-oro inline-block" rel="noopener">Comprar el pack</a>
      {VENTA.precioLibro && <p className="text-sm text-white/85">O cada material por separado, a {VENTA.precioLibro}: elige abajo.</p>}
      <p className="max-w-xl text-xs text-white/80">
        {email
          ? <>Paga con el correo de tu cuenta (<strong>{email}</strong>) y el acceso se activa solo en unos segundos.</>
          : <>Usa el mismo correo con el que tienes o crearás tu cuenta de FintradeX: el acceso a la lectura completa y a los PDF se activa para ese correo.</>}
        {' '}Pago seguro con Stripe (vendido a través de Link).
      </p>
    </div>
  );
}

/** Compra de un material suelto (solo si se vende por separado). Si no, nada: sin botones muertos. */
export function BotonCompraLibro({ id, titulo, className = 'boton-primario' }: { id: string; titulo: string; className?: string }) {
  const { sesion } = useSesion();
  const url = VENTA.urlLibro(id);
  if (!url) return null;
  return <a href={conEmail(url, sesion?.user?.email ?? null)} className={className} rel="noopener" aria-label={`Comprar solo ${titulo} por ${VENTA.precioLibro}`} data-testid={`compra-${id}`}>Comprar solo este · {VENTA.precioLibro}</a>;
}
