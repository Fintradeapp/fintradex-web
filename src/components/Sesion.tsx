'use client';
import { createContext, startTransition, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/cliente/supabase';
import { api, CLAVE_CUENTA } from '@/lib/cliente/api';
import { fijarDivisa } from '@/lib/cliente/formato';

export interface Yo {
  email: string;
  perfil: { id: string; usuario: string; nombre: string | null; pais: string | null; bio: string | null; privacidad_ops: string; retraso_horas: number; emails_avisos: boolean; creado: string } | null;
  cuenta: { efectivo: number; depositos: number; comisiones: number; creada: string; divisa: 'EUR' | 'USD'; reto_id: number | null; capital_inicial?: number | null } | null;
  /** Divisa de la cuenta que se está viendo. */
  divisa: 'EUR' | 'USD';
  /** Id de la cuenta activa; principal = la cuenta de siempre, si no, la cartera de un reto. */
  cuenta_activa: string; principal: boolean;
  reto: { id: number; nombre: string; codigo: string; inicio: string; fin: string; capital: number; divisa: 'EUR' | 'USD' } | null;
  carteras: { id: string; divisa: 'EUR' | 'USD'; reto: string; codigo: string; inicio: string; fin: string; capital: number }[];
  estado: { efectivo: number; depositos: number; comisiones: number; invertido: number; coste_contado: number; garantia: number; pnl_cfd: number; flotante: number; disponible: number; valor: number; rentabilidad: number };
  posiciones: any[]; pendientes: any[]; seguimiento: string[]; no_leidas: number;
  cotizaciones: Record<string, any>;
}

interface Ctx { sesion: Session | null; cargando: boolean; yo: Yo | null; errorYo: { mensaje: string; codigo?: string } | null; recargar: () => Promise<void>; salir: () => Promise<void>; cambiarCuenta: (id: string | null) => Promise<void> }
const C = createContext<Ctx>({ sesion: null, cargando: true, yo: null, errorYo: null, recargar: async () => {}, salir: async () => {}, cambiarCuenta: async () => {} });
export const useSesion = () => useContext(C);

export default function ProveedorSesion({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [cargando, setCargando] = useState(true);
  const [yo, setYo] = useState<Yo | null>(null);
  const [errorYo, setErrorYo] = useState<Ctx['errorYo']>(null);

  const recargar = useCallback(async () => {
    try { const y = await api<Yo>('yo'); fijarDivisa(y.divisa); setYo(y); setErrorYo(null); }
    catch (e: any) {
      if (e.codigo === 'cuenta') {
        // La cartera guardada ya no existe (p. ej. el reto se borró): se vuelve a la cuenta principal.
        try { localStorage.removeItem(CLAVE_CUENTA); } catch { /* sin almacenamiento */ }
        try { const y = await api<Yo>('yo'); fijarDivisa(y.divisa); setYo(y); setErrorYo(null); return; } catch (e2: any) { e = e2; }
      }
      setErrorYo({ mensaje: e.message, codigo: e.codigo }); if (e.estado === 401) setYo(null);
    }
  }, []);
  const cambiarCuenta = useCallback(async (id: string | null) => {
    try { if (id) localStorage.setItem(CLAVE_CUENTA, id); else localStorage.removeItem(CLAVE_CUENTA); } catch { /* sin almacenamiento */ }
    await recargar();
  }, [recargar]);

  useEffect(() => {
    let sb;
    try { sb = supabase(); } catch { startTransition(() => setCargando(false)); return; }
    // En transición: así React termina de hidratar las zonas en streaming antes de aplicar el cambio de sesión.
    sb.auth.getSession().then(({ data }) => startTransition(() => { setSesion(data.session); setCargando(false); }));
    const { data } = sb.auth.onAuthStateChange((_e, s) => { setSesion(s); if (!s) { setYo(null); setErrorYo(null); } });
    return () => data.subscription.unsubscribe();
  }, []);

  const idUsuario = sesion?.user.id;
  useEffect(() => { if (idUsuario) recargar(); }, [idUsuario, recargar]);

  const salir = useCallback(async () => {
    await supabase().auth.signOut(); setYo(null);
    try { localStorage.removeItem(CLAVE_CUENTA); } catch { /* sin almacenamiento */ }
  }, []);
  return <C.Provider value={{ sesion, cargando, yo, errorYo, recargar, salir, cambiarCuenta }}>{children}</C.Provider>;
}
