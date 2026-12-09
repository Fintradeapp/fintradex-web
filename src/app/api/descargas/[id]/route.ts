// Descarga de los PDF de los materiales: solo para quien tiene acceso. El archivo se guarda en
// la base de datos en partes y se envía en streaming, sin pasar entero por la memoria.
import { MATERIAL, type Libro } from '@/lib/materiales';
import { rpc, usuarioDeToken, ErrorApp } from '@/lib/servidor/db';
import { exigirAccesoMateriales } from '@/lib/servidor/contenido';

export const maxDuration = 30;
const error = (e: unknown) => {
  const x = e instanceof ErrorApp ? e : new ErrorApp('error', 'No se ha podido preparar el PDF. Inténtalo más tarde.', 500);
  if (!(e instanceof ErrorApp)) console.error(e);
  return Response.json({ error: x.message, codigo: x.codigo }, { status: x.estado, headers: { 'Cache-Control': 'no-store' } });
};

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const m = (MATERIAL as Record<string, Libro | undefined>)[id];
    if (!m || !Object.hasOwn(MATERIAL, id)) throw new ErrorApp('material', 'Ese material no existe.', 404);
    const token = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? null;
    await exigirAccesoMateriales((await usuarioDeToken(token))?.id ?? null);
    const partes = await rpc<number>('fx_material_pdf_partes', { p_id: id });
    if (!partes) throw new ErrorApp('material', 'Este PDF no está disponible ahora mismo.', 503);
    let n = 0;
    const cuerpo = new ReadableStream<Uint8Array>({
      async pull(ctl) {
        if (n >= partes) { ctl.close(); return; }
        const b64 = await rpc<string | null>('fx_material_pdf', { p_id: id, p_parte: n++ });
        if (!b64) { ctl.error(new Error(`falta la parte ${n - 1} de ${id}`)); return; }
        ctl.enqueue(new Uint8Array(Buffer.from(b64, 'base64')));
      },
    });
    return new Response(cuerpo, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${m.pdf}"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
  } catch (e) { return error(e); }
}
