// Tipos del Radar de noticias (compartidos por servidor y navegador).
import type { Seccion } from './fuentes';
export type { Seccion };

export type Mercado = 'forex' | 'indices' | 'acciones' | 'materias_primas' | 'cripto';
export type Categoria =
  | 'financiera' | 'macro' | 'bancos_centrales' | 'tipos' | 'inflacion' | 'empleo'
  | 'pib' | 'resultados' | 'regulacion' | 'geopolitica';
export type Importancia = 'alta' | 'media' | 'baja';
/** Estado del dato. El radar nunca muestra noticias simuladas. */
export type EstadoDato = 'retrasada' | 'historica';

export interface Noticia {
  id: string;
  titular: string;
  fuente: { id: string; nombre: string; oficial: boolean };
  /** Sección del Radar (Bolsa, Economía, Forex…), estimada con reglas. */
  seccion: Seccion;
  idioma: 'es' | 'en';
  /** Imagen que la fuente incluye en su canal RSS (se enlaza, no se copia). */
  imagen: string;
  /** Primera vez que el servidor de FintradeX leyó la noticia en la fuente (ISO). Nunca se modifica. Null si no se pudo guardar. */
  recibida: string | null;
  /** Traducción automática fiel al español (solo si la fuente está en inglés y la IA está activada). */
  traduccion?: { titular: string; resumen: string } | null;
  /** Otras fuentes que informan del mismo acontecimiento (cada una con su enlace). */
  tambien?: { fuente: string; enlace: string; fecha: string }[];
  enlace: string;
  /** Fecha de publicación según la fuente, en ISO 8601 (UTC). Nunca se modifica. */
  fecha: string;
  /** Fecha tal como la da la fuente, con su zona horaria. */
  fechaOriginal: string;
  estado: EstadoDato;
  categorias: Categoria[];
  mercados: Mercado[];
  activos: string[];
  importancia: Importancia;
  motivoImportancia: string;
  /** Acontecimiento no programado (palabras como «emergency», «unscheduled», «extraordinaria»). */
  inesperado: boolean;
  /** Extracto literal de la fuente (sin HTML). Vacío si la fuente no da resumen. */
  resumen: string;
}

export type CategoriaEvento = 'tipos' | 'inflacion' | 'empleo' | 'pib' | 'macro';
export interface Evento {
  id: string;
  titulo: string;
  organismo: string;
  fuenteId: string;
  enlace: string;
  /** Día del evento (AAAA-MM-DD) en la zona horaria del organismo. */
  dia: string;
  /** Hora exacta en ISO (UTC) si la fuente la publica; si no, null. */
  hora: string | null;
  zona: string;
  pais: string;
  categoria: CategoriaEvento;
  importancia: Importancia;
}

export interface EstadoFuente {
  id: string;
  nombre: string;
  ok: boolean;
  elementos: number;
  error?: string;
  consultada: string;
  /** Última vez que respondió bien. */
  ultimoOk?: string | null;
}

export interface RespuestaNoticias {
  /** Hora de esta respuesta. */
  generado: string;
  /** Última consulta correcta a alguna fuente. */
  actualizado: string | null;
  /** Cada cuántos segundos debe volver a preguntar el navegador. */
  cadaSegundos: number;
  noticias: Noticia[];
  fuentes: EstadoFuente[];
  /** Si la traducción automática está activada en el servidor. */
  traduccion: boolean;
}
export interface RespuestaCalendario {
  generado: string;
  eventos: Evento[];
  fuentes: EstadoFuente[];
}

export const NOMBRE_CATEGORIA: Record<Categoria, string> = {
  financiera: 'Financiera', macro: 'Macroeconomía', bancos_centrales: 'Bancos centrales', tipos: 'Tipos de interés',
  inflacion: 'Inflación', empleo: 'Empleo', pib: 'PIB', resultados: 'Resultados empresariales',
  regulacion: 'Regulación', geopolitica: 'Geopolítica',
};
export const NOMBRE_MERCADO: Record<Mercado, string> = {
  forex: 'Forex', indices: 'Índices', acciones: 'Acciones', materias_primas: 'Materias primas', cripto: 'Criptomonedas',
};
export const NOMBRE_ESTADO: Record<EstadoDato, string> = { retrasada: 'Retrasada', historica: 'Histórica' };

export const NOMBRE_SECCION: Record<Seccion, string> = {
  bolsa: 'Bolsa', economia: 'Economía', forex: 'Forex', cripto: 'Criptomonedas', empresas: 'Empresas',
  materias_primas: 'Materias primas', bancos_centrales: 'Bancos centrales', tecnologia: 'Tecnología',
};
