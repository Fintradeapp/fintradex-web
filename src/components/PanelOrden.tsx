'use client';
import { useMemo, useState } from 'react';
import { api } from '@/lib/cliente/api';
import { cambioDe, din, num } from '@/lib/cliente/formato';
import { useSesion } from './Sesion';
import { Aviso } from './ui';

export interface InsOrden { simbolo: string; nombre: string; clase: string; divisa: string; decimales: number; margen: number; contado: boolean; fuente?: string; cotizacion: { bid: number; ask: number; abierto: boolean; cambio: number; cambioUSD?: number; origen?: string; t?: number } }
const COMISION = 0.001;

export default function PanelOrden({ ins, alTerminar }: { ins: InsOrden; alTerminar?: () => void }) {
  const { yo, recargar } = useSesion();
  const [producto, setProducto] = useState<'contado' | 'cfd'>(ins.contado ? 'contado' : 'cfd');
  const [sentido, setSentido] = useState<'compra' | 'venta'>('compra');
  const [tipo, setTipo] = useState<'mercado' | 'condicional'>('mercado');
  const [cantidad, setCantidad] = useState('');
  const [condicion, setCondicion] = useState<'mayor' | 'menor'>('menor');
  const [precioCond, setPrecioCond] = useState('');
  const [precioCancel, setPrecioCancel] = useState('');
  const [fechaLimite, setFechaLimite] = useState('');
  const [sl, setSl] = useState(''); const [sp, setSp] = useState('');
  const [nota, setNota] = useState('');
  const [riesgoPct, setRiesgoPct] = useState('1');
  const [confirmar, setConfirmar] = useState(false);
  const [msg, setMsg] = useState<{ t: 'ok' | 'error'; m: string } | null>(null);
  const [enviando, setEnviando] = useState(false);

  const prodEf = ins.contado ? producto : 'cfd';
  const q = { ...ins.cotizacion, cambio: cambioDe(ins.cotizacion, yo?.divisa) };
  const tenencia = yo?.posiciones.find((p) => p.simbolo === ins.simbolo && p.producto === 'contado')?.cantidad ?? 0;
  const precio = tipo === 'condicional' && Number(precioCond) > 0 ? Number(precioCond) : sentido === 'compra' ? q.ask : q.bid;
  const qn = Number(cantidad.replace(',', '.')) || 0;
  const d = useMemo(() => {
    const importe = qn * precio * q.cambio;
    const comision = importe * COMISION;
    const garantia = prodEf === 'cfd' ? importe * ins.margen : 0;
    const slN = Number(sl.replace(',', '.')) || null, spN = Number(sp.replace(',', '.')) || null;
    const s = sentido === 'compra' ? 1 : -1;
    const riesgo = slN ? Math.max(0, s * (precio - slN) * qn * q.cambio) + comision * 2 : null;
    const benef = spN ? Math.max(0, s * (spN - precio) * qn * q.cambio) - comision * 2 : null;
    return { importe, comision, garantia, riesgo, benef, rb: riesgo && benef != null ? benef / riesgo : null, necesario: prodEf === 'cfd' ? garantia + comision : sentido === 'compra' ? importe + comision : 0 };
  }, [qn, precio, q.cambio, prodEf, ins.margen, sl, sp, sentido]);

  const disponible = yo?.estado.disponible ?? 0;
  const calcularPorRiesgo = () => {
    const slN = Number(sl.replace(',', '.'));
    const r = Number(riesgoPct.replace(',', '.')) / 100;
    if (!slN || !r || !yo) return setMsg({ t: 'error', m: 'Indica primero el stop loss y el % de riesgo.' });
    const dist = Math.abs(precio - slN) * q.cambio;
    if (!dist) return;
    let n = (yo.estado.valor * r) / (dist + 2 * precio * q.cambio * COMISION);
    n = ins.clase === 'accion' ? Math.floor(n) : Math.floor(n * 1000) / 1000;
    setCantidad(String(Math.max(0, n))); setMsg(null);
  };

  const enviar = async () => {
    setEnviando(true); setMsg(null);
    try {
      const r = await api('ordenes', { method: 'POST', body: { simbolo: ins.simbolo, producto: prodEf, sentido, cantidad: qn, tipo, condicion, precio_condicion: precioCond || null, precio_cancelar: precioCancel || null, fecha_limite: fechaLimite ? new Date(fechaLimite).toISOString() : null, stop_loss: sl || null, stop_profit: sp || null, nota } });
      const ok = ['ejecutada', 'pendiente'].includes(r.orden.estado);
      setMsg({ t: ok ? 'ok' : 'error', m: r.mensaje });
      if (ok) { setCantidad(''); setSl(''); setSp(''); setNota(''); setPrecioCond(''); setPrecioCancel(''); setFechaLimite(''); }
      await recargar(); alTerminar?.();
    } catch (e: any) { setMsg({ t: 'error', m: e.message }); }
    finally { setEnviando(false); setConfirmar(false); }
  };
  const validar = () => {
    if (!qn || qn <= 0) return 'Introduce una cifra mayor que cero en la cantidad.';
    if (ins.clase === 'accion' && !Number.isInteger(qn)) return 'Las acciones se compran en unidades enteras.';
    if (prodEf === 'contado' && sentido === 'venta' && qn > tenencia) return `No puedes vender más acciones de las que tienes (${num(tenencia, 0)}).`;
    if (tipo === 'condicional' && !(Number(precioCond) > 0)) return 'Indica el precio de la condición.';
    if (d.necesario > disponible && tipo === 'mercado') return `Capital disponible insuficiente: necesitas ${din(d.necesario)} y tienes ${din(disponible)}.`;
    return null;
  };

  const btn = (activo: boolean) => `flex-1 rounded-lg border px-2 py-2 text-sm font-bold ${activo ? 'border-marino bg-marino text-white' : 'border-linea bg-white text-marino'}`;
  return (
    <div className="space-y-3" data-tour="orden">
      <div className="grid grid-cols-2 gap-2 text-center">
        <button onClick={() => setSentido('compra')} className={`rounded-lg border-2 p-2 ${sentido === 'compra' ? 'border-sube bg-sube text-white' : 'border-linea'}`} data-testid="btn-compra">
          <span className="block text-sm font-bold">{prodEf === 'cfd' ? 'Compra (posición larga)' : 'Comprar'}</span><span className="num text-xs">{num(q.ask, ins.decimales)}</span>
        </button>
        <button onClick={() => setSentido('venta')} className={`rounded-lg border-2 p-2 ${sentido === 'venta' ? 'border-baja bg-baja text-white' : 'border-linea'}`} data-testid="btn-venta">
          <span className="block text-sm font-bold">{prodEf === 'cfd' ? 'Vende (posición corta)' : 'Vender'}</span><span className="num text-xs">{num(q.bid, ins.decimales)}</span>
        </button>
      </div>
      {ins.contado && (
        <div className="flex gap-2">
          <button className={btn(producto === 'contado')} onClick={() => setProducto('contado')} data-testid="prod-contado">{ins.clase === 'cripto' ? 'Al contado' : 'Acciones'}</button>
          <button className={btn(producto === 'cfd')} onClick={() => setProducto('cfd')} data-testid="prod-cfd">CFD (apalancado)</button>
        </div>
      )}
      {prodEf === 'cfd' && <p className="text-xs text-texto-2">CFD: solo inmovilizas una garantía del {num(ins.margen * 100, ins.margen < 0.1 ? 2 : 0)} % del importe; las pérdidas pueden superar esa garantía. Permite ganar si el precio baja (posición corta).</p>}
      {prodEf === 'contado' && sentido === 'venta' && <p className="text-xs text-texto-2">Tienes {num(tenencia, ins.clase === 'accion' ? 0 : 4)} en cartera. Para ganar si el precio baja, usa CFD.</p>}

      <div className="flex gap-2">
        <button className={btn(tipo === 'mercado')} onClick={() => setTipo('mercado')} data-testid="tipo-mercado">A mercado</button>
        <button className={btn(tipo === 'condicional')} onClick={() => setTipo('condicional')} data-testid="tipo-condicional">Condicional</button>
      </div>
      {tipo === 'condicional' && (
        <div className="space-y-2 rounded-lg bg-niebla p-2">
          <div className="flex items-center gap-2 text-sm">
            <span>Ejecutar cuando</span>
            <select className="campo w-auto" value={condicion} onChange={(e) => setCondicion(e.target.value as 'mayor' | 'menor')} aria-label="Condición"><option value="menor">el valor sea menor de</option><option value="mayor">el valor sea mayor de</option></select>
          </div>
          <input className="campo" inputMode="decimal" placeholder="Precio límite a ESPERAR" value={precioCond} onChange={(e) => setPrecioCond(e.target.value)} aria-label="Precio límite a esperar" data-testid="precio-cond" />
          <input className="campo" inputMode="decimal" placeholder="Precio límite a CANCELAR (opcional)" value={precioCancel} onChange={(e) => setPrecioCancel(e.target.value)} aria-label="Precio límite a cancelar" />
          <label className="etiqueta">Fecha límite (opcional)<input type="datetime-local" className="campo mt-1" value={fechaLimite} onChange={(e) => setFechaLimite(e.target.value)} /></label>
          <p className="text-xs text-texto-2">Esta operación permanecerá en la cola hasta que se cumpla la condición. Si el precio toca antes el límite a cancelar, o llega la fecha límite, se cancela.</p>
        </div>
      )}

      <div>
        <label className="etiqueta" htmlFor="po-cant">Cantidad ({ins.clase === 'accion' ? 'acciones' : ins.clase === 'divisa' ? 'unidades de divisa' : 'unidades'})</label>
        <input id="po-cant" className="campo" inputMode="decimal" value={cantidad} onChange={(e) => setCantidad(e.target.value)} data-testid="cantidad" />
      </div>
      {!(prodEf === 'contado' && sentido === 'venta') && (
        <div className="grid grid-cols-2 gap-2">
          <div><label className="etiqueta" htmlFor="po-sl">Stop loss</label><input id="po-sl" className="campo" inputMode="decimal" value={sl} onChange={(e) => setSl(e.target.value)} placeholder="opcional" data-testid="stop-loss" /></div>
          <div><label className="etiqueta" htmlFor="po-sp">Stop profit</label><input id="po-sp" className="campo" inputMode="decimal" value={sp} onChange={(e) => setSp(e.target.value)} placeholder="opcional" data-testid="stop-profit" /></div>
        </div>
      )}
      {!(prodEf === 'contado' && sentido === 'venta') && (
        <div className="flex items-end gap-2 text-sm">
          <label className="etiqueta flex-1">Calcular la cantidad arriesgando un % de tu patrimonio<input className="campo mt-1" inputMode="decimal" value={riesgoPct} onChange={(e) => setRiesgoPct(e.target.value)} aria-label="Riesgo en %" /></label>
          <button className="boton mb-0.5" onClick={calcularPorRiesgo} data-testid="calcular-riesgo">Calcular</button>
        </div>
      )}
      <textarea className="campo" rows={2} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Opcionalmente, una nota sobre la operación para tus futuras consultas" maxLength={500} aria-label="Nota" />

      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 rounded-lg bg-niebla p-2 text-xs" data-testid="desglose">
        <dt>Importe</dt><dd className="text-right num">{din(d.importe)}</dd>
        <dt>Comisión (0,10 %)</dt><dd className="text-right num">{din(d.comision)}</dd>
        {prodEf === 'cfd' && <><dt>Garantía necesaria</dt><dd className="text-right num">{din(d.garantia)}</dd></>}
        <dt>Riesgo hasta el stop</dt><dd className="text-right num">{d.riesgo == null ? 'sin stop' : `${din(d.riesgo)} (${num((d.riesgo / (yo?.estado.valor || 1)) * 100)} %)`}</dd>
        <dt>Riesgo / beneficio</dt><dd className="text-right num">{d.rb == null ? '—' : `1 : ${num(d.rb)}`}</dd>
        <dt>Capital disponible</dt><dd className="text-right num">{din(disponible)}</dd>
      </dl>
      {!q.abierto && tipo === 'mercado' && <Aviso>{ins.fuente === 'bce'
        ? 'Precio de cierre diario: la orden quedará en cola y se ejecutará con el próximo cambio de referencia que publique el BCE (días hábiles, hacia las 16:00, hora central europea). El importe final puede variar.'
        : ins.fuente === 'coingecko' ? 'El último precio real no es reciente: la orden quedará en cola hasta el próximo precio de CoinGecko.'
        : 'Mercado cerrado: la orden quedará en cola y se ejecutará a la apertura.'}</Aviso>}
      {msg && <Aviso tipo={msg.t}>{msg.m}</Aviso>}
      {!confirmar ? (
        <button className={`w-full ${sentido === 'compra' ? 'boton-primario bg-sube hover:bg-sube' : 'boton-peligro'}`} onClick={() => { const e = validar(); if (e) setMsg({ t: 'error', m: e }); else { setMsg(null); setConfirmar(true); } }} data-testid="preparar-orden">
          {sentido === 'compra' ? 'Comprar' : 'Vender'} {ins.simbolo}
        </button>
      ) : (
        <div className="rounded-lg border-2 border-oro p-2 text-sm" data-testid="confirmacion">
          <p className="font-bold">Por favor, confirma la operación:</p>
          <p>{sentido === 'compra' ? 'Compra' : 'Venta'} de {num(qn, ins.clase === 'accion' ? 0 : 4)} {ins.simbolo} {prodEf === 'cfd' ? 'mediante CFD ' : ''}{tipo === 'mercado' ? 'a mercado' : `cuando el valor sea ${condicion === 'mayor' ? 'mayor' : 'menor'} de ${precioCond}`}{sl ? `, stop loss ${sl}` : ''}{sp ? `, stop profit ${sp}` : ''}.</p>
          {!sl && sentido === 'compra' && prodEf === 'cfd' && <p className="mt-1 text-baja">Sin stop loss, la pérdida de un CFD no está limitada.</p>}
          <div className="mt-2 flex gap-2"><button className="boton flex-1" onClick={() => setConfirmar(false)}>Cancelar</button><button className="boton-primario flex-1" onClick={enviar} disabled={enviando} data-testid="confirmar-orden">{enviando ? 'Enviando…' : 'Confirmar'}</button></div>
        </div>
      )}
      <p className="text-[11px] text-texto-2">Dinero virtual. No se envía ninguna orden a ningún mercado ni bróker.</p>
    </div>
  );
}
