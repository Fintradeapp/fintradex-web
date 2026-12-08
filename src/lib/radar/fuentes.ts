// Catálogo de fuentes del Radar. Para añadir una fuente: añade una entrada aquí y pruébala con `npm run radar:probar`.
// Solo canales RSS públicos de cada fuente: el Radar muestra el titular, un extracto breve y el enlace al original.
// Nunca copia artículos completos. Si una fuente deja de responder, se indica y no se sustituye por nada.

export type Region = 'ue' | 'es' | 'us' | 'uk' | 'global';
export type Seccion = 'bolsa' | 'economia' | 'forex' | 'cripto' | 'empresas' | 'materias_primas' | 'bancos_centrales' | 'tecnologia';

export interface FuenteNoticias {
  id: string;
  nombre: string;
  /** Nombre corto que se muestra en cada noticia. */
  organismo: string;
  url: string;
  web: string;
  region: Region;
  tipo: 'banco_central' | 'estadistica' | 'regulador' | 'emisores' | 'medio';
  idioma: 'es' | 'en';
  /** Sección por defecto si las palabras clave no indican otra. */
  seccion: Seccion;
  /** Cada cuántos minutos, como mínimo, se vuelve a consultar (respeta los límites de cada fuente). */
  cadaMinutos: number;
  /** Dominios válidos para los enlaces: una noticia cuyo enlace no es de la fuente no se publica. */
  dominios: string[];
  /** Mostrar la imagen que la propia fuente incluye en su canal RSS (enlazada, no copiada). */
  /** Filtra elementos que no aportan (p. ej. warrants vencidos). */
  descartar?: RegExp;
}

const oficial = (f: Omit<FuenteNoticias, 'cadaMinutos'>): FuenteNoticias => ({ ...f, cadaMinutos: 10 });
/*
 * Medios de comunicación: por prudencia legal (derecho de los editores de prensa, art. 15 de la Directiva (UE) 2019/790,
 * derechos de autor de textos y fotografías) de los medios solo se muestran el titular, la fuente, la hora y el enlace.
 * Nunca su extracto, su imagen ni una traducción. Las fuentes oficiales sí conservan su resumen.
 */
const medio = (f: Omit<FuenteNoticias, 'cadaMinutos' | 'tipo'>): FuenteNoticias => ({ ...f, tipo: 'medio', cadaMinutos: 2 });
const cnbc = (id: string, nombre: string, canal: string, seccion: Seccion) => medio({ id, nombre: `CNBC · ${nombre}`, organismo: 'CNBC', url: `https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=${canal}`, web: 'https://www.cnbc.com/', region: 'us', idioma: 'en', seccion, dominios: ['cnbc.com'] });
const mw = (canal: string, nombre: string, seccion: Seccion) => medio({ id: `mw_${canal}`, nombre: `MarketWatch · ${nombre}`, organismo: 'MarketWatch', url: `https://feeds.content.dowjones.io/public/rss/mw_${canal}`, web: 'https://www.marketwatch.com/', region: 'us', idioma: 'en', seccion, dominios: ['marketwatch.com'] });
const bbg = (canal: string, nombre: string, seccion: Seccion) => medio({ id: `bloomberg_${canal}`, nombre: `Bloomberg · ${nombre}`, organismo: 'Bloomberg', url: `https://feeds.bloomberg.com/${canal}/news.rss`, web: 'https://www.bloomberg.com/', region: 'global', idioma: 'en', seccion, dominios: ['bloomberg.com'] });
const ft = (canal: string, nombre: string, seccion: Seccion) => medio({ id: `ft_${canal.replace(/\W/g, '_')}`, nombre: `Financial Times · ${nombre}`, organismo: 'Financial Times', url: `https://www.ft.com/${canal}?format=rss`, web: 'https://www.ft.com/', region: 'global', idioma: 'en', seccion, dominios: ['ft.com'] });

/*
 * Reuters y Associated Press no ofrecen un canal RSS público oficial: sus noticias se distribuyen con licencia
 * (Reuters Connect, AP Media API). Por eso no están en la lista; ver ALTERNATIVAS.
 */
