// Tipos del Radar de noticias (compartidos por servidor y navegador).

export type Mercado = 'forex' | 'indices' | 'acciones' | 'materias_primas' | 'cripto';
export type Categoria =
  | 'financiera' | 'macro' | 'bancos_centrales' | 'tipos' | 'inflacion' | 'empleo'
  | 'pib' | 'resultados' | 'regulacion' | 'geopolitica';
export type Importancia = 'alta' | 'media' | 'baja';
/** Estado del dato. El radar nunca muestra noticias simuladas ni dice «en directo»: consulta las fuentes cada 10 minutos. */
export type EstadoDato = 'retrasada' | 'historica';

export interface Noticia {
  id: string;
  titular: string;
  fuente: { id: string; nombre: string; oficial: boolean };
  enlace: string;
  /** Fecha de publicación en ISO 8601 (UTC). */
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
}

export interface RespuestaNoticias {
  generado: string;
  cadaMinutos: number;
  noticias: Noticia[];
  fuentes: EstadoFuente[];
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
