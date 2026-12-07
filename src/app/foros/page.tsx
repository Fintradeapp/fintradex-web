'use client';
import Foro from '@/components/Foro';
import { Titulo } from '@/components/ui';
export default function Foros() {
  return (
    <div>
      <Titulo sub="Comentarios recientes de los inversores de FintradeX sobre los valores. Para opinar, entra en la ficha de un valor.">Opiniones de inversores</Titulo>
      <div className="tarjeta"><Foro /></div>
    </div>
  );
}
