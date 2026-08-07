"use client";

/**
 * VerificacionCondensacion — Riesgo de condensación intersticial
 *
 * ── Por qué existe (07-ago-2026) ──────────────────────────────────────────────
 * La actualización de la Reglamentación Térmica (modifica el art. 4.1.10 de la
 * OGUC, publicada el 27-may-2024 y VIGENTE desde el 28-nov-2025) incorporó por
 * primera vez exigencias explícitas de prevención de condensación en la
 * envolvente, junto con puertas exteriores, sobrecimientos, hermeticidad y
 * ventilación.
 *
 * El motor `lib/engines/condensation.ts` ya implementaba esa verificación
 * completa (método de Glaser con fórmula de Magnus, NCh 1973:2014 / NCh
 * 853:2021) — 250 líneas con biblioteca de materiales incluida — pero NINGÚN
 * componente lo importaba: era trabajo de ingeniería real que no llegaba nunca
 * al usuario. Este componente lo conecta a las capas que el proyectista ya
 * definió en la Memoria Térmica.
 *
 * ── Sobre el factor `mu` ──────────────────────────────────────────────────────
 * `CapaHomogenea` (lib/domain/thermal/types.ts) sólo guarda espesor y lambda,
 * porque el cálculo de transmitancia no necesita más. La condensación sí
 * requiere `mu` (resistencia a la difusión de vapor), así que se resuelve por
 * nombre contra `MATERIALES_CONDENSA`. Cuando una capa no calza con ningún
 * material conocido, NO se inventa un valor: se informa al usuario cuáles
 * quedaron sin resolver y se usa mu=1 (el caso más permisivo, que nunca
 * fabrica un riesgo inexistente). Un falso "todo OK" silencioso sería peor que
 * una advertencia visible.
 */

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Droplets, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import {
  calcularCondensacion,
  MATERIALES_CONDENSA,
  type MaterialLayerC,
} from "@/lib/engines/condensation";
import type { CapaHomogenea, TipoElemento } from "@/lib/domain/thermal/types";

