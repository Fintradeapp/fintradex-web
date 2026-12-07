'use client';
// Widgets oficiales y gratuitos de TradingView (https://www.tradingview.com/widget-docs/).
// Son datos REALES y normalmente RETRASADOS que sirve TradingView directamente al navegador.
// No pasan por FintradeX ni se usan en el simulador.
// Como TradingView es un tercero que puede guardar cookies o datos en el navegador,
// los widgets solo se cargan después de que el usuario lo acepte.
import { useEffect, useRef, useSyncExternalStore } from 'react';

const CLAVE = 'fintradex.tradingview';
const EVENTO = 'fintradex-tradingview';

function suscribir(cb: () => void) {
  window.addEventListener('storage', cb);
  window.addEventListener(EVENTO, cb);
  return () => { window.removeEventListener('storage', cb); window.removeEventListener(EVENTO, cb); };
}
const leer = () => { try { return localStorage.getItem(CLAVE) === 'si'; } catch { return false; } };

export function useConsentimientoTV() {
  const aceptado = useSyncExternalStore(suscribir, leer, () => false);
  const fijar = (v: boolean) => {
    try { if (v) localStorage.setItem(CLAVE, 'si'); else localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
    window.dispatchEvent(new Event(EVENTO));
  };
  return { aceptado, aceptar: () => fijar(true), retirar: () => fijar(false) };
}

/** Etiqueta obligatoria de todos los datos de TradingView. */
export function EtiquetaTV() {
  return (
    <span className="inline-flex items-center gap-1 rounded bg-marino px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-oro" data-testid="etiqueta-tv"
      title="Cotizaciones reales con retraso, servidas por TradingView. No se usan en el simulador.">
      Real · retrasado · fuente TradingView
    </span>
  );
}

/** Pide permiso una vez para cargar contenido de TradingView en toda la web. */
export function PermisoTV({ compacto = false }: { compacto?: boolean }) {
  const { aceptar } = useConsentimientoTV();
  return (
    <div className="rounded-xl border-2 border-dashed border-oro bg-white p-4 text-sm" data-testid="permiso-tv">
      <p className="font-bold text-marino">Ver cotizaciones reales de TradingView</p>
      {!compacto && (
        <p className="mt-1 text-texto-2">
          Estos paneles los carga directamente TradingView, un servicio externo. Al activarlos, tu navegador se conecta con TradingView,
          que recibe tu dirección IP y puede guardar cookies o datos propios en tu navegador según su{' '}
          <a className="enlace" href="https://www.tradingview.com/privacy-policy/" target="_blank" rel="noopener noreferrer">política de privacidad</a>.
          FintradeX no les envía ningún dato tuyo.
        </p>
      )}
      <button type="button" className="boton-oro mt-3" onClick={aceptar} data-testid="aceptar-tv">Activar datos de TradingView</button>
      <p className="mt-2 text-xs text-texto-2">Puedes desactivarlo cuando quieras desde esta misma página.</p>
    </div>
  );
}

export function RetirarTV() {
  const { aceptado, retirar } = useConsentimientoTV();
  if (!aceptado) return null;
  return <button type="button" className="text-xs underline text-texto-2 hover:text-marino" onClick={() => { retirar(); location.reload(); }} data-testid="retirar-tv">Desactivar TradingView en este navegador</button>;
}

/** Inserta un widget oficial (embed-widget-<tipo>.js) con su configuración. */
export function WidgetTV({ tipo, config, alto, titulo }: { tipo: string; config: Record<string, unknown>; alto: number; titulo: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const { aceptado } = useConsentimientoTV();
  const cfg = JSON.stringify({ locale: 'es', colorTheme: 'light', isTransparent: false, ...config });
  useEffect(() => {
    const el = caja.current;
    if (!aceptado || !el) return;
    el.innerHTML = '<div class="tradingview-widget-container__widget"></div>';
    const s = document.createElement('script');
    s.src = `https://s3.tradingview.com/external-embedding/embed-widget-${tipo}.js`;
    s.async = true;
    s.type = 'text/javascript';
    s.text = cfg;
    el.appendChild(s);
    return () => { el.innerHTML = ''; };
  }, [aceptado, tipo, cfg]);
  if (!aceptado) return <PermisoTV compacto />;
  return (
    <figure className="tarjeta p-2" data-testid={`tv-${tipo}`}>
      <figcaption className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="text-sm font-bold text-marino">{titulo}</span>
        <EtiquetaTV />
      </figcaption>
      <div className="tradingview-widget-container" ref={caja} style={{ minHeight: alto }} aria-label={`${titulo} (datos de TradingView)`} />
      <p className="mt-1 px-1 text-[11px] text-texto-2">
        Datos de <a className="enlace" href="https://es.tradingview.com/" target="_blank" rel="noopener noreferrer">TradingView</a>. Pueden llevar
        un retraso de varios minutos según el mercado; la hora de cada dato la indica el propio panel.
      </p>
    </figure>
  );
}
