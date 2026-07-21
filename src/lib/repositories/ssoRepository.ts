/**
 * SSO Repository — Capa de acceso a Firestore para datos de Prevención de Riesgos
 * Colecciones: proyectos/{id}/sso_accidentes, proyectos/{id}/sso_iper
 *
 * ObraPro Chile v2.0
 */

import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { AccidenteRegistro, IPERItem } from "@/lib/engines/sso";

// ── Tipos Firestore ───────────────────────────────────────────────────────────

type AccidenteFirestore = Omit<AccidenteRegistro, "id"> & {
  creadoEn: Timestamp;
  proyectoId: string;
};

type IPERFirestore = Omit<IPERItem, "id"> & {
  creadoEn: Timestamp;
  proyectoId: string;
};

// ── Accidentes ────────────────────────────────────────────────────────────────

function colAccidentes(proyectoId: string) {
  return collection(db, "proyectos", proyectoId, "sso_accidentes");
}

function colIPER(proyectoId: string) {
  return collection(db, "proyectos", proyectoId, "sso_iper");
}

export const ssoRepository = {
  // ── Accidentes ──────────────────────────────────────────────────────────────

  async getAccidentes(proyectoId: string): Promise<AccidenteRegistro[]> {
    const q = query(colAccidentes(proyectoId), orderBy("fecha", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as AccidenteFirestore),
    }));
  },

  async getAccidentesPorPeriodo(
    proyectoId: string,
    desde: string,
    hasta: string,
  ): Promise<AccidenteRegistro[]> {
    const q = query(
      colAccidentes(proyectoId),
      where("fecha", ">=", desde),
      where("fecha", "<=", hasta),
      orderBy("fecha", "desc"),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as AccidenteFirestore),
    }));
  },

  async addAccidente(
    proyectoId: string,
    data: Omit<AccidenteRegistro, "id">,
  ): Promise<string> {
    const ref = await addDoc(colAccidentes(proyectoId), {
      ...data,
      proyectoId,
      creadoEn: Timestamp.now(),
    } satisfies AccidenteFirestore);
    return ref.id;
  },

  async updateAccidente(
    proyectoId: string,
    accidenteId: string,
    data: Partial<Omit<AccidenteRegistro, "id">>,
  ): Promise<void> {
    await updateDoc(
      doc(db, "proyectos", proyectoId, "sso_accidentes", accidenteId),
      data,
    );
  },

  async deleteAccidente(
    proyectoId: string,
    accidenteId: string,
  ): Promise<void> {
    await deleteDoc(
      doc(db, "proyectos", proyectoId, "sso_accidentes", accidenteId),
    );
  },

  // ── Matriz IPER ─────────────────────────────────────────────────────────────

  async getIPER(proyectoId: string): Promise<IPERItem[]> {
    const q = query(colIPER(proyectoId), orderBy("creadoEn", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as IPERFirestore),
    }));
  },

  async addIPER(
    proyectoId: string,
    data: Omit<IPERItem, "id">,
  ): Promise<string> {
    const ref = await addDoc(colIPER(proyectoId), {
      ...data,
      proyectoId,
      creadoEn: Timestamp.now(),
    } satisfies IPERFirestore);
    return ref.id;
  },

  async updateIPER(
    proyectoId: string,
    iperId: string,
    data: Partial<Omit<IPERItem, "id">>,
  ): Promise<void> {
    await updateDoc(doc(db, "proyectos", proyectoId, "sso_iper", iperId), data);
  },

  async deleteIPER(proyectoId: string, iperId: string): Promise<void> {
    await deleteDoc(doc(db, "proyectos", proyectoId, "sso_iper", iperId));
  },
};
