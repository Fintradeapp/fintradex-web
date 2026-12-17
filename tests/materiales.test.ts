// Materiales formativos: el repositorio solo lleva índices públicos; el texto completo vive en la base de datos.
import { describe, expect, it, vi } from 'vitest';

// Acceso de compra simulado: 'comprador' tiene el pack; 'suelto' solo compró el ebook.
const rpcs: [string, Record<string, unknown>][] = [];
vi.mock('@/lib/servidor/db', async (orig) => ({
  ...(await orig<typeof import('@/lib/servidor/db')>()),
  rpc: async (fn: string, args: Record<string, unknown>) => { rpcs.push([fn, args]); return fn === 'fx_materiales_con_acceso' ? ({ comprador: ['ebook', 'curso-claude', 'prompts', 'casos', 'x'], suelto: ['ebook'] } as Record<string, string[]>)[String(args.p_uid)] ?? [] : null; },
}));
import fs from 'node:fs';
import { esLibro, exigirAccesoMateriales, indice, materialesConAcceso, resumenPrompts } from '@/lib/servidor/contenido';
import { esMuestra, MATERIALES, MUESTRA } from '@/lib/materiales';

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
  it('sin sesión: 401; muestras para registrados; el resto solo con la compra de ese material o del pack', async () => {
    await expect(exigirAccesoMateriales(null, 'ebook')).rejects.toMatchObject({ estado: 401, codigo: 'registro' });
    await expect(exigirAccesoMateriales(null, 'ebook', { muestra: true })).rejects.toMatchObject({ estado: 401, codigo: 'registro' });
    await expect(exigirAccesoMateriales('u1', 'ebook', { muestra: true })).resolves.toBe('u1');
    await expect(exigirAccesoMateriales('u1', 'ebook')).rejects.toMatchObject({ estado: 403, codigo: 'compra' });
    for (const m of ['ebook', 'curso-claude', 'prompts', 'casos'] as const) await expect(exigirAccesoMateriales('comprador', m)).resolves.toBe('comprador');
    await expect(exigirAccesoMateriales('suelto', 'ebook')).resolves.toBe('suelto');
    await expect(exigirAccesoMateriales('suelto', 'casos')).rejects.toMatchObject({ estado: 403, codigo: 'compra' });
    await expect(exigirAccesoMateriales('suelto', 'prompts')).rejects.toMatchObject({ estado: 403, codigo: 'compra' });
    expect(await materialesConAcceso('comprador')).toEqual(['ebook', 'curso-claude', 'prompts', 'casos']); // descarta valores desconocidos
    expect(await materialesConAcceso(null)).toEqual([]);
    expect(rpcs).toContainEqual(['fx_materiales_con_acceso', { p_uid: 'u1' }]);
    expect(esLibro('ebook')).toBe(true); expect(esLibro('prompts')).toBe(false); expect(esLibro('__proto__')).toBe(false);
  });
  it('las muestras existen en los índices y son pocas', () => {
    for (const l of ['ebook', 'curso-claude', 'casos'] as const) {
      for (const id of MUESTRA[l]) expect(indice(l).some((e) => e.id === id)).toBe(true);
      expect(MUESTRA[l].length).toBeLessThanOrEqual(3);
    }
    expect(esMuestra('ebook', 'c01')).toBe(true); expect(esMuestra('ebook', 'c16')).toBe(false); expect(esMuestra('casos', 'caso2')).toBe(false);
  });
});

describe('recurso gratuito y lista de espera', () => {
  it('el PDF del recurso gratuito está en recursos/ y es un PDF', async () => {
    const { readFileSync } = await import('node:fs');
    const { RECURSO_GRATIS } = await import('@/lib/materiales');
    const b = readFileSync(`recursos/${RECURSO_GRATIS.pdf}`);
    expect(b.subarray(0, 5).toString()).toBe('%PDF-');
  });
  it('el texto de consentimiento de la lista tiene versión', async () => {
    const { VERSION_LISTA, TEXTO_CONSENTIMIENTO_LISTA } = await import('@/lib/materiales');
    expect(VERSION_LISTA).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(TEXTO_CONSENTIMIENTO_LISTA).toMatch(/baja/);
  });
});
