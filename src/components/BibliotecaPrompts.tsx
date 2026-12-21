'use client';
// Biblioteca de prompts de FintradeX: buscar, filtrar, leer la ficha completa y copiar el prompt.
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ESTADO_PACK } from '@/lib/venta';
import type { Categoria, CategoriaResumen, Prompt, PromptResumen } from '@/lib/materiales';

const NIVELES = ['Principiante', 'Intermedio', 'Avanzado'] as const;
const completo = (p: Prompt | PromptResumen): p is Prompt => 'prompt' in p;
const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function Lista({ titulo, items }: { titulo: string; items: string[] }) {
  if (!items?.length) return null;
  return <div><h4 className="text-xs font-bold uppercase tracking-widest text-marino">{titulo}</h4><ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">{items.map((x) => <li key={x}>{x}</li>)}</ul></div>;
}

function Ficha({ p }: { p: Prompt | PromptResumen }) {
  const [copiado, setCopiado] = useState<'' | 'ok' | 'error'>('');
  const copiar = () => completo(p) && navigator.clipboard.writeText(p.prompt).then(() => { setCopiado('ok'); setTimeout(() => setCopiado(''), 2000); }, () => setCopiado('error'));
  return (
    <details className="group rounded-sm border border-linea bg-white open:border-oro" id={p.id} data-testid="prompt">
      <summary className="flex cursor-pointer list-none items-start gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="mt-0.5 shrink-0 rounded bg-marino px-2 py-0.5 font-mono text-xs font-bold text-oro">{p.id}</span>
        <span className="min-w-0 flex-1"><span className="block font-semibold text-marino">{p.nombre}</span><span className="block text-sm text-texto-2">{p.objetivo}</span></span>
        <span className="hidden shrink-0 rounded-full bg-niebla px-2 py-0.5 text-xs text-marino sm:block">{p.nivel}</span>
        <span className="shrink-0 text-oro-oscuro transition group-open:rotate-90" aria-hidden>›</span>
      </summary>
      {!completo(p) ? (
        <div className="border-t border-linea p-4 text-sm">
          El prompt completo, con cuándo usarlo, los datos que necesitas, un ejemplo, sus limitaciones y advertencias, forma parte del <Link href="/pack" className="enlace">pack de materiales</Link>, {ESTADO_PACK}. Mientras tanto, prueba el <Link href="/simulador" className="enlace font-semibold">simulador gratis</Link>.
        </div>
      ) : <div className="space-y-4 border-t border-linea p-4">
        <p className="text-sm"><strong className="text-marino">Cuándo usarlo.</strong> {p.cuando}</p>
        <div className="rounded-lg border border-[#E6D9A8] border-l-4 border-l-oro bg-[#FBF7EA] p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-widest text-oro-oscuro">Prompt · sustituye lo que va entre [corchetes]</span>
            <button type="button" className="boton-oro py-1 text-sm" onClick={copiar} data-testid="copiar-prompt">{copiado === 'ok' ? 'Copiado ✓' : 'Copiar prompt'}</button>
          </div>
          <pre className="whitespace-pre-wrap font-mono text-[13px] leading-relaxed text-marino">{p.prompt}</pre>
          {copiado === 'error' && <p className="mt-2 text-xs text-texto-2">Tu navegador no deja copiar automáticamente: selecciona el texto y cópialo a mano.</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2"><Lista titulo="Datos que necesitas" items={p.datos} /><Lista titulo="Limitaciones" items={p.limitaciones} /></div>
        {p.ejemplo?.texto && (
          <div><h4 className="text-xs font-bold uppercase tracking-widest text-marino">Ejemplo de respuesta <span className="ml-1 rounded bg-oro px-1.5 py-0.5 text-[10px] text-marino">{p.ejemplo.tipo}</span></h4>
            <pre className="mt-1 whitespace-pre-wrap rounded-lg bg-niebla p-3 font-mono text-[13px] leading-relaxed">{p.ejemplo.texto}</pre>
            {p.ejemplo.codigo && <pre className="mt-2 overflow-x-auto whitespace-pre rounded-lg bg-marino p-3 font-mono text-[12px] leading-relaxed text-slate-100">{p.ejemplo.codigo}</pre>}
          </div>
        )}
        <div className="rounded-lg border-l-4 border-oro-oscuro bg-[#FBF7EA] p-3"><Lista titulo="Advertencias" items={p.advertencias} /></div>
      </div>}
    </details>
  );
}

export default function BibliotecaPrompts({ categorias }: { categorias: (Categoria | CategoriaResumen)[] }) {
  const [q, setQ] = useState(''); const [cat, setCat] = useState('todas'); const [nivel, setNivel] = useState('todos');
  const filtradas = useMemo(() => {
    const t = sinTildes(q.trim());
    return categorias.filter((c) => cat === 'todas' || String(c.id) === cat).map((c) => ({
      ...c,
      prompts: c.prompts.filter((p) => (nivel === 'todos' || p.nivel.includes(nivel)) && (!t || sinTildes(`${p.id} ${p.nombre} ${p.objetivo} ${completo(p) ? `${p.cuando} ${p.prompt}` : ''}`).includes(t))),
    })).filter((c) => c.prompts.length);
  }, [categorias, q, cat, nivel]);
  const total = filtradas.reduce((s, c) => s + c.prompts.length, 0);
  return (
    <div className="space-y-5">
      <div className="tarjeta grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <input className="campo" type="search" placeholder="Buscar: riesgo, Pine Script, divisas, FTX-P15…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar prompts" data-testid="buscar-prompt" />
        <select className="campo" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Categoría"><option value="todas">Todas las categorías</option>{categorias.map((c) => <option key={c.id} value={c.id}>{c.id}. {c.nombre}</option>)}</select>
        <select className="campo" value={nivel} onChange={(e) => setNivel(e.target.value)} aria-label="Nivel"><option value="todos">Todos los niveles</option>{NIVELES.map((n) => <option key={n}>{n}</option>)}</select>
      </div>
      <p className="text-sm text-texto-2" aria-live="polite">{total} {total === 1 ? 'prompt' : 'prompts'}</p>
      {filtradas.map((c) => (
        <section key={c.id} className="space-y-2">
          <h2 className="subtitulo"><span className="mr-2 text-oro-oscuro">{c.id}</span>{c.nombre}</h2>
          <p className="text-sm text-texto-2">{c.intro}</p>
          {c.prompts.map((p) => <Ficha key={p.id} p={p} />)}
        </section>
      ))}
      {!total && <p className="tarjeta text-sm">No hay prompts con esos filtros.</p>}
    </div>
  );
}
