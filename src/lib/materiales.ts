// Catálogo de los materiales formativos de FintradeX que se leen dentro de la app.
// El contenido se genera con scripts/importar-materiales.mjs a partir de las ediciones originales.
export type IdLibro = 'ebook' | 'curso-claude' | 'casos';
export interface Libro { id: IdLibro | 'prompts'; titulo: string; tipo: string; descripcion: string; detalle: string; pdf: string; paginas: string }

export const MATERIALES: Libro[] = [
  { id: 'ebook', titulo: 'Trading desde cero', tipo: 'Ebook', paginas: '28 capítulos y 6 anexos',
    descripcion: 'Mercados, órdenes, análisis técnico y fundamental, gestión del riesgo y del capital, psicología, TradingView, Pine Script, backtesting y análisis cuantitativo.',
    detalle: 'Con ejercicios, autoevaluación y soluciones.', pdf: '/materiales/FintradeX_Trading_desde_cero.pdf' },
  { id: 'curso-claude', titulo: 'Claude para trading', tipo: 'Curso de Claude', paginas: '20 lecciones y 6 anexos',
    descripcion: 'Cómo usar Claude para estudiar los mercados: proyectos, documentos, CSV, capturas, Pine Script, backtesting, Claude Code, MCP y una rutina de investigación.',
    detalle: 'Cada lección indica si su paso de la interfaz está verificado.', pdf: '/materiales/FintradeX_Claude_para_trading.pdf' },
  { id: 'prompts', titulo: 'Biblioteca de prompts', tipo: 'Biblioteca', paginas: '40 prompts en 6 categorías',
    descripcion: 'Prompts listos para copiar: análisis de mercado, estrategias, gestión del riesgo, TradingView y Pine Script, análisis cuantitativo y formación.',
    detalle: 'Cada uno con objetivo, datos necesarios, ejemplo, limitaciones y advertencias.', pdf: '/materiales/FintradeX_Biblioteca_de_prompts.pdf' },
  { id: 'casos', titulo: 'Casos prácticos de análisis de mercado', tipo: 'Libro de casos', paginas: '9 casos resueltos',
    descripcion: 'Un método de 17 puntos aplicado a 9 situaciones con datos simulados: contexto, lectura, escenarios, plan, desenlace y lección. Incluye los casos en que el análisis falla.',
    detalle: 'Con plantilla para tus propios casos.', pdf: '/materiales/FintradeX_Casos_practicos.pdf' },
];
export const MATERIAL = Object.fromEntries(MATERIALES.map((m) => [m.id, m])) as Record<Libro['id'], Libro>;
