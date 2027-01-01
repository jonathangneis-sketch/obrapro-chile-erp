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
 * nombre desde el catálogo térmico compartido. Si una capa no calza, se informa
 * y el resultado intersticial se etiqueta "verificar"; μ=1 solo permite
 * mostrar una estimación, no declarar que el elemento está libre de riesgo.
 */

import { useId, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Droplets, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import {
  calcularCondensacion,
  calcularCondensacionSuperficial,
  MATERIALES_CONDENSA,
  type MaterialLayerC,
} from "@/lib/engines/condensation";
import type { CapaHomogenea, TipoElemento } from "@/lib/domain/thermal/types";

/** Normaliza para comparar nombres sin depender de tildes ni mayúsculas. */
function normalizar(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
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
  const idBase = useId();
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

  const { resultado, superficial, sinResolver } = useMemo(() => {
    const vacio = {
      resultado: null,
      superficial: null,
      sinResolver: [] as string[],
    };
    if (!tipoMotor) return vacio;

    const validas = capas.filter((c) => c.espesormM > 0 && c.lambdaWmK > 0);
    if (validas.length === 0) return vacio;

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

    const intersticial = calcularCondensacion(
      layers,
      tipoMotor,
      tInterior,
      tExterior,
      hrInterior / 100,
      0.8,
    );

    return {
      resultado: intersticial,
      // Condensación superficial (fRsi, ISO 13788): es la exigencia que
      // previene el MOHO, y se calcula sobre el U que acaba de dar el Glaser.
      superficial: calcularCondensacionSuperficial(
        intersticial.uValue,
        tipoMotor,
        tInterior,
        tExterior,
        hrInterior / 100,
      ),
      sinResolver: noResueltas,
    };
  }, [capas, tipoMotor, tInterior, tExterior, hrInterior]);

  if (!tipoMotor || !resultado) return null;

  const riesgo = resultado.hasCondensationRisk;
  const faltanMu = sinResolver.length > 0;

  const inputStyle: React.CSSProperties = {
    width: 52,
    minHeight: 24, // mínimo táctil (auditoría responsive)
    padding: "3.0px 8px",
    fontSize: "var(--tipo-caption)",
    fontFamily: "var(--font-mono, monospace)",
    background: "var(--bg-base)",
    color: "var(--text-primary)",
    border: "1px solid var(--border-default)",
    borderRadius: 4,
  };

  const labelStyle: React.CSSProperties = {
    fontSize: "var(--tipo-caption)",
    color: "var(--text-muted)",
    display: "block",
    marginBottom: 2.0,
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.175 }}
      style={{
        marginTop: 8,
        border: `1px solid ${riesgo ? "var(--status-error)" : faltanMu ? "var(--status-warning)" : "var(--border-default)"}`,
        borderRadius: 8,
        background: "var(--bg-elevated)",
        overflow: "hidden",
      }}
    >
      {/* Cabecera */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 8,
          padding: "8px 16px",
          borderBottom: "1px solid var(--border-subtle)",
          background: "var(--bg-surface)",
        }}
      >
        <Droplets
          size={13}
          style={{ color: "var(--primary)", flexShrink: 0 }}
        />
        <span
          style={{
            fontSize: "var(--tipo-caption)",
            fontWeight: 600,
            color: "var(--text-primary)",
          }}
        >
          Condensación superficial e intersticial
        </span>
        <span
          style={{
            fontSize: "var(--tipo-caption)",
            color: "var(--text-muted)",
            letterSpacing: "0.04em",
          }}
        >
          NCh 1973 · ISO 13788 · Art. 4.1.10 OGUC
        </span>
      </div>

      {/* Condiciones de cálculo */}
      <div
        style={{
          display: "flex",
          gap: 16,
          padding: "8px 16px",
          flexWrap: "wrap",
          alignItems: "flex-end",
        }}
      >
        <div>
          <label htmlFor={`${idBase}-t-interior`} style={labelStyle}>T° interior (°C)</label>
          <input
            id={`${idBase}-t-interior`}
            type="number"
            value={tInterior}
            onChange={(e) => setTInterior(Number(e.target.value))}
            style={inputStyle}
          />
        </div>
        <div>
          <label htmlFor={`${idBase}-t-exterior`} style={labelStyle}>T° exterior (°C)</label>
          <input
            id={`${idBase}-t-exterior`}
            type="number"
            value={tExterior}
            onChange={(e) => setTExterior(Number(e.target.value))}
            style={inputStyle}
          />
        </div>
        <div>
          <label htmlFor={`${idBase}-hr-interior`} style={labelStyle}>HR interior (%)</label>
          <input
            id={`${idBase}-hr-interior`}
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
              fontSize: "var(--tipo-caption)",
              fontWeight: 700,
              fontFamily: "var(--font-mono, monospace)",
              color: "var(--text-primary)",
            }}
          >
            {resultado.uValue.toFixed(3)}{" "}
            <span style={{ fontSize: "var(--tipo-caption)", fontWeight: 400 }}>W/m²K</span>
          </span>
        </div>
      </div>

      {/* Veredicto */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 8,
          padding: "8px 16px",
          borderTop: "1px solid var(--border-subtle)",
          background: riesgo
            ? "color-mix(in srgb, var(--status-error) 8%, transparent)"
            : faltanMu
              ? "color-mix(in srgb, var(--status-warning) 8%, transparent)"
              : "color-mix(in srgb, var(--status-success) 8%, transparent)",
        }}
      >
        {riesgo ? (
          <AlertTriangle
            size={14}
            style={{
              color: "var(--status-error)",
              flexShrink: 0,
              marginTop: 1.0,
            }}
          />
        ) : faltanMu ? (
          <Info
            size={14}
            style={{
              color: "var(--status-warning)",
              flexShrink: 0,
              marginTop: 1.0,
            }}
          />
        ) : (
          <CheckCircle2
            size={14}
            style={{
              color: "var(--status-success)",
              flexShrink: 0,
              marginTop: 1.0,
            }}
          />
        )}
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: "var(--tipo-caption)",
              fontWeight: 600,
              color: "var(--text-primary)",
            }}
          >
            {riesgo
              ? faltanMu
                ? "Riesgo detectado · parámetros por verificar"
                : "Riesgo de condensación detectado"
              : faltanMu
                ? "Verificar · falta μ de una o más capas"
                : "Sin riesgo detectado en esta estimación"}
          </div>
          {riesgo && resultado.criticalLayerName && (
            <div
              style={{
                fontSize: "var(--tipo-caption)",
                color: "var(--text-secondary)",
                marginTop: 2.0,
              }}
            >
              Capa crítica: <strong>{resultado.criticalLayerName}</strong>
              {resultado.requiresVaporBarrier && (
                <>
                  {" "}
                  · Requiere <strong>barrera de vapor</strong> por el lado
                  cálido
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Condensación SUPERFICIAL (fRsi) — la exigencia contra el moho */}
      {superficial && (
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 8,
            padding: "8px 16px",
            borderTop: "1px solid var(--border-subtle)",
            background: superficial.cumple
              ? "transparent"
              : "color-mix(in srgb, var(--status-warning) 8%, transparent)",
          }}
        >
          {superficial.cumple ? (
            <CheckCircle2
              size={14}
              style={{
                color: "var(--status-success)",
                flexShrink: 0,
                marginTop: 1.0,
              }}
            />
          ) : (
            <AlertTriangle
              size={14}
              style={{
                color: "var(--status-warning)",
                flexShrink: 0,
                marginTop: 1.0,
              }}
            />
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: "var(--tipo-caption)",
                fontWeight: 600,
                color: "var(--text-primary)",
              }}
            >
              {superficial.cumple
                ? "Sin riesgo de moho superficial"
                : "Riesgo de moho en superficie interior"}
              <span
                style={{
                  fontSize: "var(--tipo-caption)",
                  fontWeight: 400,
                  color: "var(--text-muted)",
                  marginLeft: 8,
                }}
              >
                paño plano · ISO 13788
              </span>
            </div>
            <div
              style={{
                fontSize: "var(--tipo-caption)",
                color: "var(--text-secondary)",
                marginTop: 3.0,
                fontFamily: "var(--font-mono, monospace)",
              }}
            >
              fRsi {superficial.fRsi.toFixed(3)}{" "}
              {superficial.cumple ? "≥" : "<"} fRsi,mín{" "}
              {superficial.fRsiMin.toFixed(3)} · superficie{" "}
              {superficial.tSuperficial.toFixed(1)} °C · rocío{" "}
              {superficial.tRocio.toFixed(1)} °C
            </div>
            {!superficial.cumple && (
              <div
                style={{
                  fontSize: "var(--tipo-caption)",
                  color: "var(--text-secondary)",
                  marginTop: 3.0,
                  lineHeight: 1.5,
                }}
              >
                La superficie interior queda a{" "}
                {superficial.tSuperficial.toFixed(1)} °C, bajo los{" "}
                {superficial.tSuperficialMin.toFixed(1)} °C necesarios para no
                superar el 80 % de humedad relativa sobre el paramento — umbral
                a partir del cual prolifera moho. Aumentar aislación o reducir
                la humedad interior.
              </div>
            )}
            <div
              style={{
                fontSize: "var(--tipo-caption)",
                color: "var(--text-muted)",
                marginTop: 4.0,
                lineHeight: 1.5,
              }}
            >
              Verificación del paño plano. La norma exige incluir además los
              puentes térmicos (encuentros, pilares, losas), cuyo fRsi es menor
              y requiere modelación 2D/3D del detalle (ISO 10211) — no incluida
              en este cálculo.
            </div>
          </div>
        </div>
      )}

      {/* Advertencias del motor */}
      {resultado.warnings.length > 0 && (
        <div
          style={{
            padding: "8px 16px",
            borderTop: "1px solid var(--border-subtle)",
          }}
        >
          {resultado.warnings.map((w, i) => (
            <div
              key={i}
              style={{
                fontSize: "var(--tipo-caption)",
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
            gap: 8,
            padding: "8px 16px",
            borderTop: "1px solid var(--border-subtle)",
            background: "var(--bg-surface)",
          }}
        >
          <Info
            size={12}
            style={{ color: "var(--text-muted)", flexShrink: 0, marginTop: 1.0 }}
          />
          <span
            style={{
              fontSize: "var(--tipo-caption)",
              color: "var(--text-muted)",
              lineHeight: 1.5,
            }}
          >
            Sin resistencia al vapor (μ) conocida para:{" "}
            <strong style={{ color: "var(--text-secondary)" }}>
              {sinResolver.join(", ")}
            </strong>
            . La estimación usa μ=1 solo como valor provisional y no confirma
            ausencia de riesgo. Completa μ desde la ficha técnica del producto.
          </span>
        </div>
      )}
    </motion.div>
  );
}
