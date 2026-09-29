import { adminDb } from "@/lib/firebaseAdmin";

export class FinanceRepository {
  private readonly collectionName = "invoices";

  constructor(private readonly organizationId: string) {
    if (!organizationId) {
      throw new Error(
        "organizationId es requerido para instanciar FinanceRepository",
      );
    }
  }

  async getInvoices() {
    const snapshot = await adminDb()
      .collection(this.collectionName)
      .where("organizationId", "==", this.organizationId)
      .orderBy("createdAt", "desc")
      .get();

    return snapshot.docs.map((doc: FirebaseFirestore.QueryDocumentSnapshot) => ({ id: doc.id, ...doc.data() }));
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async createInvoice(data: Record<string, unknown>) {
    const newDoc = {
      ...data,
      organizationId: this.organizationId,
      createdAt: new Date(),
    };
    const docRef = await adminDb().collection(this.collectionName).add(newDoc);
    return { id: docRef.id, ...newDoc };
  }
}
