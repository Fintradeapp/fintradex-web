// Contenido de los libros. En el repositorio (público) solo hay el índice: títulos y estructura.
// El texto completo y los PDF están en la base de datos y solo se sirven a quien tiene acceso.
import 'server-only';
import indices from '@/contenido/indices.json';
import { ErrorApp, rpc } from './db';
import { textoSinAcceso, type IdLibro, type Libro } from '../materiales';
import type { CategoriaResumen, Entrada } from '../materiales';

const IND = indices as unknown as Record<IdLibro, Entrada[]> & { prompts: { version: string; fecha: string; categorias: CategoriaResumen[] } };
export const esLibro = (x: string): x is IdLibro => x === 'ebook' || x === 'curso-claude' || x === 'casos';
export const indice = (l: IdLibro): Entrada[] => IND[l];
export const resumenPrompts = () => IND.prompts;

export type IdMaterial = Libro['id'];
const IDS: readonly IdMaterial[] = ['ebook', 'curso-claude', 'prompts', 'casos'];

/** Materiales completos a los que tiene acceso este usuario: los cuatro con el pack, o los comprados uno a uno. */
export async function materialesConAcceso(uid: string | null): Promise<IdMaterial[]> {
  if (!uid) return [];
  const r = await rpc<string[] | null>('fx_materiales_con_acceso', { p_uid: uid });
  return (r ?? []).filter((x): x is IdMaterial => (IDS as readonly string[]).includes(x));
}

/**
 * Único punto que decide quién puede leer los materiales.
 * Sin sesión: 401 'registro'. Secciones de muestra: cualquier usuario registrado.
 * El resto (texto completo, biblioteca de prompts y PDF): solo con la compra de ese material o del pack; si no, 403 'compra'.
 */
export async function exigirAccesoMateriales(uid: string | null, material: IdMaterial, { muestra = false }: { muestra?: boolean } = {}): Promise<string> {
  if (!uid) throw new ErrorApp('registro', 'Los materiales de formación son para usuarios registrados. Regístrate gratis o entra con tu cuenta.', 401);
  if (muestra) return uid;
  if (!(await materialesConAcceso(uid)).includes(material)) throw new ErrorApp('compra', textoSinAcceso(material), 403);
  return uid;
}
