/**
 * OBRAPRO CHILE — Servicio de Organizaciones (multi-tenant Fase 1)
 *
 * Responsabilidades:
 *  - Garantizar (idempotente) la organización personal al primer login.
 *  - Resolver la sesión activa { uid, organizationId, rol }.
 *
 * REGLAS:
 *  - Firestore fuente de verdad (`organizaciones/{orgId}`); caché local solo lectura.
 *  - Modo Demo (sin Firebase): organización local efímera — el dashboard
 *    real queda igualmente bloqueado por el proxy (sin token JWT).
 */

import { auth, db, isFirebaseReady } from "@/lib/firebase";
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  collection,
  query,
  where,
  getDocs,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import {
  Organizacion,
  SesionActiva,
  EmpresaDatos,
  orgPersonalId,
} from "@/types/organizacion";
import type { RolObrasPro } from "@/types/core";
import { safeGetItem, safeSetItem } from "@/lib/utils/storage";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";
import { normalizarRut } from "@/lib/rut";

const cacheKey = (uid: string) => `obrapro_org_${uid}`;

function orgPersonal(
  user: Pick<User, "uid" | "displayName" | "isAnonymous">,
): Organizacion {
  return {
    id: orgPersonalId(user.uid),
    tipo: "personal",
    nombre: user.displayName
      ? `${user.displayName} (Personal)`
      : "Mi Espacio Personal",
    members: { [user.uid]: "owner" },
    creadoEn: new Date().toISOString(),
    creadoPor: user.uid,
    ...(user.isAnonymous ? { esInvitado: true } : {}),
  };
}

