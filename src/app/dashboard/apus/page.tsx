"use client";

import { useState, useEffect, useCallback } from "react";
import { APU } from "@/types/apu";
import { Plus, Search, GitMerge } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { APURepository } from "@/lib/repositories/APURepository";

export default function APUsListPage() {
  const [apus, setApus] = useState<APU[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();
  const { user, sesion } = useAuth();

  const fetchApus = useCallback(async () => {
    try {
      if (!sesion?.organizationId) return;
      const repo = new APURepository();
      const data = await repo.listByOrganization(sesion.organizationId);
      setApus(data);
    } catch (error) {
      console.error("Error fetching APUs:", error);
    } finally {
      setLoading(false);
    }
  }, [sesion]);

  useEffect(() => {
    fetchApus();
  }, [fetchApus]);

  const filteredApus = apus.filter(
    (a) =>
      a.descripcion.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.codigo.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const handleCreate = async () => {
    if (!sesion?.organizationId || !user) return;
    try {
      const idToken = await user.getIdToken();
      const response = await fetch("/api/apus", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${idToken}`
        },
        body: JSON.stringify({}),
      });
      
      if (!response.ok) {
        throw new Error("Error en el servidor");
      }
      
      const newApu = await response.json();
      router.push(`/dashboard/apus/${newApu.id}`);
    } catch (error) {
      console.error("Error al crear la partida:", error);
      alert("Error al crear la partida. Verifica tus permisos.");
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1
            className="text-3xl font-bold tracking-tight flex items-center gap-2"
            style={{ color: "var(--text-primary)" }}
          >
            <GitMerge className="w-8 h-8" style={{ color: "var(--primary)" }} />
            Análisis de Precios Unitarios
          </h1>
          <p className="mt-1" style={{ color: "var(--text-secondary)" }}>
            Construye partidas inyectando recursos del Catálogo Maestro.
          </p>
        </div>

        <button
          onClick={handleCreate}
          className="px-4 py-2 rounded-lg flex items-center gap-2 transition-colors shadow-sm font-medium text-sm"
          style={{
            background: "var(--primary)",
            color: "#fff",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.88")}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
        >
          <Plus className="w-5 h-5" />
          Nueva Partida
        </button>
      </div>

      {/* Info bar */}
      <div
        className="rounded-lg px-4 py-3 flex items-center justify-between text-sm"
        style={{
          background: "var(--primary-muted, rgba(45,107,228,0.08))",
          border: "1px solid rgba(45,107,228,0.15)",
          color: "var(--text-secondary)",
        }}
      >
        <span>
          <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>
            {apus.length}
          </span>{" "}
          APU{apus.length !== 1 ? "s" : ""} en el catálogo maestro ·
          reutilizables en cualquier proyecto
        </span>
      </div>

      {/* Table card */}
      <div
        className="rounded-xl shadow-sm overflow-hidden"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
        }}
      >
        {/* Search bar */}
        <div
          className="p-4 flex flex-col sm:flex-row justify-between items-center gap-4"
          style={{
            borderBottom: "1px solid var(--border-subtle)",
            background: "var(--bg-elevated)",
          }}
        >
          <div className="relative w-full sm:w-96">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
            />
            <input
              type="text"
              placeholder="Buscar por código o descripción..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-lg text-sm focus:outline-none transition-all"
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-default)",
                color: "var(--text-primary)",
              }}
            />
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div
            className="p-8 text-center animate-pulse"
            style={{ color: "var(--text-secondary)" }}
          >
            Cargando partidas...
          </div>
        ) : filteredApus.length === 0 ? (
          <div
            className="p-12 text-center"
            style={{ color: "var(--text-secondary)" }}
          >
            <p
              className="text-lg font-medium mb-2"
              style={{ color: "var(--text-primary)" }}
            >
              No hay partidas creadas
            </p>
            <p className="text-sm">
              Haz clic en &quot;Nueva Partida&quot; para iniciar el Constructor
              Visual.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead
                className="font-medium"
                style={{
                  background: "var(--bg-elevated)",
                  color: "var(--text-secondary)",
                  borderBottom: "1px solid var(--border-subtle)",
                }}
              >
                <tr>
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Descripción</th>
                  <th className="px-4 py-3 text-center">Unidad</th>
                  <th className="px-4 py-3 text-right">Rend. Diario</th>
                  <th className="px-4 py-3 text-right">Costo Directo</th>
                </tr>
              </thead>
              <tbody>
                {filteredApus.map((apu) => (
                  <tr
                    key={apu.id}
                    onClick={() => router.push(`/dashboard/apus/${apu.id}`)}
                    className="transition-colors cursor-pointer group"
                    style={{ borderBottom: "1px solid var(--border-subtle)" }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background =
                        "var(--primary-muted, rgba(45,107,228,0.05))")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "transparent")
                    }
                  >
                    <td
                      className="px-4 py-3 font-mono text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {apu.codigo}
                    </td>
                    <td
                      className="px-4 py-3 font-medium"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {apu.descripcion}
                    </td>
                    <td
                      className="px-4 py-3 text-center"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {apu.unidad}
                    </td>
                    <td
                      className="px-4 py-3 text-right"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {apu.rendimientoDiario}
                    </td>
                    <td
                      className="px-4 py-3 text-right font-medium"
                      style={{ color: "var(--text-primary)" }}
                    >
                      ${apu.costoDirecto.toLocaleString()}
                    </td>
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
