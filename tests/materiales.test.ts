// Materiales formativos importados: completos, seguros de incrustar y coherentes con el catálogo.
import { describe, expect, it } from 'vitest';
import { biblioteca, indice, secciones } from '@/lib/servidor/contenido';
import { MATERIALES } from '@/lib/materiales';
import fs from 'node:fs';

describe('materiales', () => {
  it.each([['ebook', 36, 28], ['curso-claude', 28, 20], ['casos', 12, 9]] as const)('%s: secciones, títulos y capítulos', (l, total, numerados) => {
    const s = secciones(l);
    expect(s).toHaveLength(total);
    expect(s.filter((x) => x.num)).toHaveLength(numerados);
    expect(new Set(s.map((x) => x.id)).size).toBe(total);
    for (const x of s) {
      expect(x.titulo.length).toBeGreaterThan(3);
      expect(x.html.length).toBeGreaterThan(500);
      expect(x.html).not.toMatch(/<script|\son\w+=|javascript:/i);
      expect(x.html).not.toMatch(/src="assets\//);
    }
    expect(indice(l)[0]).not.toHaveProperty('html');
  });
  it('biblioteca: 6 categorías y 40 prompts completos', () => {
    const b = biblioteca();
    expect(b.categorias).toHaveLength(6);
    const ps = b.categorias.flatMap((c) => c.prompts);
    expect(ps).toHaveLength(40);
    expect(new Set(ps.map((p) => p.id)).size).toBe(40);
    for (const p of ps) { expect(p.prompt.length).toBeGreaterThan(100); expect(p.advertencias.length).toBeGreaterThan(0); }
  });
  it('los PDF del catálogo existen', () => {
    for (const m of MATERIALES) expect(fs.existsSync(`public${m.pdf}`)).toBe(true);
  });
});