/** Normaliza para comparar nombres sin depender de tildes ni mayúsculas. */
function normalizar(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

/**
 * Busca el `mu` del material por nombre. Primero exacto, luego por inclusión
 * (para que "EPS 50mm" calce con "EPS (Poliestireno exp.)").
 * Devuelve null cuando no hay match — el llamador decide qué hacer.
 */
function buscarMu(nombreCapa: string): number | null {
  const n = normalizar(nombreCapa);
  if (!n) return null;

  const exacto = MATERIALES_CONDENSA.find((m) => normalizar(m.nombre) === n);
  if (exacto) return exacto.mu;

  const parcial = MATERIALES_CONDENSA.find((m) => {
    const mn = normalizar(m.nombre);
    // Compara contra la primera palabra significativa del material
    // ("EPS (Poliestireno exp.)" → "eps").
    const clave = mn.split(/[\s(/]/)[0];
    return clave.length >= 3 && (n.includes(clave) || mn.includes(n));
  });
  return parcial ? parcial.mu : null;
}

interface Props {
  capas: CapaHomogenea[];
  tipo: TipoElemento;
  /** Temperatura exterior de diseño de la zona térmica del proyecto (°C). */
  tExteriorDefault?: number;
}

export default function VerificacionCondensacion({
  capas,
  tipo,
  tExteriorDefault = 5,
}: Props) {
  const [tInterior, setTInterior] = useState(20);
  const [tExterior, setTExterior] = useState(tExteriorDefault);
  const [hrInterior, setHrInterior] = useState(65);

  // El motor sólo modela muro/techo/piso. VENTANA no aplica.
  const tipoMotor: "muro" | "techo" | "piso" | null =
    tipo === "MURO"
      ? "muro"
      : tipo === "TECHO"
        ? "techo"
        : tipo === "PISO"
          ? "piso"
          : null;

  const { resultado, sinResolver } = useMemo(() => {
    if (!tipoMotor) return { resultado: null, sinResolver: [] as string[] };

    const validas = capas.filter(
      (c) => c.espesormM > 0 && c.lambdaWmK > 0,
    );
    if (validas.length === 0)
      return { resultado: null, sinResolver: [] as string[] };

    const noResueltas: string[] = [];
    const layers: MaterialLayerC[] = validas.map((c) => {
      const mu = buscarMu(c.nombre);
      if (mu === null) noResueltas.push(c.nombre || "(sin nombre)");
      return {
        id: c.id,
        nombre: c.nombre,
        espesorM: c.espesormM,
        lambda: c.lambdaWmK,
        mu: mu ?? 1,
      };
    });

    return {
      resultado: calcularCondensacion(
        layers,
        tipoMotor,
        tInterior,
        tExterior,
        hrInterior / 100,
        0.8,
      ),
      sinResolver: noResueltas,
    };
  }, [capas, tipoMotor, tInterior, tExterior, hrInterior]);

  if (!tipoMotor || !resultado) return null;

  const riesgo = resultado.hasCondensationRisk;

  const inputStyle: React.CSSProperties = {
    width: 52,
    padding: "3px 6px",
    fontSize: 10.5,
    fontFamily: "var(--font-mono, monospace)",
    background: "var(--bg-base)",
    color: "var(--text-primary)",
    border: "1px solid var(--border-default)",
    borderRadius: 4,
  };

  const labelStyle: React.CSSProperties = {
    fontSize: 9.5,
    color: "var(--text-muted)",
    display: "block",
    marginBottom: 2,
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.175 }}
      style={{
        marginTop: 10,
        border: `1px solid ${riesgo ? "var(--danger, #D64545)" : "var(--border-default)"}`,
        borderRadius: 8,
        background: "var(--bg-elevated)",
        overflow: "hidden",
      }}
    >
      {/* Cabecera */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "8px 12px",
          borderBottom: "1px solid var(--border-subtle)",
          background: "var(--bg-surface)",
        }}
      >
        <Droplets size={13} style={{ color: "var(--primary)" }} />
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            color: "var(--text-primary)",
          }}
        >
          Condensación intersticial
        </span>
        <span
          style={{
            fontSize: 9,
            color: "var(--text-muted)",
            letterSpacing: "0.04em",
          }}
        >
          NCh 1973 · Art. 4.1.10 OGUC
        </span>
      </div>

      {/* Condiciones de cálculo */}
      <div
        style={{
          display: "flex",
          gap: 14,
          padding: "10px 12px",
          flexWrap: "wrap",
          alignItems: "flex-end",
        }}
      >
        <div>
          <label style={labelStyle}>T° interior (°C)</label>
          <input
            type="number"
            value={tInterior}
            onChange={(e) => setTInterior(Number(e.target.value))}
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>T° exterior (°C)</label>
          <input
            type="number"
            value={tExterior}
            onChange={(e) => setTExterior(Number(e.target.value))}
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>HR interior (%)</label>
          <input
            type="number"
            value={hrInterior}
            onChange={(e) => setHrInterior(Number(e.target.value))}
            style={inputStyle}
          />
        </div>
        <div style={{ marginLeft: "auto", textAlign: "right" }}>
          <label style={labelStyle}>U del complejo</label>
          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              fontFamily: "var(--font-mono, monospace)",
              color: "var(--text-primary)",
            }}
          >
            {resultado.uValue.toFixed(3)}{" "}
            <span style={{ fontSize: 9, fontWeight: 400 }}>W/m²K</span>
          </span>
        </div>
      </div>

      {/* Veredicto */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 8,
          padding: "10px 12px",
          borderTop: "1px solid var(--border-subtle)",
          background: riesgo
            ? "color-mix(in srgb, var(--danger, #D64545) 8%, transparent)"
            : "color-mix(in srgb, var(--success, #2E9E6B) 8%, transparent)",
        }}
      >
        {riesgo ? (
          <AlertTriangle
            size={14}
            style={{ color: "var(--danger, #D64545)", flexShrink: 0, marginTop: 1 }}
          />
        ) : (
          <CheckCircle2
            size={14}
            style={{ color: "var(--success, #2E9E6B)", flexShrink: 0, marginTop: 1 }}
          />
        )}
        <div>
          <div
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: "var(--text-primary)",
            }}
          >
            {riesgo
              ? "Riesgo de condensación detectado"
              : "Sin riesgo de condensación"}
          </div>
          {riesgo && resultado.criticalLayerName && (
            <div style={{ fontSize: 10, color: "var(--text-secondary)", marginTop: 2 }}>
              Capa crítica: <strong>{resultado.criticalLayerName}</strong>
              {resultado.requiresVaporBarrier && (
                <> · Requiere <strong>barrera de vapor</strong> por el lado cálido</>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Advertencias del motor */}
      {resultado.warnings.length > 0 && (
        <div
          style={{
            padding: "8px 12px",
            borderTop: "1px solid var(--border-subtle)",
          }}
        >
          {resultado.warnings.map((w, i) => (
            <div
              key={i}
              style={{
                fontSize: 9.5,
                color: "var(--text-secondary)",
                lineHeight: 1.5,
              }}
            >
              • {w}
            </div>
          ))}
        </div>
      )}

      {/* Transparencia: capas cuyo mu no se pudo determinar */}
      {sinResolver.length > 0 && (
        <div
          style={{
            display: "flex",
            gap: 7,
            padding: "8px 12px",
            borderTop: "1px solid var(--border-subtle)",
            background: "var(--bg-surface)",
          }}
        >
          <Info
            size={12}
            style={{ color: "var(--text-muted)", flexShrink: 0, marginTop: 1 }}
          />
          <span
            style={{
              fontSize: 9.5,
              color: "var(--text-muted)",
              lineHeight: 1.5,
            }}
          >
            Sin resistencia al vapor (μ) conocida para:{" "}
            <strong style={{ color: "var(--text-secondary)" }}>
              {sinResolver.join(", ")}
            </strong>
            . Se asumió μ=1 (permeable), el supuesto más permisivo — el riesgo
            real puede ser mayor. Renombra la capa según la biblioteca
            (ej. «EPS», «Lana de Vidrio», «Volcanita») para un cálculo exacto.
          </span>
        </div>
      )}
    </motion.div>
  );
}
