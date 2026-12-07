// Genera supabase/003_instrumentos.sql a partir de src/lib/catalogo.ts
import { writeFileSync } from 'node:fs';
import { INSTRUMENTOS } from '../src/lib/catalogo.ts';
const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const filas = INSTRUMENTOS.map((i) => `  (${q(i.simbolo)}, ${q(i.nombre)}, ${q(i.mercado)}, ${q(i.clase)}, ${q(i.divisa)}, ${i.decimales}, ${i.margen}, ${i.contado}, ${q(i.fuente)}, true)`);
const sql = `-- FintradeX · Instrumentos (generado por scripts/generar-instrumentos.ts; no editar a mano)
insert into fx.instrumentos (simbolo, nombre, mercado, clase, divisa, decimales, margen_pct, permite_contado, fuente, activo) values
${filas.join(',\n')}
on conflict (simbolo) do update set nombre = excluded.nombre, mercado = excluded.mercado, clase = excluded.clase, divisa = excluded.divisa,
  decimales = excluded.decimales, margen_pct = excluded.margen_pct, permite_contado = excluded.permite_contado, fuente = excluded.fuente, activo = true;
update fx.instrumentos set activo = false where simbolo not in (${INSTRUMENTOS.map((i) => q(i.simbolo)).join(', ')});
`;
writeFileSync(new URL('../supabase/003_instrumentos.sql', import.meta.url), sql);
console.log(`${INSTRUMENTOS.length} instrumentos`);
