'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import Grafico from '@/components/Grafico';
import Foro from '@/components/Foro';
import BotonSeguir from '@/components/BotonSeguir';
import { Cargando, Simulado, Aviso, DetalleOrigen, EtiquetaOrigen } from '@/components/ui';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { num, pct, signo } from '@/lib/cliente/formato';
import { MAPA } from '@/lib/catalogo';

export default function Valor() {
  const { simbolo } = useParams<{ simbolo: string }>();
  const ins = MAPA[simbolo];
  const { datos } = usarDatos<any>(ins ? `mercado/velas?s=${simbolo}&r=1A` : null, 60000);
  if (!ins) return <Aviso tipo="error">Ese valor no existe. <Link href="/mercados" className="enlace">Ver mercados</Link></Aviso>;
  const v = datos?.velas ?? [];
  const q = datos?.cotizacion;
  const max = v.length ? Math.max(...v.map((x: any) => x.high)) : null, min = v.length ? Math.min(...v.map((x: any) => x.low)) : null;
  const anual = v.length > 1 && q ? (q.medio / v[0].open - 1) * 100 : null;
  const clase = { accion: 'Acción', indice: 'Índice', divisa: 'Divisa', materia: 'Materia prima', cripto: 'Criptomoneda' }[ins.clase];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div><p className="text-xs font-semibold uppercase text-texto-2">{clase} · {ins.mercado}</p><h1 className="titulo">{ins.nombre} <span className="text-texto-2">({ins.simbolo})</span></h1></div>
        {q && <p className="ml-auto text-3xl font-bold num">{num(q.medio, ins.decimales)} <span className="text-base">{ins.divisa}</span> <span className={`text-lg ${signo(q.var24)}`}>{pct(q.var24)}</span> <EtiquetaOrigen origen={q.origen} t={q.t} /></p>}
      </div>
      {ins.fuente === 'simulado' ? <Simulado /> : <DetalleOrigen origen={q?.origen ?? (ins.fuente === 'bce' ? 'real_diario' : 'real_retrasado')} t={q?.t} />}
      <div className="flex flex-wrap gap-2"><Link href={`/simulador?s=${ins.simbolo}`} className="boton-primario">Operar con {ins.simbolo}</Link><BotonSeguir simbolo={ins.simbolo} /></div>
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <section className="tarjeta min-w-0"><Grafico simbolo={ins.simbolo} decimales={ins.decimales} /></section>
        <aside className="tarjeta text-sm">
          <h2 className="mb-2 font-bold">Ficha</h2>
          <dl className="grid grid-cols-2 gap-y-1">
            <dt className="text-texto-2">Compra (ask)</dt><dd className="text-right num">{q ? num(q.ask, ins.decimales) : '—'}</dd>
            <dt className="text-texto-2">Venta (bid)</dt><dd className="text-right num">{q ? num(q.bid, ins.decimales) : '—'}</dd>
            <dt className="text-texto-2">Máximo 1 año</dt><dd className="text-right num">{num(max, ins.decimales)}</dd>
            <dt className="text-texto-2">Mínimo 1 año</dt><dd className="text-right num">{num(min, ins.decimales)}</dd>
            <dt className="text-texto-2">Variación 1 año</dt><dd className={`text-right num ${signo(anual)}`}>{pct(anual)}</dd>
            <dt className="text-texto-2">Divisa</dt><dd className="text-right">{ins.divisa}</dd>
            <dt className="text-texto-2">Garantía CFD</dt><dd className="text-right">{num(ins.margen * 100, ins.margen < 0.1 ? 2 : 0)} %</dd>
            <dt className="text-texto-2">Al contado</dt><dd className="text-right">{ins.contado ? 'Sí' : 'Solo CFD'}</dd>
            {ins.sector && <><dt className="text-texto-2">Sector</dt><dd className="text-right">{ins.sector}</dd></>}
            <dt className="text-texto-2">Horario</dt><dd className="text-right text-xs">{datos?.horario ?? '—'}</dd>
          </dl>
          {ins.descripcion && <p className="mt-3 text-xs text-texto-2">{ins.descripcion}</p>}
          {!datos && <Cargando />}
        </aside>
      </div>
      <section className="tarjeta" id="foro"><h2 className="subtitulo mb-2">Opiniones de inversores sobre {ins.simbolo}</h2><Foro simbolo={ins.simbolo} /></section>
    </div>
  );
}
