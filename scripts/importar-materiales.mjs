// Importa los materiales de FintradeX (ebook, curso de Claude, casos prácticos y biblioteca de prompts)
// desde sus ediciones HTML/JSON.
//   · src/contenido/indices.json  → solo títulos (público: es el índice que ve cualquiera)
//   · .materiales/                → contenido completo y PDF (NO se sube al repositorio, que es público)
// Después, scripts/subir-materiales.mjs lo carga en la base de datos, donde solo lo lee el servidor
// para usuarios con sesión.
// Uso: node scripts/importar-materiales.mjs /ruta/a/FINTRADEX
import fs from 'node:fs';
import path from 'node:path';

const ORIGEN = path.resolve(process.argv[2] ?? '../FINTRADEX');
const RAIZ = path.resolve(import.meta.dirname, '..');
const DESTINO = path.join(RAIZ, 'src/contenido');
const PUBLICO = path.join(RAIZ, 'public/materiales');
const PRIVADO = path.join(RAIZ, '.materiales');
fs.mkdirSync(DESTINO, { recursive: true });
fs.mkdirSync(path.join(PUBLICO, 'fuentes'), { recursive: true });
fs.mkdirSync(PRIVADO, { recursive: true });
const indices = {}, contenido = {};

const texto = (h) => h.replace(/<span class="mk">[\s\S]*?<\/span>/g, '').replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const h1 = (h) => { const m = h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/); return m ? texto(m[1]) : ''; };
const clase = (s) => (s.match(/class="([^"]*)"/) ?? [])[1] ?? '';
const id = (s) => (s.match(/id="([^"]*)"/) ?? [])[1] ?? null;

/** Divide el <body> en secciones de primer nivel (los libros no anidan <section>). */
function secciones(html) {
  const body = html.slice(html.indexOf('<body'));
  const out = [];
  const re = /<section\b([^>]*)>([\s\S]*?)<\/section>/g;
  let m;
  while ((m = re.exec(body))) out.push({ attrs: m[1], clase: clase(m[1]), id: id(m[1]), html: m[2] });
  return out;
}

