"use client";

import { useState, useEffect } from "react";
import { APU } from "@/types/apu";
import { Plus, Search, GitMerge } from "lucide-react";
import { useRouter } from "next/navigation";

export default function APUsListPage() {
  const [apus, setApus] = useState<APU[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();

  const fetchApus = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/apus`, {
        headers: { Authorization: `Bearer DUMMY_TOKEN` }
      });
      if (res.ok) {
        const data = await res.json();
        setApus(data);
      }
    } catch (error) {
      console.error("Error fetching APUs:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApus();
  }, []);

  const filteredApus = apus.filter(a => 
    a.descripcion.toLowerCase().includes(searchQuery.toLowerCase()) || 
    a.codigo.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreate = async () => {
    // Para simplificar la UX, creamos un APU vacío (Draft) y redirigimos al Constructor Visual
    const res = await fetch("/api/apus", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer DUMMY_TOKEN" },
      body: JSON.stringify({
        descripcion: "Nueva Partida",
        unidad: "un",
        rendimientoDiario: 1,
        leyesSocialesPct: 0.45
      })
    });
    if (res.ok) {
      const newApu = await res.json();
      router.push(`/dashboard/apus/${newApu.id}`);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <GitMerge className="w-8 h-8 text-indigo-600" />
            Análisis de Precios Unitarios
          </h1>
          <p className="text-gray-500 mt-1">
            Construye partidas inyectando recursos del Catálogo Maestro.
          </p>
        </div>

        <button 
          onClick={handleCreate}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors shadow-sm"
        >
          <Plus className="w-5 h-5" />
          Nueva Partida
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row justify-between items-center gap-4 bg-gray-50/50">
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input 
              type="text"
              placeholder="Buscar por código o descripción..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-gray-500 animate-pulse">Cargando partidas...</div>
        ) : filteredApus.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <p className="text-lg font-medium text-gray-900 mb-2">No hay partidas creadas</p>
            <p className="text-sm">Haz clic en "Nueva Partida" para iniciar el Constructor Visual.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-600 font-medium border-b border-gray-100">
                <tr>
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Descripción</th>
                  <th className="px-4 py-3 text-center">Unidad</th>
                  <th className="px-4 py-3 text-right">Rend. Diario</th>
                  <th className="px-4 py-3 text-right">Costo Directo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredApus.map((apu) => (
                  <tr 
                    key={apu.id} 
                    onClick={() => router.push(`/dashboard/apus/${apu.id}`)}
                    className="hover:bg-indigo-50/50 transition-colors cursor-pointer group"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">{apu.codigo}</td>
                    <td className="px-4 py-3 font-medium text-gray-900 group-hover:text-indigo-600">{apu.descripcion}</td>
                    <td className="px-4 py-3 text-center text-gray-500">{apu.unidad}</td>
                    <td className="px-4 py-3 text-right text-gray-500">{apu.rendimientoDiario}</td>
                    <td className="px-4 py-3 text-right font-medium text-gray-900">${apu.costoDirecto.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
