import { db } from "@/lib/firebaseAdmin";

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
    const snapshot = await db
      .collection(this.collectionName)
      .where("organizationId", "==", this.organizationId)
      .orderBy("createdAt", "desc")
      .get();

    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  }

  async createInvoice(data: any) {
    const newDoc = {
      ...data,
      organizationId: this.organizationId,
      createdAt: new Date(),
    };
    const docRef = await db.collection(this.collectionName).add(newDoc);
    return { id: docRef.id, ...newDoc };
  }
}
