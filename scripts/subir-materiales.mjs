// Carga en la base de datos el contenido completo de .materiales/ (generado por importar-materiales.mjs).
//   Producción:  SUPABASE_ACCESS_TOKEN=... node scripts/subir-materiales.mjs <ref-del-proyecto>
//                (token personal de Supabase; usa la API de gestión, consulta SQL)
//   Local:       node scripts/subir-materiales.mjs --sql salida.sql   (y luego psql -f salida.sql)
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(import.meta.dirname, '..');
const PRIV = path.join(RAIZ, '.materiales');
const [modo, destino] = process.argv.slice(2);
if (!modo) { console.error('Uso: subir-materiales.mjs <ref-proyecto> | --sql salida.sql'); process.exit(1); }

const contenido = JSON.parse(fs.readFileSync(path.join(PRIV, 'contenido.json'), 'utf8'));
const lit = (t) => { let tag = 'mat'; while (t.includes(`$${tag}$`)) tag += 'x'; return `$${tag}$${t}$${tag}$`; };

// Lotes de SQL de tamaño moderado. Primero se vacían las tablas de materiales (se recargan enteras).
const lotes = ['begin; truncate fx.materiales; truncate fx.materiales_pdf; commit;'];
let lote = [], tam = 0;
const empuja = (sql) => { if (tam + sql.length > 400_000 && lote.length) { lotes.push(lote.join('\n')); lote = []; tam = 0; } lote.push(sql); tam += sql.length; };
for (const libro of ['ebook', 'curso-claude', 'casos']) contenido[libro].forEach((s, i) => empuja(`insert into fx.materiales (libro, seccion, orden, html) values ('${libro}', '${s.id}', ${i}, ${lit(s.html)});`));
empuja(`insert into fx.materiales (libro, seccion, orden, html) values ('prompts', 'biblioteca', 0, ${lit(JSON.stringify(contenido.prompts))});`);
if (lote.length) lotes.push(lote.join('\n'));
const PARTE = 1_000_000;
for (const id of ['ebook', 'curso-claude', 'casos', 'prompts']) {
  const b = fs.readFileSync(path.join(PRIV, `${id}.pdf`));
  for (let i = 0, n = 0; i < b.length; i += PARTE, n++) lotes.push(`insert into fx.materiales_pdf (id, parte, datos) values ('${id}', ${n}, decode('${b.subarray(i, i + PARTE).toString('base64')}', 'base64'));`);
}
const comprobar = `select libro, count(*) secciones, sum(length(html)) bytes from fx.materiales group by libro union all select 'pdf:' || id, count(*), sum(length(datos)) from fx.materiales_pdf group by id order by 1;`;

if (modo === '--sql') {
  fs.writeFileSync(destino, lotes.join('\n') + '\n' + comprobar + '\n');
  console.log(`SQL escrito en ${destino} (${lotes.length} lotes)`);
} else {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  if (!token) { console.error('Falta SUPABASE_ACCESS_TOKEN.'); process.exit(1); }
  const q = async (query) => {
    const r = await fetch(`https://api.supabase.com/v1/projects/${modo}/database/query`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) });
    const t = await r.text();
    if (!r.ok) throw new Error(`${r.status}: ${t.slice(0, 300)}`);
    return JSON.parse(t || 'null');
  };
  for (const [i, l] of lotes.entries()) { await q(l); process.stdout.write(`\rlote ${i + 1}/${lotes.length}`); }
  console.log('\n', await q(comprobar));
}
