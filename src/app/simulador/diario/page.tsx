'use client';
import { useState } from 'react';
import { ConSesion, Cargando, Titulo, Aviso } from '@/components/ui';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { api } from '@/lib/cliente/api';
import { fecha, num } from '@/lib/cliente/formato';

const EMOCIONES = ['Tranquilo', 'Confiado', 'Ansioso', 'Con miedo', 'Eufórico', 'Frustrado', 'Impaciente'];
function Diario() {
  const { datos, recargar } = usarDatos<{ diario: any[] }>('diario');
  const { datos: h } = usarDatos<any>('historial?n=100');
  const [texto, setTexto] = useState(''); const [emocion, setEmocion] = useState(''); const [op, setOp] = useState(''); const [error, setError] = useState('');
  const guardar = async () => { setError(''); try { await api('diario', { method: 'POST', body: { texto, emocion, operacion_id: op || null } }); setTexto(''); setEmocion(''); setOp(''); recargar(); } catch (e: any) { setError(e.message); } };
  if (!datos) return <Cargando />;
  return (
    <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
      <div className="tarjeta space-y-2">
        <Titulo sub="Anota por qué entras, qué invalidaría tu idea y cómo te sientes. Es privado.">Diario de inversión</Titulo>
        <textarea className="campo" rows={6} maxLength={4000} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="¿Qué viste? ¿Qué harías distinto?" aria-label="Texto del diario" data-testid="diario-texto" />
        <select className="campo" value={emocion} onChange={(e) => setEmocion(e.target.value)} aria-label="Emoción"><option value="">¿Cómo te sentías?</option>{EMOCIONES.map((x) => <option key={x}>{x}</option>)}</select>
        <select className="campo" value={op} onChange={(e) => setOp(e.target.value)} aria-label="Operación relacionada"><option value="">Sin operación relacionada</option>{h?.operaciones?.map((o: any) => <option key={o.id} value={o.id}>#{o.id} {o.simbolo} {o.sentido} {num(o.cantidad, 2)} · {fecha(o.fecha)}</option>)}</select>
        {error && <Aviso tipo="error">{error}</Aviso>}
        <button className="boton-primario w-full" disabled={!texto.trim()} onClick={guardar} data-testid="diario-guardar">Guardar entrada</button>
      </div>
      <div className="space-y-2">
        {datos.diario.length ? datos.diario.map((d) => (
          <article key={d.id} className="tarjeta">
            <div className="flex items-center gap-2 text-xs text-texto-2">{fecha(d.creado)}{d.emocion && <span className="chip">{d.emocion}</span>}{d.operacion_id && <span>Operación #{d.operacion_id}</span>}<button className="ml-auto font-semibold text-baja underline" onClick={async () => { await api(`diario?id=${d.id}`, { method: 'DELETE' }); recargar(); }}>Borrar</button></div>
            <p className="mt-1 whitespace-pre-wrap text-sm">{d.texto}</p>
          </article>
        )) : <p className="tarjeta text-sm text-texto-2">Aún no hay entradas en tu diario.</p>}
      </div>
    </div>
  );
}
export default function Pagina() { return <ConSesion><Diario /></ConSesion>; }
