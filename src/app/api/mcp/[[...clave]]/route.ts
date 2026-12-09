// Punto de entrada del conector MCP de SOLO LECTURA de FintradeX.
// Dirección: /api/mcp con la cabecera «Authorization: Bearer <clave>», o /api/mcp/<clave> para los clientes
// que solo admiten una URL (como los conectores personalizados de Claude). La clave se crea en «Mi cuenta».
import { rpc, configurado } from '@/lib/servidor/db';
import { atenderMensaje, formatoClave, hashClave, LIMITE_HORA } from '@/lib/servidor/mcp';

export const maxDuration = 30;

const CABECERAS = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
const error = (estado: number, mensaje: string, codigo = -32001) =>
  Response.json({ jsonrpc: '2.0', id: null, error: { code: codigo, message: mensaje } }, { status: estado, headers: CABECERAS });

async function POST(req: Request, ctx: { params: Promise<{ clave?: string[] }> }) {
  if (!configurado()) return error(503, 'El servidor de FintradeX no está configurado.');
  const { clave: ruta } = await ctx.params;
  if (ruta && ruta.length > 1) return error(404, 'No encontrado.');
  const clave = ruta?.[0] ?? req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  if (!formatoClave(clave)) return error(401, 'Falta la clave del conector o no es válida. Créala en FintradeX › Mi cuenta › Conectar con Claude.');
  let quien: { uid: string; limite: boolean } | null;
  try { quien = await rpc('fx_mcp_usuario', { p_hash: hashClave(clave), p_limite: LIMITE_HORA }); }
  catch (e) { console.error('[mcp] clave', e); return error(503, 'No se ha podido comprobar la clave. Inténtalo de nuevo en unos minutos.'); }
  if (!quien) return error(401, 'Esta clave no existe o ha sido revocada. Crea una nueva en FintradeX › Mi cuenta › Conectar con Claude.');
  if (quien.limite) return error(429, `Has superado el límite de ${LIMITE_HORA} consultas por hora de esta clave. Espera un poco.`);

  let cuerpo: unknown;
  try { cuerpo = await req.json(); } catch { return error(400, 'El cuerpo no es JSON válido.', -32700); }
  const lote = Array.isArray(cuerpo);
  const mensajes = (lote ? cuerpo : [cuerpo]) as Parameters<typeof atenderMensaje>[0][];
  if (!mensajes.length || mensajes.length > 20) return error(400, 'Petición JSON-RPC no válida.', -32600);
  const respuestas = (await Promise.all(mensajes.map((m) => atenderMensaje(m, quien!.uid)))).filter(Boolean);
  if (!respuestas.length) return new Response(null, { status: 202, headers: CABECERAS });
  return Response.json(lote ? respuestas : respuestas[0], { headers: CABECERAS });
}

// Sin sesiones ni canal de eventos: el servidor no tiene estado.
const noPermitido = () => new Response(JSON.stringify({ error: 'Método no permitido. Este conector solo acepta POST.' }), { status: 405, headers: { ...CABECERAS, Allow: 'POST', 'Content-Type': 'application/json' } });
export { POST, noPermitido as GET, noPermitido as DELETE };
