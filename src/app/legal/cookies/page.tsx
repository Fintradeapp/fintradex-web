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
      <p>Este almacenamiento es necesario para prestar el servicio que pides y está exento de consentimiento (art. 22.2 LSSI). Si en el futuro añadimos analítica, te pediremos permiso antes y podrás rechazarla con la misma facilidad.</p>
    </PaginaLegal>
  );
}
