"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Database, Loader2, AlertTriangle } from "lucide-react";
import { useRouter } from "next/navigation";

export default function DevSeedPage() {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleSeed = async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/dev/seed-rrhh", {
        method: "POST",
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Error al sembrar datos");
      }

      toast.success(data.message || "Datos sembrados con éxito");
      
      // Opcional: redirigir a asistencia para ver los resultados
      // router.push("/dashboard/rrhh/asistencia");
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
          <Database className="w-6 h-6 text-[var(--status-info)]" />
          Herramientas de Desarrollo: Sembrado RRHH
        </h1>
        <p className="mt-2 text-[var(--text-secondary)]">
          Esta herramienta genera datos de prueba masivos para el módulo de Recursos Humanos,
          incluyendo trabajadores, asistencia diaria y vacaciones.
        </p>
      </div>

      <div className="bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border-l-4 border-[color-mix(in_srgb,var(--status-warning)_50%,transparent)] p-4 rounded-md">
        <div className="flex">
          <div className="flex-shrink-0">
            <AlertTriangle className="h-5 w-5 text-[var(--status-warning)]" aria-hidden="true" />
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-[var(--status-warning)]">Advertencia</h3>
            <div className="mt-2 text-sm text-[var(--status-warning)]">
              <p>
                Esta acción inyectará documentos mock en tu base de datos actual. 
                Si el RUT ya existe, se actualizará la información del trabajador. 
                Se crearán marcajes de asistencia y periodos de vacaciones ficticios.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-[var(--bg-surface)] shadow rounded-lg p-6">
        <h2 className="text-lg font-medium text-[var(--text-primary)] mb-4">
          Generador de Datos Mock
        </h2>
        
        <ul className="list-disc list-inside text-sm text-[var(--text-secondary)] mb-6 space-y-1">
          <li>Crea 10 trabajadores con RUTs válidos aleatorios.</li>
          <li>Asigna estados aleatorios (Activo, Licencia, Vacaciones).</li>
          <li>Genera marcajes de asistencia para el día de hoy.</li>
          <li>Genera horas extras aleatorias.</li>
          <li>Genera solicitudes de vacaciones ficticias.</li>
        </ul>

        <button
          onClick={handleSeed}
          disabled={isLoading}
          className="inline-flex items-center justify-center px-4 py-2 border border-transparent font-medium rounded-md text-[var(--bg-surface)] bg-[var(--primary)] hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--status-info)] sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isLoading ? (
            <>
              <Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" />
              Generando datos...
            </>
          ) : (
            "Generar Datos de Prueba"
          )}
        </button>
      </div>
    </div>
  );
}
