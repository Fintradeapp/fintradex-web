// Guía educativa por tipo de noticia: contexto, escenarios posibles y riesgos de interpretación.
// Es GENÉRICA para cada categoría: no analiza la noticia concreta, no predice precios y no recomienda operar.
import type { Categoria } from './tipos';

export interface Guia { contexto: string; escenarios: string[]; riesgos: string[] }

const COMUNES = [
  'Una noticia publicada no es lo mismo que un acontecimiento futuro: comprueba la fecha y si el hecho ya ocurrió.',
  'El mercado suele reaccionar a la diferencia entre lo esperado y lo publicado, no al dato en sí.',
  'El titular puede no recoger matices importantes: lee el documento original antes de sacar conclusiones.',
];

export const GUIAS: Record<Categoria, Guia> = {
  tipos: {
    contexto: 'Los bancos centrales fijan el tipo de interés oficial para controlar la inflación y apoyar el crecimiento. El tipo influye en el coste del crédito, en el valor de la divisa y en la valoración de bonos y acciones.',
    escenarios: [
      'Si el banco sube tipos o anuncia subidas, la divisa suele apreciarse y los bonos pueden bajar de precio.',
      'Si baja tipos o anuncia rebajas, la divisa puede debilitarse y las acciones de crecimiento suelen beneficiarse.',
      'Si mantiene tipos, el mercado se fija en el comunicado y la rueda de prensa: el tono puede pesar más que la decisión.',
    ],
    riesgos: ['La reacción depende de lo que ya estaba descontado.', 'Las proyecciones del banco no son compromisos.', 'Las primeras reacciones del precio pueden revertirse en minutos.'],
  },
  bancos_centrales: {
    contexto: 'Los comunicados, discursos y actas de los bancos centrales dan pistas sobre su política futura. Los mercados analizan cada palabra.',
    escenarios: [
      'Un tono más estricto (preocupación por la inflación) suele asociarse a tipos más altos durante más tiempo.',
      'Un tono más flexible (preocupación por el crecimiento) suele asociarse a posibles bajadas de tipos.',
      'Muchos comunicados son administrativos (nombramientos, autorizaciones) y no afectan a los precios.',
    ],
    riesgos: ['Un discurso individual no es la postura oficial del comité.', 'Traducir o resumir puede cambiar el matiz.', 'No confundas una nota informativa con una decisión de política monetaria.'],
  },
  inflacion: {
    contexto: 'La inflación mide la subida de los precios. Es el principal objetivo de los bancos centrales (en la zona euro, el 2 % a medio plazo).',
    escenarios: [
      'Un dato por encima de lo esperado puede reforzar la expectativa de tipos más altos.',
      'Un dato por debajo de lo esperado puede reforzar la expectativa de bajadas de tipos.',
      'Un dato en línea con lo esperado suele tener poco efecto.',
    ],
    riesgos: ['Distingue la inflación general de la subyacente (sin energía ni alimentos).', 'Mira la tasa interanual y la mensual.', 'Los datos preliminares se revisan.'],
  },
  empleo: {
    contexto: 'El mercado laboral indica la fortaleza de la economía y la presión sobre los salarios, que afecta a la inflación.',
    escenarios: [
      'Un empleo fuerte puede apoyar la divisa y la expectativa de tipos altos.',
      'Un empleo débil puede aumentar la expectativa de estímulos o bajadas de tipos.',
      'Los salarios pueden pesar más que el número de empleos.',
    ],
    riesgos: ['Los datos se revisan, a veces mucho.', 'Hay efectos estacionales.', 'Una cifra aislada no marca una tendencia.'],
  },
  pib: {
    contexto: 'El PIB mide la producción de bienes y servicios de una economía. Suele publicarse en varias estimaciones (avance, segunda y final).',
    escenarios: [
      'Un crecimiento superior al esperado puede apoyar la bolsa y la divisa.',
      'Un crecimiento inferior o negativo puede aumentar el temor a una recesión.',
      'La composición (consumo, inversión, exportaciones) da más información que la cifra total.',
    ],
    riesgos: ['Distingue tasa trimestral, anualizada e interanual.', 'Las primeras estimaciones se revisan.', 'Es un dato del pasado: describe trimestres ya cerrados.'],
  },
  resultados: {
    contexto: 'Las empresas cotizadas publican sus resultados y otra información relevante a través del supervisor (en España, la CNMV).',
    escenarios: [
      'Resultados mejores de lo esperado pueden impulsar la acción.',
      'Resultados peores o previsiones rebajadas pueden presionarla a la baja.',
      'Dividendos, ampliaciones de capital o compras de empresas cambian el valor por acción.',
    ],
    riesgos: ['Compara con lo esperado, no con el año anterior.', 'Revisa los resultados ajustados y los extraordinarios.', 'Una comunicación a la CNMV no es siempre una mala o buena noticia.'],
  },
  regulacion: {
    contexto: 'Los reguladores (CNMV, ESMA, SEC) supervisan los mercados, aprueban normas y sancionan incumplimientos.',
    escenarios: [
      'Una norma nueva puede cambiar los costes o el modelo de negocio de un sector.',
      'Una sanción puede afectar a la empresa sancionada y a su reputación.',
      'Muchas comunicaciones son consultas o guías sin efecto inmediato en los precios.',
    ],
    riesgos: ['Distingue una propuesta o consulta de una norma aprobada.', 'Comprueba la fecha de entrada en vigor.', 'El efecto suele ser a largo plazo.'],
  },
  geopolitica: {
    contexto: 'Conflictos, sanciones, aranceles o elecciones pueden cambiar el comercio, la energía y la confianza de los inversores.',
    escenarios: [
      'La incertidumbre suele favorecer activos considerados refugio (oro, algunas divisas, bonos).',
      'Las sanciones o conflictos en zonas productoras pueden mover el petróleo y el gas.',
      'Si la tensión se reduce, los activos de riesgo pueden recuperarse.',
    ],
    riesgos: ['Las primeras informaciones pueden ser incompletas o falsas.', 'Distingue hechos confirmados de rumores.', 'El efecto puede ser breve.'],
  },
  macro: {
    contexto: 'Los datos macroeconómicos (actividad, precios, empleo, comercio) describen el estado de la economía y orientan a los bancos centrales.',
    escenarios: [
      'Datos mejores de lo esperado pueden apoyar la divisa y la bolsa.',
      'Datos peores pueden reforzar la expectativa de estímulos.',
      'Un dato secundario suele tener poco efecto si no cambia la tendencia.',
    ],
    riesgos: ['Comprueba el periodo al que se refiere el dato.', 'Distingue datos preliminares y definitivos.', 'Un dato aislado no marca una tendencia.'],
  },
  financiera: {
    contexto: 'Información del sistema financiero, de los mercados o de empresas concretas.',
    escenarios: [
      'Puede afectar a la empresa o sector mencionado.',
      'Muchas noticias son informativas y no mueven los precios.',
      'El efecto depende de si la información era conocida.',
    ],
    riesgos: ['Lee el documento original.', 'No confundas la fecha de publicación con la del hecho.', 'Una noticia no es una recomendación de compra o venta.'],
  },
};

const PRIORIDAD: Categoria[] = ['tipos', 'inflacion', 'empleo', 'pib', 'resultados', 'geopolitica', 'regulacion', 'bancos_centrales', 'macro', 'financiera'];

export function guiaPara(categorias: Categoria[]): Guia & { categoria: Categoria; comunes: string[] } {
  const c = PRIORIDAD.find((p) => categorias.includes(p)) ?? 'financiera';
  return { ...GUIAS[c], categoria: c, comunes: COMUNES };
}
