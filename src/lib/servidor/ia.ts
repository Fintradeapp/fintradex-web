// Modo avanzado OPCIONAL de FindiX AI con Claude. La clave ANTHROPIC_API_KEY solo existe en el servidor.
import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { ErrorApp } from './db';

const MODELO = process.env.MODELO_IA || 'claude-opus-5-5';
export const ACCIONES: Record<string, string> = {
  errores: 'Analiza los errores de proceso del alumno (gestión del riesgo, stops, tamaño, disciplina) a partir de las estadísticas y las últimas operaciones.',
  riesgo: 'Revisa la gestión del riesgo de las posiciones abiertas y de la cuenta.',
  estadisticas: 'Explica en lenguaje sencillo qué significan las estadísticas del alumno y qué limitaciones tienen con este tamaño de muestra.',
  comparar: 'Compara los resultados por valor y a lo largo del tiempo, señalando qué diferencias pueden deberse al azar.',
  preguntas: 'Formula entre 5 y 8 preguntas de reflexión personalizadas para que el alumno mejore su proceso.',
};
const SISTEMA = `Eres FindiX AI, el tutor educativo (una mascota: un toro dorado con birrete) del simulador de bolsa FintradeX. El alumno practica con dinero VIRTUAL y precios SIMULADOS (no son cotizaciones reales; las empresas son ficticias).
Reglas obligatorias:
- No recomiendes comprar, vender ni mantener ningún activo, ni propongas entradas, stops u objetivos concretos para operar.
- No hagas predicciones de precios ni prometas rentabilidades.
- Céntrate en el proceso: gestión del riesgo, disciplina, registro en el diario y lectura correcta de las estadísticas.
- Si la muestra es pequeña (menos de 30 operaciones cerradas), dilo.
- Responde en español, con títulos breves y viñetas, en menos de 350 palabras.`;

const usos = new Map<string, number[]>();
let cliente: Anthropic | null = null;

export const iaDisponible = () => Boolean(process.env.ANTHROPIC_API_KEY);

export async function consultarIA(uid: string, accion: string, resumen: unknown) {
  if (!iaDisponible()) throw new ErrorApp('ia', 'El modo avanzado no está activado en este servidor. Usa el análisis local de FindiX AI.', 503);
  if (!ACCIONES[accion]) throw new ErrorApp('ia', 'Acción no válida.');
  const ahora = Date.now(); const lista = (usos.get(uid) ?? []).filter((t) => ahora - t < 3600e3);
  if (lista.length >= 10) throw new ErrorApp('ia', 'Has alcanzado el límite de 10 consultas por hora del modo avanzado.', 429);
  usos.set(uid, [...lista, ahora]);
  try {
    const r = await (cliente ??= new Anthropic()).beta.messages.create({
      model: MODELO, max_tokens: 4000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', output_config: { effort: 'low' },
      system: SISTEMA, messages: [{ role: 'user', content: `${ACCIONES[accion]}\n\nDatos de la cuenta virtual (JSON):\n${JSON.stringify(resumen)}` }],
    } as any);
    if ((r as any).stop_reason === 'refusal') return { texto: 'El modelo no ha respondido a esta consulta. Usa el análisis local.' };
    return { texto: (r as any).content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('\n').trim() };
  } catch (e) {
    if (e instanceof ErrorApp) throw e;
    if (e instanceof Anthropic.RateLimitError) throw new ErrorApp('ia', 'Límite de uso de la IA alcanzado. Inténtalo más tarde.', 429);
    if (e instanceof Anthropic.AuthenticationError) throw new ErrorApp('ia', 'La clave de Anthropic del servidor no es válida.', 502);
    throw new ErrorApp('ia', 'No se pudo contactar con la IA. Se muestra el análisis local.', 502);
  }
}

// ---------- Radar: traducción fiel al español ----------
const SISTEMA_TRADUCCION = `Eres traductor de noticias financieras del inglés al español de España.
Reglas obligatorias:
- Traduce con fidelidad el titular y el resumen que recibes. No añadas, quites ni interpretes información.
- Conserva exactamente las cifras, porcentajes, fechas, nombres propios, siglas y tickers.
- Si el texto expresa una posibilidad, una opinión o un rumor, mantén ese mismo matiz: no lo conviertas en un hecho.
- No resumas ni completes con información que no esté en el texto.
- Si el resumen viene vacío, devuelve el resumen vacío.
Devuelve solo el JSON pedido.`;

