// Contenido de los libros. En el repositorio (público) solo hay el índice: títulos y estructura.
// El texto completo y los PDF están en la base de datos y solo se sirven a quien tiene acceso.
import 'server-only';
import indices from '@/contenido/indices.json';
import { ErrorApp } from './db';
import type { IdLibro } from '../materiales';
import type { CategoriaResumen, Entrada } from '../materiales';

const IND = indices as unknown as Record<IdLibro, Entrada[]> & { prompts: { version: string; fecha: string; categorias: CategoriaResumen[] } };
export const esLibro = (x: string): x is IdLibro => x === 'ebook' || x === 'curso-claude' || x === 'casos';
export const indice = (l: IdLibro): Entrada[] => IND[l];
export const resumenPrompts = () => IND.prompts;

/**
 * Único punto que decide quién puede leer los materiales completos.
 * Hoy: cualquier usuario registrado con la sesión abierta. Si se añade un plan de pago,
 * se comprueba aquí y la API responde 403 con codigo 'plan'.
 */
export async function exigirAccesoMateriales(uid: string | null): Promise<string> {
  if (!uid) throw new ErrorApp('registro', 'Los materiales de formación completos son para usuarios registrados. Regístrate gratis o entra con tu cuenta.', 401);
  return uid;
}
