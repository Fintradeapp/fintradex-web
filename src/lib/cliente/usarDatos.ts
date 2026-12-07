'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

/** Carga datos de la API y, opcionalmente, los refresca cada `cada` ms. */
export function usarDatos<T>(ruta: string | null, cada = 0) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(Boolean(ruta));
  const cargar = useCallback(async () => {
    if (!ruta) return;
    try { setDatos(await api<T>(ruta)); setError(''); } catch (e: any) { setError(e.message); } finally { setCargando(false); }
  }, [ruta]);
  useEffect(() => {
    setCargando(Boolean(ruta)); cargar();
    if (!cada || !ruta) return;
    const id = setInterval(() => { if (document.visibilityState === 'visible') cargar(); }, cada);
    return () => clearInterval(id);
  }, [cargar, cada, ruta]);
  return { datos, error, cargando, recargar: cargar, setDatos };
}