/**
 * Fuentes cuyas notas se pueden traducir: obras del gobierno de EE. UU., de dominio público (17 U.S.C. § 105).
 * El resto (BCE, Banco de Inglaterra, Banco de España, ESMA, CNMV) permiten reproducir sus notas citándolas,
 * pero «fielmente, sin manipular ni alterar» su contenido: se muestran siempre en su idioma original.
 */
export const TRADUCIBLES = new Set(['fed', 'sec', 'bea']);

/** Fuentes que Radar consulta y muestra: solo organismos oficiales, que publican sus notas para su difusión. */
export const FUENTES_NOTICIAS: FuenteNoticias[] = [
  oficial({ id: 'bce', nombre: 'BCE · Notas de prensa', organismo: 'Banco Central Europeo', url: 'https://www.ecb.europa.eu/rss/press.html', web: 'https://www.ecb.europa.eu/press/html/index.es.html', region: 'ue', idioma: 'en', seccion: 'bancos_centrales', dominios: ['ecb.europa.eu'], tipo: 'banco_central' }),
  oficial({ id: 'fed', nombre: 'Reserva Federal · Notas de prensa', organismo: 'Reserva Federal (EE. UU.)', url: 'https://www.federalreserve.gov/feeds/press_all.xml', web: 'https://www.federalreserve.gov/newsevents/pressreleases.htm', region: 'us', idioma: 'en', seccion: 'bancos_centrales', dominios: ['federalreserve.gov'], tipo: 'banco_central' }),
  oficial({ id: 'boe', nombre: 'Banco de Inglaterra · Noticias', organismo: 'Banco de Inglaterra', url: 'https://www.bankofengland.co.uk/rss/news', web: 'https://www.bankofengland.co.uk/news', region: 'uk', idioma: 'en', seccion: 'bancos_centrales', dominios: ['bankofengland.co.uk'], tipo: 'banco_central' }),
  oficial({ id: 'bde', nombre: 'Banco de España · Noticias', organismo: 'Banco de España', url: 'https://www.bde.es/wbe/es/inicio/rss/rss-noticias/', web: 'https://www.bde.es/wbe/es/noticias-eventos/', region: 'es', idioma: 'es', seccion: 'bancos_centrales', dominios: ['bde.es'], tipo: 'banco_central' }),
  oficial({ id: 'bea', nombre: 'BEA · Publicaciones', organismo: 'Oficina de Análisis Económico (EE. UU.)', url: 'https://apps.bea.gov/rss/rss.xml', web: 'https://www.bea.gov/news/current-releases', region: 'us', idioma: 'en', seccion: 'economia', dominios: ['bea.gov'], tipo: 'estadistica' }),
  oficial({ id: 'sec', nombre: 'SEC · Notas de prensa', organismo: 'Comisión de Valores de EE. UU.', url: 'https://www.sec.gov/news/pressreleases.rss', web: 'https://www.sec.gov/newsroom/press-releases', region: 'us', idioma: 'en', seccion: 'empresas', dominios: ['sec.gov'], tipo: 'regulador' }),
  oficial({ id: 'esma', nombre: 'ESMA · Noticias', organismo: 'Autoridad Europea de Valores y Mercados', url: 'https://www.esma.europa.eu/rss.xml', web: 'https://www.esma.europa.eu/press-news/esma-news', region: 'ue', idioma: 'en', seccion: 'bolsa', dominios: ['esma.europa.eu'], tipo: 'regulador' }),
  oficial({ id: 'cnmv', nombre: 'CNMV · Notas de prensa', organismo: 'Comisión Nacional del Mercado de Valores', url: 'https://www.cnmv.es/portal/RSS/RSS.asmx/GetDatos?iID=1', web: 'https://www.cnmv.es/portal/aldia/notas-prensa', region: 'es', idioma: 'es', seccion: 'bolsa', dominios: ['cnmv.es'], tipo: 'regulador' }),
  oficial({ id: 'cnmv_ip', nombre: 'CNMV · Información privilegiada', organismo: 'Emisores cotizados en España (vía CNMV)', url: 'https://www.cnmv.es/portal/informacion-privilegiada/RSS.asmx/GetNoticiasCNMV', web: 'https://www.cnmv.es/Portal/Informacion-privilegiada/AlDia-IP.aspx', region: 'es', idioma: 'es', seccion: 'empresas', dominios: ['cnmv.es'], tipo: 'emisores' }),
  oficial({ id: 'cnmv_oir', nombre: 'CNMV · Otra información relevante', organismo: 'Emisores cotizados en España (vía CNMV)', url: 'https://www.cnmv.es/portal/Otra-Informacion-Relevante/RSS.asmx/GetNoticiasCNMV', web: 'https://www.cnmv.es/Portal/Otra-Informacion-Relevante/AlDia-OIR.aspx', region: 'es', idioma: 'es', seccion: 'empresas', dominios: ['cnmv.es'], tipo: 'emisores', descartar: /warrant|knock-?out|certificad|turbo|bonus cap/i }),
];

