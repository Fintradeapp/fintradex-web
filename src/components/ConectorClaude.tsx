'use client';
// «Mi cuenta» › Conectar con Claude: claves del conector MCP de SOLO LECTURA.
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Aviso } from '@/components/ui';
import { api } from '@/lib/cliente/api';
import { fecha } from '@/lib/cliente/formato';

type Clave = { id: number; prefijo: string; nombre: string; creada: string; ultimo_uso: string | null };
type Msg = { t: 'ok' | 'error'; m: string } | null;

function Copiar({ texto, etiqueta, id }: { texto: string; etiqueta: string; id: string }) {
  const [hecho, setHecho] = useState<'' | 'ok' | 'error'>('');
  return (
    <div className="space-y-1">
      <span className="etiqueta">{etiqueta}</span>
      <div className="flex gap-2">
        <input readOnly className="campo font-mono text-xs" value={texto} onFocus={(e) => e.target.select()} data-testid={id} />
        <button type="button" className="boton shrink-0" onClick={() => navigator.clipboard.writeText(texto).then(() => setHecho('ok'), () => setHecho('error'))}>{hecho === 'ok' ? 'Copiado' : 'Copiar'}</button>
      </div>
      {hecho === 'error' && <p className="text-xs text-texto-2">Tu navegador no deja copiar automáticamente: selecciona el texto y cópialo a mano.</p>}
    </div>
  );
}

export default function ConectorClaude() {
  const [claves, setClaves] = useState<Clave[] | null>(null);
  const [nombre, setNombre] = useState('Claude');
  const [nueva, setNueva] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(() => api<{ claves: Clave[] }>('conector/claves').then((r) => setClaves(r.claves), (e) => setMsg({ t: 'error', m: e.message })), []);
  useEffect(() => { cargar(); }, [cargar]);

  const crear = async (e: FormEvent) => {
    e.preventDefault(); setMsg(null); setOcupado(true);
    try {
      const r = await api<{ clave: Clave & { valor: string } }>('conector/claves', { method: 'POST', body: { nombre } });
      setNueva(r.clave.valor); await cargar();
    } catch (er) { setMsg({ t: 'error', m: (er as Error).message }); } finally { setOcupado(false); }
  };
  const revocar = async (k: Clave) => {
    if (!confirm(`¿Revocar la clave «${k.nombre}»? Claude dejará de poder leer tu cuenta con ella. No se puede deshacer.`)) return;
    setMsg(null); setOcupado(true);
    try { await api(`conector/claves/${k.id}`, { method: 'DELETE' }); await cargar(); setMsg({ t: 'ok', m: `Clave «${k.nombre}» revocada.` }); }
    catch (er) { setMsg({ t: 'error', m: (er as Error).message }); } finally { setOcupado(false); }
  };

  const origen = typeof window === 'undefined' ? '' : window.location.origin;
  return (
    <div className="space-y-3 text-sm" data-testid="conector-claude">
      <p>Crea una clave para que <strong>Claude</strong> pueda <strong>leer</strong> tu cuenta de práctica y ayudarte a revisarla: resumen y posiciones, órdenes pendientes, operaciones, diario, evolución, estadísticas y precios del simulador.</p>
      <Aviso tipo="info">
        <strong>Solo lectura.</strong> Con esta clave Claude no puede crear ni cancelar órdenes, cerrar posiciones, añadir capital ni cambiar tu perfil, y nunca toca dinero real. Tampoco ve tu email ni tu contraseña. Lo que Claude lea se envía a Anthropic según tu plan de Claude.
      </Aviso>

      {nueva && (
        <div className="space-y-3 rounded-lg border-2 border-oro bg-oro/5 p-3" data-testid="clave-nueva">
          <p className="font-bold text-marino">Tu clave nueva. Cópiala ahora: no la volveremos a mostrar.</p>
          <Copiar etiqueta="Dirección para Claude (web, escritorio y móvil)" texto={`${origen}/api/mcp/${nueva}`} id="url-conector" />
          <ol className="list-decimal space-y-1 pl-5 text-xs text-texto-2">
            <li>En Claude, abre <strong>Personalizar › Conectores</strong> y pulsa <strong>+ Añadir conector personalizado</strong> (<em>Customize › Connectors › + Add custom connector</em>).</li>
            <li>Nombre: <strong>FintradeX</strong>. Dirección: pega la de arriba. Deja vacía la configuración OAuth avanzada y pulsa <strong>Añadir</strong>.</li>
            <li>En una conversación, activa FintradeX en el menú de herramientas y pregunta, por ejemplo: «Lee mis estadísticas de FintradeX y dime qué errores se repiten».</li>
          </ol>
          <Copiar etiqueta="O en Claude Code (terminal)" texto={`claude mcp add --transport http fintradex ${origen}/api/mcp --header "Authorization: Bearer ${nueva}"`} id="cmd-claude-code" />
          <p className="text-xs text-texto-2">Trata esta dirección como una contraseña: quien la tenga puede leer tu cuenta de práctica. No la publiques ni la compartas. Si se filtra, revócala abajo.</p>
          <button type="button" className="boton-primario" onClick={() => setNueva(null)}>Ya la he guardado</button>
        </div>
      )}

      <form className="flex flex-wrap items-end gap-2" onSubmit={crear}>
        <label className="block"><span className="etiqueta">Nombre de la clave</span><input className="campo w-56" maxLength={40} value={nombre} onChange={(e) => setNombre(e.target.value)} required /></label>
        <button className="boton-oro" disabled={ocupado} data-testid="crear-clave">Crear clave de solo lectura</button>
      </form>

      {claves === null ? <p className="text-texto-2">Cargando claves…</p> : claves.length === 0 ? <p className="text-texto-2">No tienes ninguna clave activa.</p> : (
        <ul className="divide-y divide-linea rounded-lg border border-linea" data-testid="lista-claves">
          {claves.map((k) => (
            <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <div><strong>{k.nombre}</strong> <span className="font-mono text-xs text-texto-2">{k.prefijo}…</span>
                <div className="text-xs text-texto-2">Creada el {fecha(k.creada)} · {k.ultimo_uso ? `Último uso: ${fecha(k.ultimo_uso)}` : 'Aún sin usar'}</div></div>
              <button type="button" className="boton-peligro" disabled={ocupado} onClick={() => revocar(k)}>Revocar</button>
            </li>
          ))}
        </ul>
      )}
      {msg && <Aviso tipo={msg.t}>{msg.m}</Aviso>}
      <p className="text-xs text-texto-2">Máximo 5 claves activas y 300 consultas por hora y clave. Para dejar de usarlo, revoca la clave y quita el conector en Claude.</p>
    </div>
  );
}
