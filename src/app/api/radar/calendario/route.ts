// Radar: calendario de fuentes oficiales. Público (no hay datos personales). La CDN de Vercel guarda la respuesta 10 minutos.
import { connection } from 'next/server';
import { calendarioRadar } from '@/lib/servidor/radar';

export async function GET() {
  await connection();
  try {
    return Response.json(await calendarioRadar(), { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1200' } });
  } catch (e) {
    console.error('radar calendario', e);
    return Response.json({ error: 'No se pudo consultar las fuentes. Inténtalo más tarde.' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
