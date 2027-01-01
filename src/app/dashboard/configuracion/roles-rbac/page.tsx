"use client";

/**
 * Matriz de permisos por rol — REFERENCIA, no administración.
 *
 * ── Por qué esta pantalla NO administra roles (2026-08-15) ──────────────────
 * Antes esto era un folleto: 10 tarjetas con un array `ROLES` escrito a mano,
 * cero `useState`, cero `onClick`, cero repositorio. Vivía bajo /configuración
 * con el título "Roles y Permisos", así que parecía la pantalla donde se
 * administran los roles — y no administraba nada. Peor: su lista de módulos
 * por rol estaba escrita a mano y ya no coincidía con el mapa que la app
 * realmente aplica (`PERMISSIONS`), así que además de inerte, mentía.
 *
 * Se decidió dejarla como REFERENCIA en vez de hacerla funcional porque la
 * asignación de roles a personas YA existe y funciona en
 * `/dashboard/configuracion/equipo` (invitaciones con rol, remoción de
 * miembros, ambas contra rutas server-side). Duplicar ese flujo aquí crearía
 * dos lugares que escriben la misma membresía — exactamente el problema que
 * DATA_MODEL.md prohíbe ("un solo hogar por entidad").
 *
 * Lo que sí se corrigió: la matriz ahora se DERIVA de `PERMISSIONS`
 * (`src/lib/domain/rbac/permissions.ts`), el mismo mapa que consume
 * `usePermissions()` para mostrar/ocultar módulos. Si alguien cambia el mapa,
 * esta pantalla cambia con él y no puede volver a desincronizarse.
 *
 * ── Las dos capas de rol que existen de verdad ─────────────────────────────
 * 1. Rol de TENANCY (`owner` | `editor` | `lector`) — vive en
 *    `organizaciones/{id}.members`, lo escriben solo /api/org/invite y
 *    /api/org/join, y es el que aplican las Firestore Rules.
 * 2. Rol de APLICACIÓN (`RolObrasPro`) — vive en `usuarios/{uid}.rolAplicacion`
 *    y controla qué módulos ve la UI.
 * `/api/auth/claims` valida el segundo contra un TECHO impuesto por el primero:
 * un `editor` jamás obtiene SUPER_ADMIN aunque edite su propio documento. Ese
 * techo se documenta abajo tal como está en la route, para que nadie diseñe una
 * UI que ofrezca roles que el backend va a rechazar.
 */

import React from "react";
import Link from "next/link";
import { PERMISSIONS } from "@/lib/domain/rbac/permissions";
import type { RolObrasPro } from "@/types/core";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import {
  ShieldCheck,
  Crown,
  Users,
  Eye,
  Briefcase,
  Package,
  HardHat,
  UserCheck,
  Calculator,
  Wrench,
  Check,
  Minus,
  ArrowRight,
  BookOpen,
} from "lucide-react";

type NivelAcceso = "total" | "lectura" | "ninguno";

interface RolDef {
  id: RolObrasPro;
  nombre: string;
  descripcion: string;
  icon: React.ElementType;
  color: string;
}

/**
 * Los 11 valores del enum `RolObrasPro` (`src/types/core.ts`). La lista
 * anterior omitía SUBCONTRATISTA, que sí existe y sí se puede invitar.
 */
