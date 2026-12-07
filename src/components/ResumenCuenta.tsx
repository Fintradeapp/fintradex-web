'use client';
import Link from 'next/link';
import { din, pct, signo } from '@/lib/cliente/formato';
import type { Yo } from './Sesion';

export default function ResumenCuenta({ yo }: { yo: Yo }) {
  const e = yo.estado;
  const datos: [string, string, string, string?][] = [
    [yo.principal ? 'Valoración cuenta' : 'Valoración cartera del reto', din(e.valor), 'Efectivo + valor de las acciones + resultado de los CFD abiertos.'],
    ['Rentabilidad', pct(e.rentabilidad), 'Sobre el capital aportado (inicial + añadido).', signo(e.rentabilidad)],
    ['Capital', din(e.efectivo), 'Éste es el capital (saldo en efectivo) que hay en esta cuenta.'],
    ['Capital disponible', din(e.disponible), 'Se corresponde al saldo menos la garantía usada (y las pérdidas flotantes de los CFD).'],
    ['Capital invertido', din(e.invertido), 'Valor de mercado de tus acciones al contado.'],
    ['Garantía usada', din(e.garantia), 'Dinero inmovilizado por tus posiciones en CFD.'],
    ['Pérdidas/ganancias flotantes', din(e.flotante), 'Resultado de las posiciones abiertas.', signo(e.flotante)],
    ['Comisiones pagadas', din(e.comisiones), 'Es el total de comisiones pagadas hasta la fecha.'],
  ];
  return (
    <section className="grid grid-cols-2 gap-2 rounded-xl bg-marino p-3 text-white sm:grid-cols-4 lg:grid-cols-8" data-tour="cuenta" aria-label={yo.principal ? 'Resumen de tu cuenta' : 'Resumen de tu cartera del reto'}>
      {datos.map(([t, v, ayuda, s]) => (
        <div key={t} title={ayuda}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-white/70">{t}</p>
          <p className={`text-sm font-bold num ${s === 'sube' ? 'text-green-300' : s === 'baja' ? 'text-red-300' : ''}`}>{v}</p>
        </div>
      ))}
      <p className="col-span-full text-[11px] text-white/60">
        {yo.principal
          ? <>Depósitos: {din(e.depositos)} · <Link href="/cuenta#capital" className="underline hover:text-oro">Añadir capital</Link> · </>
          : <>Capital inicial del reto: {din(e.depositos)} (todos los participantes empiezan igual; no se puede añadir capital) · </>}
        <Link href="/simulador/evolucion" className="underline hover:text-oro">Gráfico de evolución</Link></p>
    </section>
  );
}
