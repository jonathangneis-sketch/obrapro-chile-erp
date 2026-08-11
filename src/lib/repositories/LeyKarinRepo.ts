import { collection, doc, addDoc, updateDoc, getDoc, getDocs, query, where, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { DenunciaKarin } from "@/types/rrhh/compliance";

export class LeyKarinRepo {
  private static COLLECTION = "denuncias_karin";

  /**
   * Crea una denuncia (Anónima o identificada)
   */
  static async createDenuncia(data: Partial<DenunciaKarin>): Promise<string> {
    const tokenSeguimiento = this.generateToken();
    const denunciaRef = await addDoc(collection(db, this.COLLECTION), {
      ...data,
      tokenSeguimiento,
      estadoPublico: 'recibida',
      estado: 'ingresada',
      fechaDenuncia: serverTimestamp(),
      registradoPor: data.anonima ? 'auto' : (data.registradoPor || 'admin')
    });
    return tokenSeguimiento;
  }

  /**
   * Consulta el estado público de una denuncia por token (para denunciante anónimo)
   */
  static async getEstadoPublicoByToken(token: string): Promise<string | null> {
    const q = query(collection(db, this.COLLECTION), where("tokenSeguimiento", "==", token));
    const snapshot = await getDocs(q);
    if (snapshot.empty) return null;
    const doc = snapshot.docs[0];
    return doc.data().estadoPublico as string;
  }

  /**
   * Lista todas las denuncias para RRHH/Gerencia (Requiere rol de admin)
   */
  static async listDenuncias(orgId: string): Promise<DenunciaKarin[]> {
    const q = query(collection(db, this.COLLECTION), where("organizacionId", "==", orgId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DenunciaKarin));
  }

  /**
   * Actualiza el estado de la denuncia (Interno y Público)
   */
  static async updateEstado(
    denunciaId: string, 
    nuevoEstado: DenunciaKarin['estado'], 
    medidasResguardo?: string
  ): Promise<void> {
    
    // Mapear estado interno a público
    let estadoPublico = 'recibida';
    if (nuevoEstado === 'en_investigacion' || nuevoEstado === 'medidas_resguardo' || nuevoEstado === 'derivada_dt') {
      estadoPublico = 'en_investigacion';
    } else if (nuevoEstado === 'resuelta') {
      estadoPublico = 'resuelta';
    }

    const updates: any = {
      estado: nuevoEstado,
      estadoPublico
    };

    if (medidasResguardo) {
      updates.medidasResguardo = medidasResguardo;
    }

    if (nuevoEstado === 'resuelta') {
      updates.fechaResolucion = serverTimestamp();
    }

    await updateDoc(doc(db, this.COLLECTION, denunciaId), updates);
  }

  private static generateToken(): string {
    return 'KARIN-' + new Date().getFullYear() + '-' + Math.random().toString(36).substring(2, 7).toUpperCase();
  }
}
