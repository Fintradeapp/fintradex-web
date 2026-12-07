// Catálogo de fuentes del Radar. Solo fuentes oficiales y gratuitas, probadas el 7/12/2026.
// Para añadir una fuente: añade una entrada aquí y pruébala con `npm run radar:probar`.

export type Region = 'ue' | 'es' | 'us' | 'uk';

export interface FuenteNoticias {
  id: string;
  nombre: string;
  organismo: string;
  url: string;
  web: string;
  region: Region;
  tipo: 'banco_central' | 'estadistica' | 'regulador' | 'emisores';
  /** Filtra elementos que no aportan al alumno (p. ej. warrants vencidos). */
  descartar?: RegExp;
}

export const FUENTES_NOTICIAS: FuenteNoticias[] = [
  { id: 'bce', nombre: 'BCE · Notas de prensa', organismo: 'Banco Central Europeo', url: 'https://www.ecb.europa.eu/rss/press.html', web: 'https://www.ecb.europa.eu/press/html/index.es.html', region: 'ue', tipo: 'banco_central' },
  { id: 'fed', nombre: 'Reserva Federal · Notas de prensa', organismo: 'Reserva Federal (EE. UU.)', url: 'https://www.federalreserve.gov/feeds/press_all.xml', web: 'https://www.federalreserve.gov/newsevents/pressreleases.htm', region: 'us', tipo: 'banco_central' },
  { id: 'boe', nombre: 'Banco de Inglaterra · Noticias', organismo: 'Banco de Inglaterra', url: 'https://www.bankofengland.co.uk/rss/news', web: 'https://www.bankofengland.co.uk/news', region: 'uk', tipo: 'banco_central' },
  { id: 'bde', nombre: 'Banco de España · Noticias', organismo: 'Banco de España', url: 'https://www.bde.es/wbe/es/inicio/rss/rss-noticias/', web: 'https://www.bde.es/wbe/es/noticias-eventos/', region: 'es', tipo: 'banco_central' },
  { id: 'bea', nombre: 'BEA · Publicaciones', organismo: 'Oficina de Análisis Económico (EE. UU.)', url: 'https://apps.bea.gov/rss/rss.xml', web: 'https://www.bea.gov/news/current-releases', region: 'us', tipo: 'estadistica' },
  { id: 'sec', nombre: 'SEC · Notas de prensa', organismo: 'Comisión de Valores de EE. UU.', url: 'https://www.sec.gov/news/pressreleases.rss', web: 'https://www.sec.gov/newsroom/press-releases', region: 'us', tipo: 'regulador' },
  { id: 'esma', nombre: 'ESMA · Noticias', organismo: 'Autoridad Europea de Valores y Mercados', url: 'https://www.esma.europa.eu/rss.xml', web: 'https://www.esma.europa.eu/press-news/esma-news', region: 'ue', tipo: 'regulador' },
  { id: 'cnmv', nombre: 'CNMV · Notas de prensa', organismo: 'Comisión Nacional del Mercado de Valores', url: 'https://www.cnmv.es/portal/RSS/RSS.asmx/GetDatos?iID=1', web: 'https://www.cnmv.es/portal/aldia/notas-prensa', region: 'es', tipo: 'regulador' },
  { id: 'cnmv_ip', nombre: 'CNMV · Información privilegiada', organismo: 'Emisores cotizados en España (vía CNMV)', url: 'https://www.cnmv.es/portal/informacion-privilegiada/RSS.asmx/GetNoticiasCNMV', web: 'https://www.cnmv.es/Portal/Informacion-privilegiada/AlDia-IP.aspx', region: 'es', tipo: 'emisores' },
  { id: 'cnmv_oir', nombre: 'CNMV · Otra información relevante', organismo: 'Emisores cotizados en España (vía CNMV)', url: 'https://www.cnmv.es/portal/Otra-Informacion-Relevante/RSS.asmx/GetNoticiasCNMV', web: 'https://www.cnmv.es/Portal/Otra-Informacion-Relevante/AlDia-OIR.aspx', region: 'es', tipo: 'emisores', descartar: /warrant|knock-?out|certificad|turbo|bonus cap/i },
];

export interface FuenteCalendario { id: string; nombre: string; organismo: string; url: string; region: Region; formato: 'html' | 'ics' }

