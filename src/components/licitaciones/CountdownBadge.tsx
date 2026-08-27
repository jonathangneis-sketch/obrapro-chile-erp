import React from 'react';

interface CountdownProps {
  fechaCierre: Date;
}

export const CountdownBadge: React.FC<CountdownProps> = ({ fechaCierre }) => {
  const ahora = new Date();
  const diferenciaMs = fechaCierre.getTime() - ahora.getTime();
  const horasRestantes = Math.floor(diferenciaMs / (1000 * 60 * 60));
  const diasRestantes = Math.floor(horasRestantes / 24);

  if (diferenciaMs <= 0) {
    return <span className="bg-zinc-800 text-white px-2 py-1 rounded text-xs">Cerrada</span>;
  }

  // Zona de Muerte: Menos de 72 horas
  if (horasRestantes < 72) {
    const fechaSugerida = new Date(fechaCierre.getTime() - 24 * 60 * 60 * 1000);
    return (
      <div className="flex flex-col gap-1 w-full">
        <span className="bg-red-500 text-white font-bold px-2 py-1 rounded text-xs animate-pulse inline-block w-fit">
          ⚠️ Faltan {horasRestantes} hrs
        </span>
        <span className="text-[10px] text-red-600 font-semibold leading-tight">
          Sugerencia: {fechaSugerida.toLocaleDateString('es-CL')} (Evita caídas MP)
        </span>
      </div>
    );
  }

  return (
    <span className="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-400 px-2 py-1 rounded text-xs font-medium inline-block w-fit">
      Faltan {diasRestantes} días
    </span>
  );
};