/** Limpia el HTML de una sección para la web: sin logos impresos, enlaces internos a rutas de la app. */
function limpiar(html, libro, mapaIds) {
  return html
    .replace(/<img class="logo"[^>]*>/g, '')
    .replace(/<div class="frame"><\/div>/g, '')
    .replace(/href="#([\w-]+)"/g, (_, a) => (mapaIds[a] ? `href="/aprende/${libro}/${mapaIds[a]}${mapaIds[a] === a ? '' : `#${a}`}"` : `href="#${a}"`))
    .replace(/<table\b/g, '<div class="tabla"><table').replace(/<\/table>/g, '</table></div>')
    .replace(/\s+\n/g, '\n')
    .trim();
}

/** Agrupa: una cabecera de capítulo (o anexo, caso…) más las secciones que la siguen. */
function libro({ archivo, libroId, inicio, excluir }) {
  const html = fs.readFileSync(path.join(ORIGEN, archivo), 'utf8');
  const caps = [];
  for (const s of secciones(html)) {
    if (excluir.includes(s.clase)) continue;
    if (inicio.includes(s.clase) || !caps.length) {
      const parte = texto((s.html.match(/<div class="part">([\s\S]*?)<\/div>/) ?? [])[1] ?? '');
      const num = texto((s.html.match(/<div class="(?:num|no)">([\s\S]*?)<\/div>/) ?? [])[1] ?? '').replace(/^Caso\s*/i, '');
      caps.push({ id: s.id ?? `s${caps.length}`, clase: s.clase, titulo: h1(s.html), parte, num, piezas: [s] });
    } else caps[caps.length - 1].piezas.push(s);
  }
  const mapaIds = {};
  for (const c of caps) for (const p of c.piezas) { if (p.id) mapaIds[p.id] = c.id; for (const m of p.html.matchAll(/id="([\w-]+)"/g)) mapaIds[m[1]] ??= c.id; }
  return caps.map((c) => ({
    id: c.id, titulo: c.titulo, parte: c.parte || null, num: c.num || null, tipo: c.clase,
    html: c.piezas.map((p) => `<section class="${p.clase}"${p.id ? ` id="${p.id}"` : ''}>${limpiar(p.html, libroId, mapaIds)}</section>`).join('\n'),
  }));
}

const LIBROS = [
  { libroId: 'ebook', archivo: 'ebook/FintradeX_Trading_desde_cero.html', inicio: ['front', 'chhead', 'annex'], excluir: ['cover', 'titlepage', 'credits', 'credits2', 'toc', 'back'],
    pdf: ['ebook/FintradeX_Trading_desde_cero.pdf', 'FintradeX_Trading_desde_cero.pdf'], fuentes: 'ebook/assets/fonts' },
  { libroId: 'curso-claude', archivo: 'manual_claude/FintradeX_Claude_para_trading.html', inicio: ['front', 'chhead', 'annex'], excluir: ['cover', 'titlepage', 'credits', 'credits2', 'toc', 'back'],
    pdf: ['manual_claude/FintradeX_Claude_para_trading.pdf', 'FintradeX_Claude_para_trading.pdf'] },
  { libroId: 'casos', archivo: 'casos_practicos/FintradeX_Casos_practicos.html', inicio: ['pg3', 'caso', 'pgL', 'pgT'], excluir: ['cover', 'pg2', 'back'],
    pdf: ['casos_practicos/FintradeX_Casos_practicos.pdf', 'FintradeX_Casos_practicos.pdf'] },
];

for (const L of LIBROS) {
  const caps = libro(L);
  indices[L.libroId] = caps.map(({ html: _h, ...c }) => c);
  contenido[L.libroId] = caps;
  fs.copyFileSync(path.join(ORIGEN, L.pdf[0]), path.join(PRIVADO, `${L.libroId}.pdf`));
  console.log(`${L.libroId}: ${caps.length} secciones · ${caps.map((c) => c.id).join(' ')}`);
  for (const c of caps) if (!c.titulo) console.warn(`  ⚠ ${L.libroId}/${c.id} sin título`);
}

// Biblioteca de prompts: el JSON ya es estructurado.
const bib = JSON.parse(fs.readFileSync(path.join(ORIGEN, 'biblioteca_prompts/FintradeX_Biblioteca_de_prompts.json'), 'utf8'));
contenido.prompts = bib;
indices.prompts = { version: bib.version, fecha: bib.fecha, categorias: bib.categorias.map((c) => ({ id: c.id, nombre: c.nombre, intro: c.intro, prompts: c.prompts.map((p) => ({ id: p.id, nombre: p.nombre, nivel: p.nivel, objetivo: p.objetivo })) })) };
fs.copyFileSync(path.join(ORIGEN, 'biblioteca_prompts/FintradeX_Biblioteca_de_prompts.pdf'), path.join(PRIVADO, 'prompts.pdf'));
fs.writeFileSync(path.join(DESTINO, 'indices.json'), JSON.stringify(indices));
fs.writeFileSync(path.join(PRIVADO, 'contenido.json'), JSON.stringify(contenido));
console.log('índices públicos →', path.relative(RAIZ, path.join(DESTINO, 'indices.json')), '· contenido privado →', path.relative(RAIZ, PRIVADO));
console.log(`prompts: ${bib.categorias.length} categorías · ${bib.categorias.reduce((s, c) => s + c.prompts.length, 0)} prompts`);

// Fuente de lectura Literata (SIL OFL 1.1)
const dirF = path.join(ORIGEN, LIBROS[0].fuentes);
for (const f of fs.readdirSync(dirF).filter((x) => /^literata-latin-.*\.woff2$/.test(x))) fs.copyFileSync(path.join(dirF, f), path.join(PUBLICO, 'fuentes', f));
const lic = fs.readdirSync(dirF).find((x) => /ofl|licen/i.test(x));
if (lic) fs.copyFileSync(path.join(dirF, lic), path.join(PUBLICO, 'fuentes', lic));
console.log('fuentes:', fs.readdirSync(path.join(PUBLICO, 'fuentes')).join(', '));