const ROLES: RolDef[] = [
  {
    id: "SUPER_ADMIN",
    nombre: "Super Administrador",
    descripcion: "Dueño de la cuenta. Acceso a todos los módulos.",
    icon: Crown,
    color: "var(--primary)",
  },
  {
    id: "ADMIN",
    nombre: "Administrador",
    descripcion: "Administra la empresa y puede invitar miembros.",
    icon: ShieldCheck,
    color: "var(--text-primary)",
  },
  {
    id: "GERENTE_PROYECTO",
    nombre: "Gerente de Proyecto",
    descripcion: "Gestiona sus proyectos, el pipeline comercial y su costo.",
    icon: Briefcase,
    color: "var(--primary)",
  },
  {
    id: "JEFE_TERRENO",
    nombre: "Jefe de Terreno",
    descripcion: "Operación en obra: avance, activos y control diario.",
    icon: HardHat,
    color: "var(--status-warning)",
  },
  {
    id: "PRESUPUESTADOR",
    nombre: "Presupuestador",
    descripcion: "APU, itemizados y cubicaciones.",
    icon: Calculator,
    color: "var(--status-success)",
  },
  {
    id: "RRHH",
    nombre: "Recursos Humanos",
    descripcion: "Personal, liquidaciones, asistencia y documentos laborales.",
    icon: Users,
    color: "var(--status-info)",
  },
  {
    id: "CONTADOR",
    nombre: "Contador",
    descripcion: "Finanzas, facturación, F29 y costos.",
    icon: BookOpen,
    color: "var(--accent)",
  },
  {
    id: "BODEGUERO",
    nombre: "Bodeguero",
    descripcion: "Inventario, órdenes de compra y control de materiales.",
    icon: Package,
    color: "var(--status-warning)",
  },
  {
    id: "ITO",
    nombre: "Inspector Técnico de Obra",
    descripcion: "Revisa la obra y su documentación. Nunca escribe.",
    icon: Eye,
    color: "var(--text-secondary)",
  },
  {
    id: "CLIENTE",
    nombre: "Cliente",
    descripcion: "Mandante. Aún sin pantallas propias: el portal externo para clientes no existe todavía.",
    icon: UserCheck,
    color: "var(--text-muted)",
  },
  {
    id: "SUBCONTRATISTA",
    nombre: "Subcontratista",
    descripcion: "Aún sin pantallas propias: el portal para subcontratistas no existe todavía.",
    icon: Wrench,
    color: "var(--accent)",
  },
];

/** Etiquetas legibles de las claves del mapa `PERMISSIONS`. */
const MODULO_LABEL: Record<string, string> = {
  empresa: "Empresa",
  crm: "CRM",
  legal: "Legal",
  proyectos: "Proyectos",
  control_obra: "Control de Obra",
  rrhh: "RRHH",
  finanzas: "Finanzas",
  abastecimiento: "Abastec.",
  activos: "Activos",
  ia: "Asistente IA",
  configuracion: "Configuración",
};

/** Orden de columnas estable (el orden de `Object.keys` no está garantizado). */
const MODULOS = [
  "empresa",
  "crm",
  "legal",
  "proyectos",
  "control_obra",
  "rrhh",
  "finanzas",
  "abastecimiento",
  "activos",
  "ia",
  "configuracion",
];

/**
 * Roles que la aplicación trata como solo-lectura pase lo que pase.
 * Espejo exacto de `canWrite()` en `src/hooks/usePermissions.ts`.
 */
const ROLES_SOLO_LECTURA: ReadonlySet<string> = new Set(["ITO", "CLIENTE"]);

/**
 * Techo de privilegio por rol de tenancy.
 * Espejo exacto de `ROLES_PERMITIDOS_POR_TENANCY` en
 * `src/app/api/auth/claims/route.ts`. Si allá cambia, acá debe cambiar.
 */
const TENANCY_DE_ROL: Record<RolObrasPro, "owner" | "editor" | "lector"> = {
  SUPER_ADMIN: "owner",
  ADMIN: "editor",
  GERENTE_PROYECTO: "editor",
  JEFE_TERRENO: "editor",
  PRESUPUESTADOR: "editor",
  RRHH: "editor",
  CONTADOR: "editor",
  BODEGUERO: "editor",
  ITO: "lector",
  CLIENTE: "lector",
  SUBCONTRATISTA: "lector",
};

const TENANCY_LABEL: Record<"owner" | "editor" | "lector", string> = {
  owner: "Solo el dueño de la cuenta",
  editor: "Invitable como editor",
  lector: "Invitable como lector",
};

function nivelAcceso(modulo: string, rol: RolObrasPro): NivelAcceso {
  const permitidos = PERMISSIONS[modulo];
  if (!permitidos || !permitidos.includes(rol)) return "ninguno";
  return ROLES_SOLO_LECTURA.has(rol) ? "lectura" : "total";
}

