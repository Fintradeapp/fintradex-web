// Clasificación por reglas (palabras clave). Es una estimación automática: no la hace un analista.
import type { Categoria, Importancia, Mercado } from './tipos';
import type { FuenteNoticias, Region } from './fuentes';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const REGLAS: [Categoria, RegExp][] = [
  ['tipos', /\b(interest rates?|policy rates?|bank rate|federal funds|deposit facility|key ecb interest|tipos? de interes|tipo oficial|rate decision|monetary policy (decision|statement|summary)|fomc statement)\b/],
  ['bancos_centrales', /\b(monetary policy|governing council|fomc|federal open market|monetary policy committee|financial policy committee|politica monetaria|consejo de gobierno|central bank|banco central|lagarde|powell|bailey|escriva)\b/],
  ['inflacion', /\b(inflation|consumer prices?|cpi|hicp|price index|pce price|deflator|inflacion|ipc|ipca|precios de consumo)\b/],
  ['empleo', /\b(employment|unemployment|payrolls?|labou?r market|jobs|empleo|paro|desempleo|epa|afiliacion|mercado laboral|wages|salarios)\b/],
  ['pib', /\b(gdp|gross domestic product|pib|producto interior bruto|economic growth|crecimiento economico|recession|recesion)\b/],
  ['resultados', /\b(results|earnings|quarterly report|resultados|beneficio neto|dividend[oa]?s?|guidance|previsiones|cuentas anuales|informe financiero)\b/],
  ['regulacion', /\b(rules?|regulation|regulatory|circular|supervis\w*|enforcement|charges?|fined?|penalt\w*|sancion\w*|multa|mica|consultation|consulta publica|normativa|directiva|guidelines|orientaciones)\b/],
  ['geopolitica', /\b(sanctions?|war|conflict|tariffs?|aranceles?|geopolitic\w*|ukraine|ucrania|russia|rusia|middle east|oriente proximo|embargo|elections?|elecciones|guerra|invasion|terror\w*)\b/],
];

const INESPERADO = /\b(emergency|unscheduled|intermeeting|unexpected|surprise|extraordinar\w*|urgente|de emergencia|inesperad\w*|suspend\w*|halt(ed)?|default|quiebra|bankrupt\w*|cyber ?attack|ciberataque)\b/;
const CRIPTO = /\b(crypto\w*|cripto\w*|bitcoin|ether(eum)?|stablecoins?|mica|digital assets?|activos digitales|tokeni[sz]\w*|blockchain)\b/;
const MATERIAS = /\b(oil|crude|brent|petroleo|gas|energy|energia|gold|oro|commodit\w*|materias primas|wheat|trigo|copper|cobre)\b/;

const ACTIVOS_REGION: Record<Region, string[]> = {
  ue: ['EUR/USD', 'Euro Stoxx 50', 'Bund alemán'],
  es: ['IBEX 35', 'EUR/USD', 'Bono español a 10 años'],
  us: ['EUR/USD', 'USD/JPY', 'S&P 500', 'Bono de EE. UU. a 10 años'],
  uk: ['GBP/USD', 'EUR/GBP', 'FTSE 100', 'Gilt británico'],
  global: ['S&P 500', 'EUR/USD'],
};

export interface Clasificacion {
  categorias: Categoria[];
  mercados: Mercado[];
  activos: string[];
  importancia: Importancia;
  motivoImportancia: string;
  inesperado: boolean;
}

