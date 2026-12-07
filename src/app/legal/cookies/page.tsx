import { PaginaLegal } from '@/components/Legal';
export const metadata = { title: 'Cookies y almacenamiento' };
export default function Cookies() {
  return (
    <PaginaLegal titulo="Cookies y almacenamiento local">
      <p>FintradeX <strong>no usa cookies de analítica, publicidad ni seguimiento</strong>. Por eso no te mostramos un banner de consentimiento.</p>
      <h2>Almacenamiento técnico imprescindible</h2>
      <ul>
        <li><code>sb-…-auth-token</code> (almacenamiento local del navegador): mantiene tu sesión iniciada. Se borra al cerrar sesión.</li>
        <li><code>fintradex.*</code> (almacenamiento local): preferencias de la interfaz, como los indicadores del gráfico, si ya viste el tutorial o qué alertas del Radar de noticias quieres ver y cuándo las viste por última vez.</li>
      </ul>
      <h2>Contenido de terceros que solo se carga si lo activas</h2>
      <p>En <strong>Mercado real</strong> y en la pestaña «Mercado real» del Radar puedes activar los paneles de cotizaciones de <strong>TradingView</strong>. Hasta que pulses «Activar datos de TradingView» no se carga nada de TradingView. Al activarlo:</p>
      <ul>
        <li>guardamos <code>fintradex.tradingview</code> en el almacenamiento local para recordar tu elección;</li>
        <li>tu navegador se conecta con TradingView, que recibe tu dirección IP y puede guardar sus propias cookies o datos según su <a href="https://www.tradingview.com/privacy-policy/" target="_blank" rel="noopener noreferrer">política de privacidad</a> y su <a href="https://www.tradingview.com/cookies-policy/" target="_blank" rel="noopener noreferrer">política de cookies</a>.</li>
      </ul>
      <p>Puedes retirar el permiso con «Desactivar TradingView en este navegador». Las cookies que ya haya guardado TradingView se borran desde la configuración de tu navegador.</p>
      <p>El Radar guarda en este navegador, sin cookies, tus preferencias de alertas, la hora de tu última visita a las alertas y, si lo eliges, que no quieres ver las imágenes de las fuentes (clave <code>fintradex.radar.imagenes</code>). Las imágenes de las noticias se cargan desde los servidores de cada fuente, que pueden aplicar sus propias políticas.</p>
      <p>El almacenamiento técnico anterior es necesario para prestar el servicio que pides y está exento de consentimiento (art. 22.2 LSSI). Si en el futuro añadimos analítica, te pediremos permiso antes y podrás rechazarla con la misma facilidad.</p>
    </PaginaLegal>
  );
}
