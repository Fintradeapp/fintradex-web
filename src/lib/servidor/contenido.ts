// Contenido de los libros (solo en el servidor: no se envía al navegador salvo la sección que se lee).
import 'server-only';
import ebook from '@/contenido/ebook.json';
import curso from '@/contenido/curso-claude.json';
import casos from '@/contenido/casos.json';
import prompts from '@/contenido/prompts.json';
import type { IdLibro } from '../materiales';

export interface Seccion { id: string; titulo: string; parte: string | null; num: string | null; tipo: string; html: string }
export interface Prompt { id: string; numero: number; nombre: string; nivel: string; objetivo: string; cuando: string; prompt: string; datos: string[]; ejemplo: { tipo: string; codigo: string; texto: string } | null; limitaciones: string[]; advertencias: string[] }
export interface Categoria { id: number; nombre: string; intro: string; prompts: Prompt[] }

const LIBROS: Record<IdLibro, Seccion[]> = { ebook: ebook as Seccion[], 'curso-claude': curso as Seccion[], casos: casos as Seccion[] };
export const esLibro = (x: string): x is IdLibro => x in LIBROS;
export const secciones = (l: IdLibro) => LIBROS[l];
export const indice = (l: IdLibro) => LIBROS[l].map((s) => ({ id: s.id, titulo: s.titulo, parte: s.parte, num: s.num, tipo: s.tipo }));
export const biblioteca = () => prompts as { version: string; fecha: string; categorias: Categoria[] };
