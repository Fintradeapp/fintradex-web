import Link from 'next/link';
import Logo from './Logo';
import EnlacePack from './EnlacePack';

export default function Pie() {
  return (
    <footer className="mt-12 bg-marino text-white/80">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo claro />
          <p className="mt-3 max-w-md text-sm">Simulador de bolsa educativo y gratuito. Se opera con <strong className="text-white">dinero virtual</strong>: no se envían órdenes a ningún mercado ni bróker. Las cotizaciones son <strong className="text-white">simuladas</strong> salvo que se indique lo contrario. No es asesoramiento financiero.</p>
        </div>
        <div>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-oro">FintradeX</h2>
          <ul className="space-y-1 text-sm">
            <li><Link href="/simulador" className="hover:text-white">Simulador</Link></li>
            <li><Link href="/retos" className="hover:text-white">Retos</Link></li>
            <li><Link href="/comunidad" className="hover:text-white">Lista de inversores</Link></li>
            <li><Link href="/aprende" className="hover:text-white">Aprende a invertir</Link></li>
            <EnlacePack className="hover:text-white" />
            <li><Link href="/sobre-fintradex" className="hover:text-white">Sobre FintradeX</Link></li>
            <li><Link href="/contacto" className="hover:text-white">Contacto</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-oro">Legal</h2>
          <ul className="space-y-1 text-sm">
            <li><Link href="/legal/aviso-legal" className="hover:text-white">Aviso legal</Link></li>
            <li><Link href="/legal/privacidad" className="hover:text-white">Política de privacidad</Link></li>
            <li><Link href="/legal/condiciones" className="hover:text-white">Condiciones de uso</Link></li>
            <li><Link href="/legal/cookies" className="hover:text-white">Cookies y almacenamiento</Link></li>
            <li><Link href="/legal/venta" className="hover:text-white">Condiciones de venta</Link></li>
            <li><Link href="/legal/riesgos" className="hover:text-white">Aviso de riesgos</Link></li>
          </ul>
        </div>
      </div>
      <p className="border-t border-marino-3 py-4 text-center text-xs">© FintradeX · Uso permitido a partir de 14 años · Simulación con fines educativos</p>
    </footer>
  );
}
