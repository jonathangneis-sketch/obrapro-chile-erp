import { useState, useEffect, useRef } from 'react';

/**
 * Hook para simular un auto-save con debounce.
 * Retorna el texto de estado ("Guardado hace Xs", "Guardando...", etc).
 */
export function useAutoSave(dataDependency: any, debounceMs = 800) {
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [timeAgo, setTimeAgo] = useState<string>('');
  
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // Efecto principal de auto-save
  useEffect(() => {
    setStatus('saving');
    
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      setStatus('saved');
      setLastSaved(new Date());
    }, debounceMs);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [dataDependency, debounceMs]);

  // Efecto para actualizar el string de "hace X segundos"
  useEffect(() => {
    if (status !== 'saved' || !lastSaved) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }

    const updateTimeAgo = () => {
      const seconds = Math.floor((new Date().getTime() - lastSaved.getTime()) / 1000);
      if (seconds < 5) {
        setTimeAgo('Guardado recién');
      } else if (seconds < 60) {
        setTimeAgo(`Guardado hace ${seconds}s`);
      } else {
        const minutes = Math.floor(seconds / 60);
        setTimeAgo(`Guardado hace ${minutes}m`);
      }
    };

    updateTimeAgo();
    intervalRef.current = setInterval(updateTimeAgo, 5000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [status, lastSaved]);

  return {
    status,
    statusText: status === 'saving' ? 'Guardando...' : timeAgo,
  };
}