export function clasificar(titular: string, resumen: string, f: Pick<FuenteNoticias, 'id' | 'tipo' | 'region'>): Clasificacion {
  const t = norm(`${titular} ${resumen}`);
  const titularN = norm(titular);
  const cats = new Set<Categoria>();
  for (const [c, re] of REGLAS) if (re.test(t)) cats.add(c);
  if (f.tipo === 'banco_central') cats.add('bancos_centrales');
  if (f.tipo === 'regulador') cats.add('regulacion');
  if (f.tipo === 'emisores' && /resultad|beneficio|dividend|cuentas|informe financiero|results|earnings/.test(t)) cats.add('resultados');
  if (cats.has('inflacion') || cats.has('empleo') || cats.has('pib') || f.tipo === 'estadistica') cats.add('macro');
  if (f.tipo === 'emisores' || cats.size === 0) cats.add('financiera');

  const inesperado = INESPERADO.test(t);
  const cripto = CRIPTO.test(t);
  const materias = MATERIAS.test(t);

  const merc = new Set<Mercado>();
  if (['tipos', 'bancos_centrales', 'inflacion', 'empleo', 'pib', 'macro'].some((c) => cats.has(c as Categoria))) { merc.add('forex'); merc.add('indices'); }
  if (cats.has('tipos') || cats.has('inflacion')) { merc.add('materias_primas'); merc.add('cripto'); }
  if (cats.has('resultados') || f.tipo === 'emisores') { merc.add('acciones'); merc.add('indices'); }
  if (cats.has('regulacion')) merc.add('acciones');
  if (cats.has('geopolitica')) { merc.add('materias_primas'); merc.add('forex'); merc.add('indices'); }
  if (cripto) merc.add('cripto');
  if (materias) merc.add('materias_primas');
  if (merc.size === 0) merc.add('indices');

  const activos: string[] = [];
  if (f.tipo === 'emisores') activos.push(`Acciones de ${titular.trim()}`);
  activos.push(...ACTIVOS_REGION[f.region]);
  if (merc.has('materias_primas')) activos.push(/gas/.test(t) ? 'Gas natural' : 'Oro', 'Brent');
  if (merc.has('cripto')) activos.push('Bitcoin', 'Ether');

  // Importancia estimada
  let importancia: Importancia = 'baja';
  let motivo = 'Información institucional o de seguimiento.';
  // Notas que aclaran que NO son la decisión de tipos («in addition to decisions setting interest rates»).
  const noEsDecision = /in addition to decisions setting interest rates|distintas de las decisiones por las que se establecen los tipos|statistics|estadisticas|aplicados por las entidades/.test(titularN);
  if (noEsDecision && /in addition to|distintas de/.test(titularN)) cats.delete('tipos');
  const decisionTipos = cats.has('tipos') && !noEsDecision && /(decision|decides|statement|summary|announces|maintains|raises|lowers|cuts|keeps|mantiene|sube|baja|rebaja)/.test(titularN);
  const regional = /\bby (county|state|metro\w*)\b|\bstate (gdp|personal income)\b|por comunidades|provincial/.test(titularN);
  if (inesperado) { importancia = 'alta'; motivo = 'Contiene términos de un acontecimiento no programado.'; }
  else if (decisionTipos) { importancia = 'alta'; motivo = 'Decisión o comunicado de política monetaria.'; }
  else if ((cats.has('inflacion') || cats.has('empleo') || cats.has('pib')) && f.tipo === 'estadistica' && !regional) { importancia = 'alta'; motivo = 'Publicación oficial de un dato macroeconómico clave.'; }
  else if (cats.has('inflacion') || cats.has('empleo') || cats.has('pib') || cats.has('tipos')) { importancia = 'media'; motivo = 'Trata un indicador macroeconómico clave, pero no es la publicación del dato.'; }
  else if (cats.has('resultados') || (f.tipo === 'emisores' && /\b(opa|oferta publica|fusion|adquisicion|dividend\w*|ampliacion de capital|profit warning|takeover|merger)\b/.test(t))) { importancia = 'media'; motivo = 'Resultados u operación corporativa de una empresa cotizada.'; }
  else if (f.tipo === 'emisores') { importancia = 'baja'; motivo = 'Comunicación ordinaria de una empresa cotizada.'; }
  else if (cats.has('geopolitica')) { importancia = 'media'; motivo = 'Acontecimiento geopolítico.'; }
  else if (/speech|remarks|testimony|discurso|comparecencia|interview|entrevista/.test(titularN) && f.tipo === 'banco_central') { importancia = 'media'; motivo = 'Intervención de un responsable de banco central.'; }
  else if (cats.has('regulacion')) { importancia = /final rule|adopts|aprueba|charges|fine|multa|sancion/.test(titularN) ? 'media' : 'baja'; motivo = 'Decisión regulatoria.'; }

  return { categorias: [...cats], mercados: [...merc], activos: [...new Set(activos)].slice(0, 7), importancia, motivoImportancia: motivo, inesperado };
}
