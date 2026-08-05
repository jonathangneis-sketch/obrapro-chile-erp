import { doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export class AuthRepository {
  static async createUserAndOrganization(
    uid: string,
    email: string,
    orgId: string,
    tipoCuenta: "empresa" | "personal",
    empresa: string,
    rut: string,
  ): Promise<void> {
    // Crear organización
    await setDoc(doc(db, "organizaciones", orgId), {
      id: orgId,
      nombre: tipoCuenta === "empresa" ? empresa : "Cuenta Personal",
      rut: tipoCuenta === "empresa" ? rut : "N/A",
      tipoCuenta: tipoCuenta,
      members: { [uid]: "owner" },
      creadoPor: uid,
      creadoEn: new Date().toISOString(),
    });

    // Crear usuario — hogar canónico usuarios/ (auditoría ago-2026: antes
    // creaba en users/, el hogar legado; AuthContext ya prefería leer de
    // usuarios/ con fallback, así que el alta nueva quedaba invisible hasta
    // el fallback la encontraba en users/. Ahora ambos coinciden).
    await setDoc(doc(db, "usuarios", uid), {
      email: email,
      organizationId: orgId,
      role: "SUPER_ADMIN",
      creadoEn: new Date().toISOString(),
    });
  }
}
