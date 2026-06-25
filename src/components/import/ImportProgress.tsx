'use client';

import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';

export function ImportProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Simulamos un progreso para dar feedback visual,
    // ya que Firestore no da un event emitter exacto para writeBatch.
    // Esto es puramente estético hasta que el import termine.
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 95) return 95; // Se queda en 95% hasta que termine realmente
        return prev + 5;
      });
    }, 200);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center p-8 space-y-6">
      <Loader2 className="w-12 h-12 text-zinc-500 animate-spin" />
      <div className="text-center space-y-2 w-full max-w-md">
        <h3 className="font-medium text-lg">Importando Recursos...</h3>
        <p className="text-sm text-zinc-400">
          Validando y escribiendo en la base de datos de forma segura.
          Por favor no cierres esta ventana.
        </p>
        <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden mt-4">
          <div className="h-full bg-[#C8973A] transition-all duration-300" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </div>
  );
}