export const organizacionService = {
  /**
   * Garantiza la organización personal del usuario (idempotente).
   * Se invoca en cada login; solo escribe si el documento no existe.
   */
  async asegurarOrgPersonal(
    user: Pick<User, "uid" | "displayName" | "isAnonymous">,
  ): Promise<SesionActiva> {
    const org = orgPersonal(user);
    const sesion: SesionActiva = {
      uid: user.uid,
      organizationId: org.id,
      rolTenancy: "owner",
      rolAplicacion: "SUPER_ADMIN" as RolObrasPro,
      /** @deprecated usar rolTenancy */ rol: "owner",
    };

    if (!isFirebaseReady || esSesionInvitada(user)) {
      // Modo Demo / Invitado anónimo: organización efímera local (sin Firestore)
      safeSetItem(cacheKey(user.uid), org);
      return sesion;
    }

    try {
      const ref = doc(db, "organizaciones", org.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, { ...org, _ts: serverTimestamp() });
      }
      safeSetItem(cacheKey(user.uid), snap.exists() ? snap.data() : org);
    } catch (error) {
      console.warn(
        "[organizacionService] No se pudo asegurar la organización personal. " +
          "Se continúa con sesión local; el proxy revalidará.",
        error,
      );
    }
    return sesion;
  },

  /**
   * Organización ACTIVA del usuario (Firestore → caché local).
   *
   * Recibe el `organizationId` real (de `sesion.organizationId`, derivado del
   * custom claim), NO el uid. Derivar `org_{uid}` rompía a los miembros
   * invitados, cuya org compartida no coincide con su org personal.
   */
  async obtener(organizationId: string): Promise<Organizacion | null> {
    if (!isFirebaseReady) {
      return safeGetItem<Organizacion | null>(cacheKey(organizationId), null);
    }
    try {
      const snap = await getDoc(doc(db, "organizaciones", organizationId));
      if (!snap.exists()) return null;
      const org = snap.data() as Organizacion;
      safeSetItem(cacheKey(organizationId), org);
      return org;
    } catch {
      return safeGetItem<Organizacion | null>(cacheKey(organizationId), null);
    }
  },

  /**
   * Lista todos los workspaces donde el usuario es miembro.
   * Incluye siempre su org personal al principio.
   */
  async listarWorkspacesDeUsuario(
    uid: string,
    displayName: string | null,
  ): Promise<Organizacion[]> {
    const personalId = orgPersonalId(uid);
    const fallback: Organizacion = {
      id: personalId,
      tipo: "personal",
      nombre: displayName ? `${displayName} (Personal)` : "Mi Espacio Personal",
      members: { [uid]: "owner" },
      creadoEn: new Date().toISOString(),
      creadoPor: uid,
    };

    if (!isFirebaseReady) return [fallback];

    // Camino principal: el servidor lista con Admin SDK. Desde el navegador la
    // consulta por `members.{uid}` la rechazan las reglas (solo dejan leer la
    // organización del claim activo), y el resultado era caer siempre al
    // espacio personal y mostrar «Admin (Personal)» en vez de la empresa.
    try {
      const actual = auth?.currentUser;
      if (actual && actual.uid === uid) {
        const token = await actual.getIdToken();
        const res = await fetch("/api/org/mis-organizaciones", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const cuerpo = (await res.json()) as {
            workspaces?: Array<{
              id: string;
              nombre: string;
              tipo: "personal" | "empresa";
              rut?: string;
              rol: string;
            }>;
          };
          const lista = (cuerpo.workspaces ?? []).map(
            (w): Organizacion => ({
              id: w.id,
              nombre: w.nombre,
              tipo: w.tipo,
              members: { [uid]: w.rol as Organizacion["members"][string] },
              creadoEn: "",
              creadoPor: "",
              ...(w.rut ? { rut: w.rut } : {}),
            }),
          );
          if (lista.length) return lista;
        }
      }
    } catch {
      // Se sigue con la consulta directa (y su respaldo).
    }

    try {
      // Buscar todas las orgs donde el uid es miembro
      const q = query(
        collection(db, "organizaciones"),
        where(`members.${uid}`, "!=", null),
      );
      const snap = await getDocs(q);
      const orgs = snap.docs
        .map((d) => ({ ...(d.data() as Organizacion), id: d.id }))
        .sort((a, b) => {
          // Personal siempre primero
          if (a.id === personalId) return -1;
          if (b.id === personalId) return 1;
          return a.nombre.localeCompare(b.nombre);
        });

      // Si no tiene org personal en Firestore, la agregamos igual
      if (!orgs.find((o) => o.id === personalId)) {
        orgs.unshift(fallback);
      }
      return orgs;
    } catch {
      return [fallback];
    }
  },

  /**
   * Crea un nuevo workspace de empresa.
   *
   * 30-dic-2026: antes escribía `organizaciones/{id}` directo desde el navegador
   * con el RUT opcional y sin validar, saltándose la unicidad del RUT
   * (`rut_empresas`) que sí aplica el registro. Ahora pasa por la misma ruta
   * del servidor que el registro (`/api/org/crear`): RUT obligatorio, validado,
   * único y con la prueba gratis. Las reglas de Firestore ya no dejan crear
   * empresas desde el cliente.
   */
  async crearEmpresa(uid: string, datos: EmpresaDatos): Promise<Organizacion> {
    if (!isFirebaseReady) {
      // Modo demo: workspace local efímero (no toca Firestore).
      const id = `empresa_${uid}_${Date.now()}`;
      const local: Organizacion = {
        id,
        tipo: "empresa",
        nombre: datos.nombre,
        members: { [uid]: "owner" },
        creadoEn: new Date().toISOString(),
        creadoPor: uid,
      };
      safeSetItem(cacheKey(id), local);
      return local;
    }
    const rut = normalizarRut(datos.rut);
    if (!rut) {
      throw new Error("Escribe un RUT de empresa válido, con dígito verificador.");
    }
    const usuario = auth?.currentUser;
    if (!usuario || usuario.uid !== uid) {
      throw new Error("Tu sesión no está activa. Vuelve a iniciar sesión.");
    }
    const idToken = await usuario.getIdToken();
    const res = await fetch("/api/org/crear", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ tipoCuenta: "empresa", nombre: datos.razonSocial || datos.nombre, rut }),
    });
    const cuerpo = (await res.json().catch(() => ({}))) as { error?: string; organizationId?: string };
    if (!res.ok || !cuerpo.organizationId) {
      throw new Error(cuerpo.error ?? "No se pudo crear la empresa. Inténtalo de nuevo.");
    }
    const org: Organizacion = {
      id: cuerpo.organizationId,
      tipo: "empresa",
      nombre: datos.nombre,
      members: { [uid]: "owner" },
      creadoEn: new Date().toISOString(),
      creadoPor: uid,
      rut,
      ...(datos.razonSocial ? { razonSocial: datos.razonSocial } : {}),
      ...(datos.giro ? { giro: datos.giro } : {}),
    };
    safeSetItem(cacheKey(org.id), org);
    return org;
  },
};
