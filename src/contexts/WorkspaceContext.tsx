"use client";

/**
 * ObraPro Chile — WorkspaceContext
 *
 * Gestiona la lista de workspaces del usuario (personal + empresas) y
 * el workspace activo. Separado de AuthContext para mantener la SRP.
 *
 * Flujo de switch:
 *  1. El usuario selecciona un workspace en el dropdown.
 *  2. switchWorkspace(orgId) actualiza sesion.organizationId vía /api/auth/claims.
 *  3. Todos los módulos que consumen useAuth().sesion.organizationId
 *     cargan automáticamente los datos del nuevo contexto.
 */

import { RegistroEmpresaDocumentos } from "@/components/kernel/RegistroEmpresaDocumentos";
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { useAuth } from "@/contexts/AuthContext";
import { organizacionService } from "@/lib/services/organizacionService";
import type { Organizacion, EmpresaDatos } from "@/types/organizacion";
import { orgPersonalId } from "@/types/organizacion";

interface WorkspaceContextType {
  /** Lista completa de workspaces del usuario (personal primero). */
  workspaces: Organizacion[];
  /** Workspace actualmente seleccionado. */
  workspaceActivo: Organizacion | null;
  /** true mientras se carga la lista o se está cambiando de workspace. */
  cargando: boolean;
  /** Cambia el workspace activo y actualiza la sesión JWT. */
  switchWorkspace: (orgId: string) => Promise<void>;
  /** Crea un nuevo workspace de empresa y lo selecciona. */
  crearEmpresa: (datos: EmpresaDatos) => Promise<Organizacion>;
  /** Recarga la lista de workspaces desde Firestore. */
  recargar: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextType>(
  {} as WorkspaceContextType,
);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { user, sesion } = useAuth();
  const [workspaces, setWorkspaces] = useState<Organizacion[]>([]);
  const [workspaceActivo, setWorkspaceActivo] = useState<Organizacion | null>(
    null,
  );
  const [cargando, setCargando] = useState(false);

  // ── Cargar lista de workspaces cuando cambia el usuario ───────────────────
  const cargarWorkspaces = useCallback(async () => {
    if (!user || user.isAnonymous) {
      // Invitado: solo el workspace personal efímero
      if (sesion) {
        setWorkspaces([
          {
            id: sesion.organizationId,
            tipo: "personal",
            nombre: "Mi Espacio Personal",
            members: { [user?.uid ?? ""]: "owner" },
            creadoEn: new Date().toISOString(),
            creadoPor: user?.uid ?? "",
          },
        ]);
      }
      return;
    }

    setCargando(true);
    try {
      const lista = await organizacionService.listarWorkspacesDeUsuario(
        user.uid,
        user.displayName,
      );
      setWorkspaces(lista);

      // Sincronizar workspaceActivo con la sesión actual
      // Si la lista no trae la organización activa (respaldo sin servidor), se
      // lee directamente: las reglas sí permiten leer la del claim.
      if (
        sesion?.organizationId &&
        !lista.some((w) => w.id === sesion.organizationId)
      ) {
        const activa = await organizacionService.obtener(sesion.organizationId);
        if (activa) lista.unshift({ ...activa, id: sesion.organizationId });
        setWorkspaces([...lista]);
      }
      const activo =
        lista.find((w) => w.id === sesion?.organizationId) ??
        lista.find((w) => w.id === orgPersonalId(user.uid)) ??
        lista[0] ??
        null;
      setWorkspaceActivo(activo);
    } catch (err) {
      console.error("[WorkspaceContext] Error al cargar workspaces:", err);
    } finally {
      setCargando(false);
    }
  }, [user, sesion?.organizationId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void cargarWorkspaces();
  }, [cargarWorkspaces]);

  // ── Switch de workspace ────────────────────────────────────────────────────
  const switchWorkspace = useCallback(
    async (orgId: string) => {
      if (!user || orgId === sesion?.organizationId) return;

      setCargando(true);
      try {
        // Actualizar el custom claim JWT en el servidor
        const idToken = await user.getIdToken();
        if (idToken) {
          const res = await fetch("/api/auth/claims", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken, organizationId: orgId }),
          });
          if (res.ok) {
            // Refrescar el token local con el nuevo claim
            await user.getIdToken(true);
          }
        }

        // Actualizar el workspace activo localmente
        const nuevo = workspaces.find((w) => w.id === orgId) ?? null;
        setWorkspaceActivo(nuevo);

        // Recargar la página para que todos los módulos usen el nuevo contexto
        // (alternativa a propagar globalmente el nuevo organizationId)
        window.location.reload();
      } catch (err) {
        console.error("[WorkspaceContext] Error al cambiar workspace:", err);
      } finally {
        setCargando(false);
      }
    },
    [user, sesion, workspaces],
  );

  // ── Crear empresa ──────────────────────────────────────────────────────────
  const crearEmpresa = useCallback(
    async (datos: EmpresaDatos): Promise<Organizacion> => {
      if (!user) throw new Error("No hay usuario autenticado");

      setCargando(true);
      try {
        const nueva = await organizacionService.crearEmpresa(user.uid, datos);
        setWorkspaces((prev) => [...prev, nueva]);
        // Cambiar automáticamente al nuevo workspace
        await switchWorkspace(nueva.id);
        return nueva;
      } finally {
        setCargando(false);
      }
    },
    [user, switchWorkspace],
  );

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        workspaceActivo,
        cargando,
        switchWorkspace,
        crearEmpresa,
        recargar: cargarWorkspaces,
      }}
    >
      {/* Membrete (logo) de la empresa activa para los PDF del navegador. */}
      <RegistroEmpresaDocumentos />
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextType {
  return useContext(WorkspaceContext);
}
