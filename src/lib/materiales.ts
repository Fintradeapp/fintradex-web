// Catálogo de los materiales formativos de FintradeX que se leen dentro de la app.
// El contenido completo está en la base de datos (scripts/importar-materiales.mjs y subir-materiales.mjs);
// pdf es el nombre con que se descarga el archivo desde /api/descargas/<id>.
import { VENTA } from './venta';

export type IdLibro = 'ebook' | 'curso-claude' | 'casos';
export interface Libro { id: IdLibro | 'prompts'; titulo: string; tipo: string; descripcion: string; detalle: string; pdf: string; paginas: string }
/** Entrada del índice de un libro (pública: solo título y estructura). */
export interface Entrada { id: string; titulo: string; parte: string | null; num: string | null; tipo: string }
/** Ficha resumida de un prompt (pública) y ficha completa (solo usuarios con acceso). */
export interface PromptResumen { id: string; nombre: string; nivel: string; objetivo: string }
export interface Prompt extends PromptResumen { numero: number; cuando: string; prompt: string; datos: string[]; ejemplo: { tipo: string; codigo: string; texto: string } | null; limitaciones: string[]; advertencias: string[] }
export interface CategoriaResumen { id: number; nombre: string; intro: string; prompts: PromptResumen[] }
export interface Categoria { id: number; nombre: string; intro: string; prompts: Prompt[] }

export const MATERIALES: Libro[] = [
  { id: 'ebook', titulo: 'Trading desde cero', tipo: 'Ebook', paginas: '28 capítulos y 6 anexos',
    descripcion: 'Mercados, órdenes, análisis técnico y fundamental, gestión del riesgo y del capital, psicología, TradingView, Pine Script, backtesting y análisis cuantitativo.',
    detalle: 'Con ejercicios, autoevaluación y soluciones.', pdf: 'FintradeX_Trading_desde_cero.pdf' },
  { id: 'curso-claude', titulo: 'Claude para trading', tipo: 'Curso de Claude', paginas: '20 lecciones y 6 anexos',
    descripcion: 'Cómo usar Claude para estudiar los mercados: proyectos, documentos, CSV, capturas, Pine Script, backtesting, Claude Code, MCP y una rutina de investigación.',
    detalle: 'Cada lección indica si su paso de la interfaz está verificado.', pdf: 'FintradeX_Claude_para_trading.pdf' },
  { id: 'prompts', titulo: 'Biblioteca de prompts', tipo: 'Biblioteca', paginas: '40 prompts en 6 categorías',
    descripcion: 'Prompts listos para copiar: análisis de mercado, estrategias, gestión del riesgo, TradingView y Pine Script, análisis cuantitativo y formación.',
    detalle: 'Cada uno con objetivo, datos necesarios, ejemplo, limitaciones y advertencias.', pdf: 'FintradeX_Biblioteca_de_prompts.pdf' },
  { id: 'casos', titulo: 'Casos prácticos de análisis de mercado', tipo: 'Libro de casos', paginas: '9 casos resueltos',
    descripcion: 'Un método de 17 puntos aplicado a 9 situaciones con datos simulados: contexto, lectura, escenarios, plan, desenlace y lección. Incluye los casos en que el análisis falla.',
    detalle: 'Con plantilla para tus propios casos.', pdf: 'FintradeX_Casos_practicos.pdf' },
];
export const MATERIAL = Object.fromEntries(MATERIALES.map((m) => [m.id, m])) as Record<Libro['id'], Libro>;

/** Secciones de muestra: las lee cualquier usuario registrado. El resto, solo quien tiene acceso de compra. */
export const MUESTRA: Record<IdLibro, readonly string[]> = { ebook: ['pri', 'uso', 'c01'], 'curso-claude': ['pri', 'uso', 'c01'], casos: ['metodo', 'caso1'] };
export const esMuestra = (libro: IdLibro, seccion: string) => MUESTRA[libro].includes(seccion);
/** Texto que se muestra a los usuarios registrados sin acceso de compra (al material dado, si se indica). */
export function textoSinAcceso(material?: Libro['id']): string {
  if (!VENTA.abierta) return 'El texto completo y los PDF forman parte del pack de materiales de FintradeX, que todavía no está a la venta. Mientras tanto puedes leer las secciones de muestra y usar el simulador gratis.';
  const suelto = material && VENTA.urlLibro(material) ? ` o solo este material por ${VENTA.precioLibro}` : '';
  return `El texto completo y el PDF son de pago: el pack con los cuatro materiales por ${VENTA.precio}${suelto}, pago único. Cómpralo con el correo de tu cuenta y el acceso se activa solo. Mientras tanto puedes leer las secciones de muestra y usar el simulador gratis.`;
}
export const TEXTO_SIN_ACCESO = textoSinAcceso();

/** Lista de espera del pack: versión del texto de consentimiento (cámbiala si cambia el texto). */
export const VERSION_LISTA = '2026-12-09';
export const TEXTO_CONSENTIMIENTO_LISTA = 'Acepto que FintradeX me escriba al correo de mi cuenta para avisarme de la apertura de la venta del pack de materiales y de su precio. Puedo darme de baja cuando quiera desde la página del pack.';
/** Recurso gratuito (lead magnet): lo descarga cualquier usuario registrado. */
export const RECURSO_GRATIS = { id: 'checklist', titulo: 'Antes de abrir una operación', paginas: '4 páginas', pdf: 'FintradeX_Antes_de_abrir_una_operacion.pdf',
  descripcion: 'Checklist de 10 puntos, cálculo del tamaño de la posición y plantilla de diario, extraídos del ebook «Trading desde cero» (capítulos 16 y 19, anexo A).' } as const;
