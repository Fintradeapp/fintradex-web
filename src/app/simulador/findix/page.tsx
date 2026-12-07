'use client';
import { useMemo, useState } from 'react';
import { ConSesion, Cargando, Aviso } from '@/components/ui';
import Mascota, { NOMBRE_IA } from '@/components/Mascota';
import { useSesion } from '@/components/Sesion';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { api } from '@/lib/cliente/api';
import { AVISO, FUNCIONES, type Informe } from '@/lib/findix';

function Findix() {
  const { yo } = useSesion();
  const { datos: h } = usarDatos<any>('historial?n=500');
  const { datos: ev } = usarDatos<any>('evolucion');
  const { datos: dia } = usarDatos<any>('diario');
  const { datos: ia } = usarDatos<{ disponible: boolean }>('ia');
  const [inf, setInf] = useState<Informe | null>(null);
  const [avanzado, setAvanzado] = useState(false);
  const [r, setR] = useState<{ cargando: boolean; texto: string; error: string }>({ cargando: false, texto: '', error: '' });
  const d = useMemo(() => (yo && h && ev && dia ? { estado: yo.estado, posiciones: yo.posiciones, operaciones: h.operaciones, ordenes: h.ordenes, curva: ev.puntos.map((p: any) => Number(p.valor)), diario: dia.diario.length } : null), [yo, h, ev, dia]);
  if (!d) return <Cargando />;
  const ejecutar = async (k: string, f: (x: any) => Informe) => {
    setInf(f(d));
    if (!avanzado) return setR({ cargando: false, texto: '', error: '' });
    setR({ cargando: true, texto: '', error: '' });
    try { const x = await api('ia', { method: 'POST', body: { accion: k, consentir: true } }); setR({ cargando: false, texto: x.texto, error: '' }); }
    catch (e: any) { setR({ cargando: false, texto: '', error: e.message }); }
  };
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center gap-4 rounded-2xl bg-marino p-5 text-white">
        <Mascota tam={96} animo={r.cargando ? 'pensando' : inf ? 'feliz' : 'normal'} />
        <div className="rounded-2xl bg-white p-4 text-marino"><h1 className="text-xl font-bold">{NOMBRE_IA}</h1><p className="text-sm">{inf ? 'Aquí tienes mi análisis. Se trata de mejorar tu proceso, no de adivinar el mercado.' : '¡Hola! Elige qué quieres que revise. Analizo tu forma de operar; no te diré qué comprar o vender.'}</p></div>
      </div>
      <Aviso>{AVISO}</Aviso>
      <div className="flex flex-wrap gap-2">{FUNCIONES.map(([k, n, f]) => <button key={k} className="boton" onClick={() => ejecutar(k, f)} data-testid={`ia-${k}`}>{n}</button>)}</div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={avanzado} disabled={!ia?.disponible} onChange={(e) => setAvanzado(e.target.checked)} />
        <span>Modo avanzado con Claude (IA de Anthropic). Acepto que se envíe un <strong>resumen de mi cuenta virtual</strong> (estadísticas, últimas operaciones y posiciones, sin mi correo ni mi diario) para generar el análisis. {!ia?.disponible && <em className="text-texto-2">No está activado en este servidor.</em>}</span>
      </label>
      {inf && (
        <article className="tarjeta" data-testid="informe">
          <h2 className="subtitulo">{inf.titulo}</h2>
          {inf.secciones.map((s) => <section key={s.titulo} className="mt-3"><h3 className="font-bold">{s.titulo}</h3>{s.puntos.length > 0 && <ul className="ml-5 list-disc text-sm">{s.puntos.map((p) => <li key={p}>{p}</li>)}</ul>}</section>)}
        </article>
      )}
      {avanzado && (r.cargando || r.texto || r.error) && (
        <article className="tarjeta border-oro">
          <h2 className="font-bold">{NOMBRE_IA} · modo avanzado</h2>
          {r.cargando && <Cargando texto="Consultando…" />}{r.error && <Aviso tipo="error">{r.error}</Aviso>}
          {r.texto && <div className="mt-2 whitespace-pre-wrap text-sm">{r.texto}</div>}
          <p className="mt-2 text-xs text-texto-2">Generado por IA: puede contener errores. No es asesoramiento financiero.</p>
        </article>
      )}
    </div>
  );
}
export default function Pagina() { return <ConSesion><Findix /></ConSesion>; }
