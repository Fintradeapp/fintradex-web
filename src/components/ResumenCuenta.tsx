'use client';
import Link from 'next/link';
import { eur, pct, signo } from '@/lib/cliente/formato';
import type { Yo } from './Sesion';

export default function ResumenCuenta({ yo }: { yo: Yo }) {
  const e = yo.estado;
  const datos: [string, string, string, string?][] = [
    ['Valoración cuenta', eur(e.valor), 'Efectivo + valor de las acciones + resultado de los CFD abiertos.'],
    ['Rentabilidad', pct(e.rentabilidad), 'Sobre el capital aportado (inicial + añadido).', signo(e.rentabilidad)],
    ['Capital', eur(e.efectivo), 'Éste es el capital (saldo en efectivo) que hay en esta cuenta.'],
    ['Capital disponible', eur(e.disponible), 'Se corresponde al saldo menos la garantía usada (y las pérdidas flotantes de los CFD).'],
    ['Capital invertido', eur(e.invertido), 'Valor de mercado de tus acciones al contado.'],
    ['Garantía usada', eur(e.garantia), 'Dinero inmovilizado por tus posiciones en CFD.'],
    ['Pérdidas/ganancias flotantes', eur(e.flotante), 'Resultado de las posiciones abiertas.', signo(e.flotante)],
    ['Comisiones pagadas', eur(e.comisiones), 'Es el total de comisiones pagadas hasta la fecha.'],
  ];
  return (
    <section className="grid grid-cols-2 gap-2 rounded-xl bg-marino p-3 text-white sm:grid-cols-4 lg:grid-cols-8" data-tour="cuenta" aria-label="Resumen de tu cuenta">
      {datos.map(([t, v, ayuda, s]) => (
        <div key={t} title={ayuda}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-white/70">{t}</p>
          <p className={`text-sm font-bold num ${s === 'sube' ? 'text-green-300' : s === 'baja' ? 'text-red-300' : ''}`}>{v}</p>
        </div>
      ))}
      <p className="col-span-full text-[11px] text-white/60">Depósitos: {eur(e.depositos)} · <Link href="/cuenta#capital" className="underline hover:text-oro">Añadir capital</Link> · <Link href="/simulador/evolucion" className="underline hover:text-oro">Gráfico de evolución</Link></p>
    </section>
  );
}
