// Materiales formativos: el repositorio solo lleva índices públicos; el texto completo vive en la base de datos.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { esLibro, exigirAccesoMateriales, indice, resumenPrompts } from '@/lib/servidor/contenido';
import { MATERIALES } from '@/lib/materiales';

describe('materiales', () => {
  it.each([['ebook', 36, 28], ['curso-claude', 28, 20], ['casos', 12, 9]] as const)('%s: índice completo y sin texto', (l, total, numerados) => {
    const s = indice(l);
    expect(s).toHaveLength(total);
    expect(s.filter((x) => x.num)).toHaveLength(numerados);
    expect(new Set(s.map((x) => x.id)).size).toBe(total);
    for (const x of s) { expect(x.titulo.length).toBeGreaterThan(3); expect(Object.keys(x).sort()).toEqual(['id', 'num', 'parte', 'tipo', 'titulo']); }
  });
  it('prompts: 40 fichas públicas sin el texto del prompt', () => {
    const ps = resumenPrompts().categorias.flatMap((c) => c.prompts);
    expect(resumenPrompts().categorias).toHaveLength(6);
    expect(ps).toHaveLength(40);
    for (const p of ps) expect(Object.keys(p).sort()).toEqual(['id', 'nivel', 'nombre', 'objetivo']);
  });
  it('el repositorio no lleva el contenido completo ni los PDF', () => {
    expect(fs.readdirSync('src/contenido')).toEqual(['indices.json']);
    expect(fs.existsSync('public/materiales')).toBe(false || fs.readdirSync('public/materiales').every((f) => !f.endsWith('.pdf')));
    expect(fs.readFileSync('src/contenido/indices.json', 'utf8')).not.toMatch(/<p|"html"|"prompt":/);
    expect(MATERIALES.every((m) => /^FintradeX_\w+\.pdf$/.test(m.pdf))).toBe(true);
  });
  it('solo con sesión hay acceso', async () => {
    await expect(exigirAccesoMateriales(null)).rejects.toMatchObject({ estado: 401, codigo: 'registro' });
    await expect(exigirAccesoMateriales('u1')).resolves.toBe('u1');
    expect(esLibro('ebook')).toBe(true); expect(esLibro('prompts')).toBe(false); expect(esLibro('__proto__')).toBe(false);
  });
});
