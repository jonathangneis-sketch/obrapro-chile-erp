"use client";

/**
 * ObraPro Chile — Estado honesto para módulos sin backend real todavía.
 *
 * Reemplaza el patrón de "maqueta con datos falsos + botones sin onClick"
 * encontrado en la auditoría de ago-2026 (Calidad, Documentación, Parte
 * Diario, Estructural/Matricial, BIM). En vez de simular funcionalidad,
 * declara explícitamente qué existe y qué falta — mismo criterio que ya
 * se usó en `configuracion/integraciones` para SII/Previred ("nunca se
 * simula un 'conectado' falso").
 */

import React from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ChevronLeft } from "lucide-react";

interface EstadoNoDisponibleProps {
  icon: LucideIcon;
  titulo: string;
  descripcion: string;
  /** Qué ya existe/está construido, para no dar la impresión de que no hay nada hecho. */
  yaExiste?: string[];
  backHref: string;
  backLabel?: string;
}

export function EstadoNoDisponible({
  icon: Icon,
  titulo,
  descripcion,
  yaExiste,
  backHref,
  backLabel = "Volver",
}: EstadoNoDisponibleProps) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        background: "var(--bg-base)",
      }}
    >
      <div
        style={{
          borderBottom: "1px solid var(--border-default)",
          padding: "16px 24px",
          display: "flex",
          alignItems: "center",
          gap: "16px",
          background: "var(--bg-surface)",
          flexShrink: 0,
        }}
      >
        <Link
          href={backHref}
          style={{
            padding: 8,
            borderRadius: 8,
            color: "var(--text-secondary)",
            display: "flex",
          }}
        >
          <ChevronLeft size={18} />
        </Link>
        <div>
          <div
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: "var(--text-primary)",
            }}
          >
            {titulo}
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
            {backLabel}
          </div>
        </div>
      </div>

      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 32,
        }}
      >
        <div style={{ maxWidth: 440, textAlign: "center" }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: "50%",
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-default)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 20px",
              color: "var(--text-muted)",
            }}
          >
            <Icon size={28} />
          </div>
          <h2
            style={{
              fontSize: 16,
              fontWeight: 800,
              color: "var(--text-primary)",
              marginBottom: 8,
            }}
          >
            {titulo} — aún no disponible
          </h2>
          <p
            style={{
              fontSize: 13,
              color: "var(--text-secondary)",
              lineHeight: 1.6,
              marginBottom: yaExiste?.length ? 20 : 0,
            }}
          >
            {descripcion}
          </p>
          {yaExiste && yaExiste.length > 0 && (
            <div
              style={{
                textAlign: "left",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-subtle)",
                borderRadius: 10,
                padding: "12px 16px",
                fontSize: 11.5,
                color: "var(--text-muted)",
              }}
            >
              <div
                style={{
                  fontWeight: 700,
                  color: "var(--text-secondary)",
                  marginBottom: 6,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  fontSize: 10,
                }}
              >
                Ya construido
              </div>
              <ul style={{ margin: 0, paddingLeft: 16, display: "flex", flexDirection: "column", gap: 4 }}>
                {yaExiste.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
