import { collection, doc, getDocs, query, where, orderBy, limit, setDoc, serverTimestamp, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { IObraForecastRepository } from "../../domain/repositories/ObraForecastRepository";
import { ObraForecast, ObraForecastProps } from "../../domain/entities/ObraForecast";
import { Money } from "../../domain/value-objects/Money";

function toDate(val: unknown): Date {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  if (typeof val === "string") return new Date(val);
  return new Date();
}

function parseMoney(val: unknown, defaultCurrency: "CLP" | "UF" | "USD" = "CLP"): Money | undefined {
  if (val == null) return undefined;
  if (typeof val === "number") return new Money(val, defaultCurrency);
  const obj = val as { amount: number; currency?: "CLP" | "UF" | "USD" };
  return new Money(obj.amount, obj.currency ?? defaultCurrency);
}

function fromFirestore(data: Record<string, unknown>, obraId: string, orgId: string): ObraForecast {
  const props: ObraForecastProps = {
    obraId,
    orgId,
    bac: parseMoney(data.bac)! || new Money(0, "CLP"),
    eacCalculado: parseMoney(data.eacCalculado),
    eacAjustado: parseMoney(data.eacAjustado),
    eacAprobado: parseMoney(data.eacAprobado),
    cpi: data.cpi as number | undefined,
    varianzaAbsoluta: parseMoney(data.varianzaAbsoluta),
    varianzaPct: data.varianzaPct as number | undefined,
    version: data.version as number || 1,
    justificacion: data.justificacion as string | undefined,
    actualizadoEn: toDate(data.actualizadoEn),
    actualizadoPor: data.actualizadoPor as string || "sistema",
  };
  return new ObraForecast(props);
}

export class FirestoreObraForecastRepository implements IObraForecastRepository {
  async getLatest(orgId: string, obraId: string): Promise<ObraForecast | null> {
    const q = query(
      collection(db, "organizaciones", orgId, "obra_forecast"),
      where("obraId", "==", obraId),
      orderBy("version", "desc"),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return fromFirestore(snap.docs[0].data(), obraId, orgId);
  }

  async getHistory(orgId: string, obraId: string): Promise<ObraForecast[]> {
    const q = query(
      collection(db, "organizaciones", orgId, "obra_forecast"),
      where("obraId", "==", obraId),
      orderBy("version", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => fromFirestore(d.data(), obraId, orgId));
  }

  async save(forecast: ObraForecast): Promise<void> {
    const docRef = doc(
      db, 
      "organizaciones", 
      forecast.orgId, 
      "obra_forecast", 
      `${forecast.obraId}_v${forecast.version}`
    );
    
    await setDoc(docRef, {
      obraId: forecast.obraId,
      bac: { amount: forecast.bac.amount, currency: forecast.bac.currency },
      eacCalculado: forecast.eacCalculado ? { amount: forecast.eacCalculado.amount, currency: forecast.eacCalculado.currency } : null,
      eacAjustado: forecast.eacAjustado ? { amount: forecast.eacAjustado.amount, currency: forecast.eacAjustado.currency } : null,
      eacAprobado: forecast.eacAprobado ? { amount: forecast.eacAprobado.amount, currency: forecast.eacAprobado.currency } : null,
      cpi: forecast.cpi ?? null,
      varianzaAbsoluta: forecast.varianzaAbsoluta ? { amount: forecast.varianzaAbsoluta.amount, currency: forecast.varianzaAbsoluta.currency } : null,
      varianzaPct: forecast.varianzaPct ?? null,
      version: forecast.version,
      justificacion: forecast.justificacion ?? null,
      actualizadoEn: serverTimestamp(),
      actualizadoPor: forecast.actualizadoPor,
    });
  }
}
