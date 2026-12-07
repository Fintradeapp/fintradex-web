// Prueba REAL contra las fuentes oficiales (necesita Internet). Se ejecuta con: npm run radar:probar
import { expect, test } from 'vitest';
import { construirCalendario, construirNoticias } from '@/lib/servidor/radar';

test.runIf(process.env.RADAR_RED === '1')('fuentes reales', { timeout: 60_000 }, async () => {
  const n = await construirNoticias();
  const c = await construirCalendario();
  for (const f of [...n.fuentes, ...c.fuentes]) console.log(`${f.ok ? 'OK ' : 'ERR'} ${f.nombre.padEnd(42)} ${f.ok ? `${f.elementos} elementos` : f.error}`);
  console.log(`\nNoticias: ${n.noticias.length} · Eventos de calendario: ${c.eventos.length}`);
  for (const x of n.noticias.slice(0, 5)) console.log(`- [${x.importancia}] ${x.fecha} ${x.fuente.nombre}: ${x.titular}`);
  for (const e of c.eventos.slice(0, 8)) console.log(`· ${e.dia} ${e.hora ?? '(sin hora)'} ${e.titulo}`);
  expect(n.fuentes.filter((f) => f.ok).length).toBeGreaterThan(n.fuentes.length / 2);
  expect(n.noticias.length).toBeGreaterThan(0);
});
