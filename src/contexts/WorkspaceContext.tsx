"use client";

/**
 * ObraPro Chile — WorkspaceContext
 *
 * Gestiona la lista de workspaces del usuario (personal + empresas) y
 * el workspace activo. Separado de AuthContext para mantener la SRP.
 *
 * Flujo de switch:
 *  1. El usuario selecciona un workspace en el dropdown.
 *  2. switchWorkspace(orgId) pide el cambio a /api/auth/claims, que verifica la
 *     membresía y guarda la empresa elegida en el perfil.
 *  3. Se recarga en /dashboard y AuthContext parte con la empresa nueva.
 */

import { RegistroEmpresaDocumentos } from "@/components/kernel/RegistroEmpresaDocumentos";
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { cambiarEmpresaActiva } from "@/lib/org/cambiarEmpresaActiva";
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
        const resultado = await cambiarEmpresaActiva(user, orgId);
        if (!resultado.ok) {
          toast.error(resultado.motivo);
          return;
        }
        // Al inicio, no a la misma página: la URL puede ser de una obra de la
        // empresa anterior. La carga completa vacía todo lo que había en memoria.
        window.location.assign("/dashboard");
      } catch (err) {
        console.error("[WorkspaceContext] Error al cambiar workspace:", err);
        toast.error("No se pudo cambiar de empresa. Inténtalo de nuevo.");
      } finally {
        setCargando(false);
      }
    },
    [user, sesion],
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