/*
 * Medios de comunicación: DESACTIVADOS. FintradeX tiene uso comercial y estos canales RSS no lo autorizan
 * sin permiso (varios los limitan al uso personal o no comercial). Para activar uno, consigue antes su licencia
 * o permiso por escrito y pásalo a FUENTES_NOTICIAS. Nunca se consultan ni se muestran mientras estén aquí.
 */
export const MEDIOS_SIN_LICENCIA: FuenteNoticias[] = [
  cnbc('cnbc_top', 'Última hora', '100003114', 'bolsa'),
  cnbc('cnbc_mercados', 'Mercados', '15839069', 'bolsa'),
  cnbc('cnbc_economia', 'Economía', '20910258', 'economia'),
  cnbc('cnbc_finanzas', 'Finanzas', '10000664', 'bolsa'),
  cnbc('cnbc_resultados', 'Resultados', '15839135', 'empresas'),
  cnbc('cnbc_tecnologia', 'Tecnología', '19854910', 'tecnologia'),
  mw('topstories', 'Principales', 'bolsa'),
  mw('realtimeheadlines', 'Titulares al momento', 'bolsa'),
  mw('marketpulse', 'Market Pulse', 'bolsa'),
  bbg('markets', 'Mercados', 'bolsa'),
  bbg('economics', 'Economía', 'economia'),
  bbg('technology', 'Tecnología', 'tecnologia'),
  ft('markets', 'Mercados', 'bolsa'),
  ft('global-economy', 'Economía mundial', 'economia'),
  ft('companies', 'Empresas', 'empresas'),
  medio({ id: 'coindesk', nombre: 'CoinDesk', organismo: 'CoinDesk', url: 'https://www.coindesk.com/arc/outboundfeeds/rss/', web: 'https://www.coindesk.com/', region: 'global', idioma: 'en', seccion: 'cripto', dominios: ['coindesk.com'] }),
  medio({ id: 'expansion_mercados', nombre: 'Expansión · Mercados', organismo: 'Expansión', url: 'https://e00-expansion.uecdn.es/rss/mercados.xml', web: 'https://www.expansion.com/mercados.html', region: 'es', idioma: 'es', seccion: 'bolsa', dominios: ['expansion.com'] }),
  medio({ id: 'expansion_economia', nombre: 'Expansión · Economía', organismo: 'Expansión', url: 'https://e00-expansion.uecdn.es/rss/economia.xml', web: 'https://www.expansion.com/economia.html', region: 'es', idioma: 'es', seccion: 'economia', dominios: ['expansion.com'] }),
  medio({ id: 'cincodias', nombre: 'Cinco Días', organismo: 'Cinco Días', url: 'https://feeds.elpais.com/mrss-s/pages/ep/site/cincodias.elpais.com/portada', web: 'https://cincodias.elpais.com/', region: 'es', idioma: 'es', seccion: 'economia', dominios: ['elpais.com'] }),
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
  { nombre: 'CoinGecko (plan Demo)', que: 'Precios de criptomonedas', coste: 'Gratis con clave Demo', limite: 'Unas 100 llamadas/min y 10.000/mes; histórico de 365 días; exige citar «Datos de CoinGecko». El plan Demo no incluye licencia comercial: el uso comercial empieza en el plan Basic (unos 35 $/mes, consultado el 8/12/2026).', uso: 'Criptomonedas «Real · retrasado» del simulador. Sustituir antes del uso comercial.', enlace: 'https://www.coingecko.com/en/api/pricing' },
  { nombre: 'CoinMarketCap (plan Basic)', que: 'Precios de criptomonedas', coste: 'Gratis con clave', limite: 'Unas 15.000 llamadas/mes. Según su página de precios incluye uso comercial (un producto, hasta 100.000 usuarios, sin revender los datos); su FAQ lo orienta a proyectos personales: confirmar en sus condiciones comerciales antes de usarlo.', uso: 'Alternativa propuesta a CoinGecko para el uso comercial. Pendiente de clave (CMC_API_KEY).', enlace: 'https://coinmarketcap.com/api/pricing' },
  { nombre: 'Widgets de TradingView', que: 'Cotizaciones y calendario económico (paneles incrustados)', coste: 'Gratis', limite: 'Datos reales con retraso, mostrados por TradingView con su marca. No se pueden copiar ni reutilizar sus datos. Solo se cargan si el usuario los activa.', uso: 'Pestaña «Mercado real (TradingView)» y página Mercado real.', enlace: 'https://www.tradingview.com/widget-docs/' },
  { nombre: 'Reuters (Reuters Connect)', que: 'Agencia de noticias financieras de referencia', coste: 'De pago, con contrato', limite: 'No ofrece canal RSS público oficial: sus noticias se distribuyen con licencia.', uso: 'No incluida. Se puede añadir con licencia.', enlace: 'https://www.reutersconnect.com/' },
  { nombre: 'Associated Press (AP Media API)', que: 'Agencia de noticias generalista y económica', coste: 'De pago, con contrato', limite: 'No ofrece canal RSS público oficial: requiere licencia.', uso: 'No incluida. Se puede añadir con licencia.', enlace: 'https://developer.ap.org/' },
  { nombre: 'GDELT', que: 'Noticias de medios de todo el mundo (geopolítica)', coste: 'Gratis', limite: 'Sin clave, pero con límite de frecuencia. Son medios de comunicación, no fuentes oficiales.', uso: 'Opcional para geopolítica.', enlace: 'https://www.gdeltproject.org/' },
  { nombre: 'Marketaux', que: 'Noticias financieras con entidades y sentimiento', coste: 'Gratis 100 peticiones/día; planes de pago', limite: 'Gratis: 3 artículos por petición.', uso: 'Ampliación para acciones y cripto.', enlace: 'https://www.marketaux.com/pricing' },
  { nombre: 'Finnhub', que: 'Noticias de empresas, calendario de resultados y económico', coste: 'Gratis (uso personal); de pago desde unos 50 $/mes', limite: 'El calendario económico es de pago. El plan gratis no permite uso comercial.', uso: 'Ampliación para resultados.', enlace: 'https://finnhub.io/pricing' },
  { nombre: 'Alpha Vantage', que: 'Noticias y sentimiento', coste: 'Gratis 25 peticiones/día; de pago desde 49,99 $/mes', limite: 'Muy pocas peticiones en el plan gratis.', uso: 'No recomendado para un radar con muchas fuentes.', enlace: 'https://www.alphavantage.co/premium/' },
  { nombre: 'Trading Economics', que: 'Calendario económico mundial (≈150 países)', coste: 'De pago; precio a medida (terceros citan desde unos 149 $/mes)', limite: 'Requiere contrato y licencia de redistribución.', uso: 'Calendario completo si el proyecto crece.', enlace: 'https://tradingeconomics.com/api/pricing.aspx' },
  { nombre: 'NewsAPI.org', que: 'Titulares de medios generalistas', coste: 'Business 449 $/mes', limite: 'El plan gratis solo vale para desarrollo, no para una web publicada.', uso: 'No recomendado.', enlace: 'https://newsapi.org/pricing' },
];
