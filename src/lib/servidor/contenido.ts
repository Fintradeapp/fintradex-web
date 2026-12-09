// Contenido de los libros. En el repositorio (público) solo hay el índice: títulos y estructura.
// El texto completo y los PDF están en la base de datos y solo se sirven a quien tiene acceso.
import 'server-only';
import indices from '@/contenido/indices.json';
import { ErrorApp, rpc } from './db';
import { TEXTO_SIN_ACCESO, type IdLibro } from '../materiales';
import type { CategoriaResumen, Entrada } from '../materiales';

const IND = indices as unknown as Record<IdLibro, Entrada[]> & { prompts: { version: string; fecha: string; categorias: CategoriaResumen[] } };
export const esLibro = (x: string): x is IdLibro => x === 'ebook' || x === 'curso-claude' || x === 'casos';
export const indice = (l: IdLibro): Entrada[] => IND[l];
export const resumenPrompts = () => IND.prompts;

/** ¿Tiene este usuario acceso de compra a los materiales completos? */
export async function tieneAccesoMateriales(uid: string | null): Promise<boolean> {
  if (!uid) return false;
  return (await rpc<boolean | null>('fx_acceso_materiales', { p_uid: uid })) === true;
}

/**
 * Único punto que decide quién puede leer los materiales.
 * Sin sesión: 401 'registro'. Secciones de muestra: cualquier usuario registrado.
 * El resto (texto completo, biblioteca de prompts y PDF): solo con acceso de compra; si no, 403 'compra'.
 */
export async function exigirAccesoMateriales(uid: string | null, { muestra = false }: { muestra?: boolean } = {}): Promise<string> {
  if (!uid) throw new ErrorApp('registro', 'Los materiales de formación son para usuarios registrados. Regístrate gratis o entra con tu cuenta.', 401);
  if (muestra) return uid;
  if (!(await tieneAccesoMateriales(uid))) throw new ErrorApp('compra', TEXTO_SIN_ACCESO, 403);
  return uid;
}
