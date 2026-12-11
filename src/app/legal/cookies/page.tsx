import { metaPagina } from '@/lib/seo';
import { PaginaLegal } from '@/components/Legal';
export const metadata = metaPagina('/legal/cookies', 'Cookies y almacenamiento', 'Qué cookies y almacenamiento local usa FintradeX y cómo gestionar tu consentimiento.');
export default function Cookies() {
  return (
    <PaginaLegal titulo="Cookies y almacenamiento local">
      <p>FintradeX <strong>no usa cookies de analítica</strong>. Para financiar la web, puede mostrar <strong>anuncios de Google AdSense</strong>, que solo usan cookies publicitarias si das tu permiso (ver «Publicidad de Google» más abajo).</p>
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
      <h2>Publicidad de Google</h2>
      <p>Las páginas cargan el código de <strong>Google AdSense</strong> (Google Ireland Ltd.), que muestra anuncios. Al cargarlo, tu navegador se conecta con Google, que recibe tu dirección IP y datos técnicos del navegador. Antes de usar cookies o identificadores para anuncios personalizados o para medir anuncios, Google te muestra un mensaje de consentimiento en el que puedes aceptar, rechazar o elegir por finalidades. Si no aceptas, Google solo puede mostrar anuncios no personalizados o limitados. Más información en <a href="https://policies.google.com/technologies/ads?hl=es" target="_blank" rel="noopener noreferrer">cómo usa Google las cookies en publicidad</a> y en su <a href="https://policies.google.com/privacy?hl=es" target="_blank" rel="noopener noreferrer">política de privacidad</a>. Puedes desactivar los anuncios personalizados en <a href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer">Mi centro de anuncios</a>.</p>
      <p>Los anuncios los elige Google, no FintradeX, y no son recomendaciones de inversión. FintradeX no envía a Google ningún dato de tu cuenta ni de tu actividad en el simulador.</p>
      <p>El Radar guarda en este navegador, sin cookies, tus preferencias de alertas y la hora de tu última visita a las alertas. El Radar no carga imágenes ni otros contenidos de servidores externos.</p>
      <p>El almacenamiento técnico es necesario para prestar el servicio que pides y está exento de consentimiento (art. 22.2 LSSI). Las cookies publicitarias de Google solo se usan con tu consentimiento, que puedes retirar en cualquier momento con la misma facilidad. Si en el futuro añadimos analítica, también te pediremos permiso antes.</p>
    </PaginaLegal>
  );
}