export const FUENTES_CALENDARIO: FuenteCalendario[] = [
  { id: 'cal_bce', nombre: 'BCE · Reuniones del Consejo de Gobierno', organismo: 'Banco Central Europeo', url: 'https://www.ecb.europa.eu/press/calendars/mgcgc/html/index.en.html', region: 'ue', formato: 'html' },
  { id: 'cal_fomc', nombre: 'Fed · Calendario del FOMC', organismo: 'Reserva Federal (EE. UU.)', url: 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm', region: 'us', formato: 'html' },
  { id: 'cal_bea', nombre: 'BEA · Calendario de publicaciones', organismo: 'Oficina de Análisis Económico (EE. UU.)', url: 'https://www.bea.gov/news/schedule', region: 'us', formato: 'html' },
  { id: 'cal_ine', nombre: 'INE · Calendario de estadísticas', organismo: 'Instituto Nacional de Estadística (España)', url: 'https://www.ine.es/dynt3/Calendario/calendario.ics', region: 'es', formato: 'ics' },
];

/** Comparativa de fuentes para la pestaña «Fuentes y costes». Precios consultados el 7/12/2026: compruébalos antes de contratar. */
export interface Alternativa { nombre: string; que: string; coste: string; limite: string; uso: string; enlace: string }

export const ALTERNATIVAS: Alternativa[] = [
  { nombre: 'Fuentes oficiales (RSS, ICS y páginas públicas)', que: 'Bancos centrales, estadísticas, reguladores y emisores', coste: 'Gratis', limite: 'Sin clave. Formatos distintos en cada fuente; cada una publica su propio calendario.', uso: 'Lo que usa el radar (versión mínima).', enlace: 'https://www.ecb.europa.eu/home/html/rss.en.html' },
  { nombre: 'BLS (empleo e IPC de EE. UU.)', que: 'Calendario y notas oficiales', coste: 'Gratis', limite: 'Bloquea las peticiones automáticas sin identificación (error 403 en la prueba). Se puede usar su API con registro gratuito.', uso: 'Pendiente: añadir con clave gratuita de la API de BLS.', enlace: 'https://www.bls.gov/schedule/' },
  { nombre: 'Eurostat (euroindicadores)', que: 'IPCA, paro y PIB de la zona euro', coste: 'Gratis', limite: 'La dirección del calendario ICS publicada dio error 404 en la prueba.', uso: 'Pendiente: localizar la nueva dirección del calendario.', enlace: 'https://ec.europa.eu/eurostat/news/release-calendar' },
  { nombre: 'INE (calendario ICS)', que: 'IPC, EPA y PIB de España', coste: 'Gratis', limite: 'No se pudo conectar el 7/12/2026, ni en pruebas ni en producción (posible problema de certificado de su servidor).', uso: 'Preparado: se mostrará en cuanto responda. Alternativa: su API JSON Tempus.', enlace: 'https://www.ine.es/daco/daco41/calen_ics.htm' },
  { nombre: 'BCE · tipos de cambio de referencia', que: 'Cambio oficial del euro frente a otras monedas', coste: 'Gratis', limite: 'Un dato por día hábil, hacia las 16:00 CET.', uso: 'Divisas «Real · cierre diario» del simulador.', enlace: 'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html' },
  { nombre: 'CoinGecko (plan Demo)', que: 'Precios de criptomonedas', coste: 'Gratis con clave Demo', limite: 'Unas 100 llamadas/min y 10.000/mes; histórico de 365 días; exige citar «Datos de CoinGecko».', uso: 'Criptomonedas «Real · retrasado» del simulador.', enlace: 'https://www.coingecko.com/en/api/pricing' },
  { nombre: 'Widgets de TradingView', que: 'Cotizaciones y calendario económico (paneles incrustados)', coste: 'Gratis', limite: 'Datos reales con retraso, mostrados por TradingView con su marca. No se pueden copiar ni reutilizar sus datos. Solo se cargan si el usuario los activa.', uso: 'Pestaña «Mercado real (TradingView)» y página Mercado real.', enlace: 'https://www.tradingview.com/widget-docs/' },
  { nombre: 'GDELT', que: 'Noticias de medios de todo el mundo (geopolítica)', coste: 'Gratis', limite: 'Sin clave, pero con límite de frecuencia. Son medios de comunicación, no fuentes oficiales.', uso: 'Opcional para geopolítica.', enlace: 'https://www.gdeltproject.org/' },
  { nombre: 'Marketaux', que: 'Noticias financieras con entidades y sentimiento', coste: 'Gratis 100 peticiones/día; planes de pago', limite: 'Gratis: 3 artículos por petición.', uso: 'Ampliación para acciones y cripto.', enlace: 'https://www.marketaux.com/pricing' },
  { nombre: 'Finnhub', que: 'Noticias de empresas, calendario de resultados y económico', coste: 'Gratis (uso personal); de pago desde unos 50 $/mes', limite: 'El calendario económico es de pago. El plan gratis no permite uso comercial.', uso: 'Ampliación para resultados.', enlace: 'https://finnhub.io/pricing' },
  { nombre: 'Alpha Vantage', que: 'Noticias y sentimiento', coste: 'Gratis 25 peticiones/día; de pago desde 49,99 $/mes', limite: 'Muy pocas peticiones en el plan gratis.', uso: 'No recomendado para un radar con muchas fuentes.', enlace: 'https://www.alphavantage.co/premium/' },
  { nombre: 'Trading Economics', que: 'Calendario económico mundial (≈150 países)', coste: 'De pago; precio a medida (terceros citan desde unos 149 $/mes)', limite: 'Requiere contrato y licencia de redistribución.', uso: 'Calendario completo si el proyecto crece.', enlace: 'https://tradingeconomics.com/api/pricing.aspx' },
  { nombre: 'NewsAPI.org', que: 'Titulares de medios generalistas', coste: 'Business 449 $/mes', limite: 'El plan gratis solo vale para desarrollo, no para una web publicada.', uso: 'No recomendado.', enlace: 'https://newsapi.org/pricing' },
];