function CeldaAcceso({ nivel }: { nivel: NivelAcceso }) {
  if (nivel === "ninguno") {
    return (
      <span title="Sin acceso" style={{ color: "var(--text-muted)", opacity: 0.5 }}>
        <Minus size={13} />
      </span>
    );
  }
  const esLectura = nivel === "lectura";
  return (
    <span
      title={esLectura ? "Solo lectura" : "Lectura y escritura"}
      style={{ color: esLectura ? "var(--text-secondary)" : "var(--primary)" }}
    >
      {esLectura ? <Eye size={13} /> : <Check size={13} />}
    </span>
  );
}

export default function RolesRBACPage() {
  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
      {/* Header — el título NO promete administración */}
      <EncabezadoPagina
        seccion="Configuración"
        icono={ShieldCheck}
        titulo="Matriz de permisos por rol"
        descripcion="Documenta qué ve cada rol. Esta pantalla no asigna roles — la asignación se hace en Equipo."
      >
        <span
          className="mt-4 inline-block font-mono"
          style={{
            fontSize: "var(--tipo-caption)",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            padding: "2px 7px",
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-subtle)",
            color: "var(--text-muted)",
          }}
        >
          Referencia
        </span>
      </EncabezadoPagina>

      {/* Cómo se asigna de verdad */}
      <div
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          borderLeft: "3px solid var(--primary)",
          borderRadius: "8px",
          padding: "12px 16px",
          marginBottom: "20px",
          display: "flex",
          gap: "16px",
          alignItems: "flex-start",
          flexWrap: "wrap",
        }}
      >
        <p
          style={{
            fontSize: "var(--tipo-caption)",
            color: "var(--text-secondary)",
            margin: 0,
            lineHeight: 1.6,
            flex: "1 1 420px",
          }}
        >
          El rol se asigna al <strong>invitar</strong> a la persona en{" "}
          <strong>Equipo</strong>, y se aplica en dos capas: el{" "}
          <strong>rol de tenancy</strong> (<code>owner</code> / <code>editor</code> /{" "}
          <code>lector</code>), que es el que hacen cumplir las reglas de Firestore, y el{" "}
          <strong>rol de aplicación</strong>, que decide qué módulos aparecen. El servidor
          valida el segundo contra un techo impuesto por el primero: un editor nunca puede
          quedar como Super Administrador. Por eso esta pantalla es de consulta y no un
          formulario.
        </p>
        <Link
          href="/dashboard/configuracion/equipo"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            fontSize: "var(--tipo-caption)",
            fontWeight: 600,
            color: "var(--primary)",
            border: "1px solid var(--border-default)",
            borderRadius: "8px",
            padding: "7px 12px",
            textDecoration: "none",
            whiteSpace: "nowrap",
          }}
        >
          Ir a Equipo <ArrowRight size={13} aria-hidden />
        </Link>
      </div>

      {/* Matriz */}
      <div
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "12px",
          overflow: "hidden",
          marginBottom: "20px",
        }}
      >
        <div style={{ overflowX: "auto" }}>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Matriz de permisos por rol">
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "var(--bg-elevated)" }}>
                  <th
                    style={{
                      textAlign: "left",
                      padding: "10px 14px",
                      fontSize: "var(--tipo-caption)",
                      fontWeight: 800,
                      textTransform: "uppercase",
                      letterSpacing: "0.08em",
                      color: "var(--text-muted)",
                      borderBottom: "1px solid var(--border-subtle)",
                      position: "sticky",
                      left: 0,
                      background: "var(--bg-elevated)",
                      minWidth: "min(230px, 50vw)",
                    }}
                  >
                    Rol
                  </th>
                  {MODULOS.map((m) => (
                    <th
                      key={m}
                      style={{
                        padding: "10px 8px",
                        fontSize: "var(--tipo-caption)",
                        fontWeight: 800,
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                        color: "var(--text-muted)",
                        borderBottom: "1px solid var(--border-subtle)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {MODULO_LABEL[m] ?? m}
                    </th>
                  ))}
                  <th
                    style={{
                      padding: "10px 14px",
                      fontSize: "var(--tipo-caption)",
                      fontWeight: 800,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: "var(--text-muted)",
                      borderBottom: "1px solid var(--border-subtle)",
                      whiteSpace: "nowrap",
                      textAlign: "left",
                    }}
                  >
                    Cómo se invita
                  </th>
                </tr>
              </thead>
              <tbody>
                {ROLES.map((rol) => (
                  <tr key={rol.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                    <td
                      style={{
                        padding: "10px 14px",
                        position: "sticky",
                        left: 0,
                        background: "var(--bg-surface)",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <div
                          style={{
                            width: "28px",
                            height: "28px",
                            borderRadius: "7px",
                            background: `color-mix(in srgb, ${rol.color} 12%, transparent)`,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          <rol.icon size={14} color={rol.color} aria-hidden />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: "var(--tipo-caption)",
                              fontWeight: 600,
                              color: "var(--text-primary)",
                            }}
                          >
                            {rol.nombre}
                          </div>
                          <code
                            style={{
                              fontSize: "var(--tipo-caption)",
                              color: rol.color,
                              fontFamily: "ui-monospace, monospace",
                            }}
                          >
                            {rol.id}
                          </code>
                        </div>
                      </div>
                    </td>
                    {MODULOS.map((m) => (
                      <td key={m} style={{ padding: "10px 8px", textAlign: "center" }}>
                        <CeldaAcceso nivel={nivelAcceso(m, rol.id)} />
                      </td>
                    ))}
                    <td
                      style={{
                        padding: "10px 14px",
                        fontSize: "var(--tipo-caption)",
                        color: "var(--text-secondary)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {TENANCY_LABEL[TENANCY_DE_ROL[rol.id]]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Leyenda y advertencias honestas */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))",
          gap: "14px",
        }}
      >
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "10px",
            padding: "14px 16px",
          }}
        >
          <p
            style={{
              fontSize: "var(--tipo-caption)",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              color: "var(--text-muted)",
              margin: "0 0 10px",
            }}
          >
            Leyenda
          </p>
          <ul
            style={{
              margin: 0,
              padding: 0,
              listStyle: "none",
              display: "flex",
              flexDirection: "column",
              gap: "7px",
              fontSize: "var(--tipo-caption)",
              color: "var(--text-secondary)",
            }}
          >
            <li style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Check size={13} color="var(--primary)" aria-hidden /> Acceso de lectura y escritura
            </li>
            <li style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Eye size={13} color="var(--text-secondary)" aria-hidden /> Solo lectura (el rol nunca
              escribe, aunque su tenancy lo permitiera)
            </li>
            <li style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Minus size={13} color="var(--text-muted)" aria-hidden /> El módulo no aparece para ese rol
            </li>
          </ul>
        </div>

        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderLeft: "3px solid var(--accent)",
            borderRadius: "10px",
            padding: "14px 16px",
          }}
        >
          <p
            style={{
              fontSize: "var(--tipo-caption)",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              color: "var(--text-muted)",
              margin: "0 0 10px",
            }}
          >
            Límites conocidos de este mapa
          </p>
          <ul
            style={{
              margin: 0,
              paddingLeft: 16,
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              fontSize: "var(--tipo-caption)",
              color: "var(--text-secondary)",
              lineHeight: 1.5,
            }}
          >
            <li>
              <strong>Cliente</strong> y <strong>Subcontratista</strong> no tienen ningún
              módulo habilitado: el portal externo todavía no existe. Invitarlos hoy da una
              sesión sin módulos visibles.
            </li>
            <li>
              El mapa es por <strong>módulo completo</strong>, no por acción. No distingue,
              por ejemplo, entre ver una liquidación y aprobarla.
            </li>
            <li>
              La restricción &quot;solo su proyecto&quot; o &quot;solo su subcontrato&quot; no
              está implementada en este mapa: hoy el filtro es por módulo, no por registro.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
