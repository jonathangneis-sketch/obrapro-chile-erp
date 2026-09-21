"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { configuracionRepository } from "@/lib/repositories/ConfiguracionRepository";
import {
  indicadoresEconomicosService,
  type IndicadorDiarioChile,
} from "@/lib/services/indicadoresEconomicosService";
import { Settings2, Calculator, Save, RefreshCw } from "lucide-react";

interface Parametros {
  id: string;
  iva: number;
  sueldoMinimo: number;
  mutualBase: number;
  sis: number; // Seguro de Invalidez y Sobrevivencia
  organizationId: string;
}

export default function ParametrosPage() {
  const { user, sesion } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // UF y UTM YA NO se escriben a mano acá — auditoría 2026-09-16: nada en el
  // sistema leía lo que se guardaba en este formulario (getParametros solo lo
  // llama esta misma página), así que escribir un valor acá no cambiaba
  // ningún cálculo real. Ahora se muestran de solo lectura, provistas por
  // /api/cron/indicadores-chile (mindicador.cl / Banco Central), la misma
  // fuente que usan las liquidaciones y el archivo Previred.
  const [indicadorHoy, setIndicadorHoy] = useState<IndicadorDiarioChile | null>(
    null,
  );
  const [cargandoIndicador, setCargandoIndicador] = useState(true);

  const [paramData, setParamData] = useState<Partial<Parametros>>({
    iva: 19,
    sueldoMinimo: 500000,
    mutualBase: 0.93,
    sis: 1.54,
  });

  const [docId, setDocId] = useState<string | null>(null);

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        const orgId = sesion.organizationId;
        const data =
          await configuracionRepository.getParametros<Parametros>(orgId);
        if (data) {
          setDocId(data.id);
          setParamData({
            iva: data.iva ?? 19,
            sueldoMinimo: data.sueldoMinimo ?? 500000,
            mutualBase: data.mutualBase ?? 0.93,
            sis: data.sis ?? 1.54,
          });
        }
      } catch (error) {
        console.error("Error fetching parametros", error);
        toast.error("Ocurrió un error en la operación.");
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  useEffect(() => {
    indicadoresEconomicosService
      .getHoy()
      .then(setIndicadorHoy)
      .catch((e) =>
        console.warn(
          "[Parametros] No se pudo obtener el indicador del día:",
          e,
        ),
      )
      .finally(() => setCargandoIndicador(false));
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setParamData((prev) => ({ ...prev, [name]: Number(value) }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    setSaving(true);
    try {
      const newDocId = await configuracionRepository.saveParametros(
        sesion.organizationId,
        paramData,
        docId,
      );
      if (!docId) {
        setDocId(newDocId);
      }
      toast.success(
        "Parámetros actualizados correctamente. Regirán en los próximos cálculos de liquidaciones.",
      );
    } catch (error) {
      console.error("Error guardando parametros", error);
      toast.error("Ocurrió un error en la operación.");
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = {
    width: "100%",
    padding: "8px 12px",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: "6px",
    color: "var(--text-primary)",
    fontSize: "14px",
    outline: "none",
    fontWeight: 700,
  };

  const labelStyle = {
    display: "block",
    marginBottom: "6px",
    fontSize: "11px",
    fontWeight: 600,
    color: "var(--text-secondary)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
  };

  if (loading) {
    return (
      <div
        style={{
          padding: "24px",
          background: "transparent",
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
          Cargando configuración base...
        </p>
      </div>
    );
  }

  return (
    <div
      style={{ padding: "24px", background: "transparent", minHeight: "100vh" }}
    >
      <div style={{ marginBottom: "32px" }}>
        <h1
          style={{
            fontFamily: "Sora, sans-serif",
            fontSize: "24px",
            fontWeight: 600,
            color: "var(--text-primary)",
            margin: 0,
          }}
        >
          Parámetros Globales (Chile)
        </h1>
        <p
          style={{
            color: "var(--text-secondary)",
            fontSize: "13px",
            marginTop: "4px",
          }}
        >
          Variables maestras usadas por el motor de RRHH y Finanzas.
        </p>
      </div>

      <div style={{ maxWidth: "800px" }}>
        <form
          onSubmit={handleSave}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "12px",
            padding: "32px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "24px",
            }}
          >
            <Calculator size={20} color="var(--primary)" />
            <h2
              style={{
                fontSize: "16px",
                fontWeight: 600,
                color: "var(--text-primary)",
                margin: 0,
              }}
            >
              Indicadores Económicos
            </h2>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              background: "var(--bg-base)",
              border: "1px solid var(--border-default)",
              borderRadius: "8px",
              padding: "10px 14px",
              marginBottom: "24px",
              fontSize: "12px",
              color: "var(--text-secondary)",
            }}
          >
            <RefreshCw size={14} color="var(--text-muted)" />
            {cargandoIndicador
              ? "Actualizando UF y UTM..."
              : indicadorHoy
                ? `UF y UTM se actualizan solas todos los días (fuente: ${indicadorHoy.fuente}). Ya no hace falta escribirlas a mano.`
                : "No se pudo cargar el valor del día — se sigue usando el último valor histórico guardado en los cálculos."}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "24px",
              marginBottom: "32px",
            }}
          >
            <div>
              <label style={labelStyle}>Valor UF hoy (CLP)</label>
              <div
                style={{
                  ...inputStyle,
                  display: "flex",
                  alignItems: "center",
                  opacity: 0.85,
                }}
              >
                {indicadorHoy ? indicadorHoy.uf.toLocaleString("es-CL") : "—"}
              </div>
              <p
                style={{
                  fontSize: "11px",
                  color: "var(--text-muted)",
                  marginTop: "4px",
                }}
              >
                Automático (mindicador.cl / Banco Central) · tope imponible 90
                UF
              </p>
            </div>
            <div>
              <label style={labelStyle}>Valor UTM del mes (CLP)</label>
              <div
                style={{
                  ...inputStyle,
                  display: "flex",
                  alignItems: "center",
                  opacity: 0.85,
                }}
              >
                {indicadorHoy ? indicadorHoy.utm.toLocaleString("es-CL") : "—"}
              </div>
              <p
                style={{
                  fontSize: "11px",
                  color: "var(--text-muted)",
                  marginTop: "4px",
                }}
              >
                Automático · usado para el impuesto único (Art. 43 LIR)
              </p>
            </div>
            <div>
              <label style={labelStyle}>Sueldo Mínimo Nacional (CLP)</label>
              <input
                type="number"
                name="sueldoMinimo"
                value={paramData.sueldoMinimo}
                onChange={handleChange}
                style={inputStyle}
                required
              />
              <p
                style={{
                  fontSize: "11px",
                  color: "var(--text-muted)",
                  marginTop: "4px",
                }}
              >
                Determina gratificación legal (4.75)
              </p>
            </div>
            <div>
              <label style={labelStyle}>IVA (%)</label>
              <input
                type="number"
                name="iva"
                value={paramData.iva}
                onChange={handleChange}
                style={inputStyle}
                required
                step="0.1"
              />
            </div>
          </div>

          <hr
            style={{
              border: 0,
              borderTop: "1px solid var(--border-subtle)",
              margin: "32px 0",
            }}
          />

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "24px",
            }}
          >
            <Settings2 size={20} color="#e74c3c" />
            <h2
              style={{
                fontSize: "16px",
                fontWeight: 600,
                color: "var(--text-primary)",
                margin: 0,
              }}
            >
              Tasas Legales (RRHH)
            </h2>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "24px",
              marginBottom: "32px",
            }}
          >
            <div>
              <label style={labelStyle}>Tasa Mutual Básica (%)</label>
              <input
                type="number"
                name="mutualBase"
                value={paramData.mutualBase}
                onChange={handleChange}
                style={inputStyle}
                required
                step="0.01"
              />
              <p
                style={{
                  fontSize: "11px",
                  color: "var(--text-muted)",
                  marginTop: "4px",
                }}
              >
                Ley 16.744
              </p>
            </div>
            <div>
              <label style={labelStyle}>Tasa SIS (%)</label>
              <input
                type="number"
                name="sis"
                value={paramData.sis}
                onChange={handleChange}
                style={inputStyle}
                required
                step="0.01"
              />
              <p
                style={{
                  fontSize: "11px",
                  color: "var(--text-muted)",
                  marginTop: "4px",
                }}
              >
                Cargo Empleador
              </p>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              type="submit"
              disabled={saving}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                background: "var(--primary)",
                color: "#ffffff",
                border: "none",
                borderRadius: "6px",
                padding: "10px 20px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: saving ? "not-allowed" : "pointer",
                opacity: saving ? 0.7 : 1,
              }}
            >
              <Save size={16} />
              {saving ? "Guardando cambios..." : "Guardar Parámetros"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