const ESQUEMA_TRADUCCION = {
  type: 'object',
  properties: {
    traducciones: {
      type: 'array',
      items: {
        type: 'object',
        properties: { id: { type: 'string' }, titular: { type: 'string' }, resumen: { type: 'string' } },
        required: ['id', 'titular', 'resumen'],
        additionalProperties: false,
      },
    },
  },
  required: ['traducciones'],
  additionalProperties: false,
};

/**
 * Cliente para traducir. Con ANTHROPIC_API_KEY se usa la API de Anthropic directamente. Sin ella, en Vercel se usa
 * el AI Gateway de Vercel autenticado con el token OIDC del propio proyecto (no hay ninguna clave guardada).
 * El token se pide en cada uso porque caduca. Fuera de Vercel y sin clave, no hay traducción.
 */
const MODELO_GATEWAY = process.env.MODELO_TRADUCCION || 'anthropic/claude-sonnet-5';
// El gateway solo se usa si se activa a propósito (TRADUCCION_GATEWAY=1 en Vercel): exige tarjeta en la cuenta de Vercel.
const gatewayActivo = () => Boolean(process.env.VERCEL) && process.env.TRADUCCION_GATEWAY === '1';
export const traduccionDisponible = () => iaDisponible() || gatewayActivo();

async function clienteTraduccion(): Promise<{ c: Anthropic; gateway: boolean } | null> {
  if (iaDisponible()) return { c: (cliente ??= new Anthropic()), gateway: false };
  if (!gatewayActivo()) return null;
  const { getVercelOidcToken } = await import('@vercel/oidc');
  const token = await getVercelOidcToken().catch(() => '');
  if (!token) return null;
  return { c: new Anthropic({ apiKey: token, baseURL: 'https://ai-gateway.vercel.sh' }), gateway: true };
}

/** Traduce noticias reales al español. Devuelve solo las traducciones de los ids recibidos. */
export async function traducirNoticias(items: { id: string; titular: string; resumen: string }[]) {
  if (!items.length) return [];
  const cl = await clienteTraduccion(); if (!cl) return [];
  const contenido = `Traduce estas noticias:\n${JSON.stringify(items.map(({ id, titular, resumen }) => ({ id, titular, resumen })))}`;
  const r = cl.gateway
    // A través del gateway: petición estándar de la API de mensajes, con el formato JSON pedido en el propio texto.
    ? await cl.c.messages.create({
      model: MODELO_GATEWAY, max_tokens: 16000,
      system: `${SISTEMA_TRADUCCION}\nFormato exacto: {"traducciones":[{"id":"...","titular":"...","resumen":"..."}]}. Sin texto antes ni después y sin bloques de código.`,
      messages: [{ role: 'user', content: contenido }],
    })
    : await cl.c.beta.messages.create({
      model: MODELO, max_tokens: 16000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA_TRADUCCION } },
      system: SISTEMA_TRADUCCION, messages: [{ role: 'user', content: contenido }],
    } as any);
  if ((r as any).stop_reason !== 'end_turn') return [];
  const texto = (r as any).content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
  let datos: { traducciones?: { id: string; titular: string; resumen: string }[] };
  try { datos = JSON.parse(texto.trim().replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch { console.error('[radar] traducción: respuesta no es JSON'); return []; }
  const validos = new Map(items.map((i) => [i.id, i]));
  // Comprobación básica de fidelidad: las cifras del original deben aparecer en la traducción.
  const cifras = (t: string) => (t.match(/\d+(?:[.,]\d+)*/g) ?? []).map((x) => x.replace(/[.,]/g, ''));
  return (datos.traducciones ?? []).filter((t) => {
    const o = validos.get(t.id);
    if (!o || !t.titular?.trim()) return false;
    const enT = new Set(cifras(`${t.titular} ${t.resumen}`));
    return cifras(`${o.titular} ${o.resumen}`).every((c) => enT.has(c));
  });
}
