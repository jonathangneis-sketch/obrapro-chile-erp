/**
 * Hook del importador de presupuesto.
 *
 * ── Rediseño (oct-2026) ───────────────────────────────────────────────────────
 *
 * La versión anterior borraba TODAS las partidas antes de insertar las nuevas y
 * escribía `avancePct: 0` y `costoIncurridoTotal: 0`. Reimportar un presupuesto
 * en una obra a medio andar destruía el avance físico y los costos reales, y
 * como creaba docIds nuevos dejaba huérfanos los partes diarios y los EDPs.
 *
 * Ahora el flujo es:
 *   1. `simular()` — arma el plan y devuelve QUÉ va a pasar. No escribe nada.
 *      Es el dry-run que el usuario revisa antes de confirmar.
 *   2. `procesarImportacionFirebase(confirmandoRetiros)` — aplica ese mismo plan.
 *
 * El plan se calcula con `lib/import/planPresupuesto.ts` (puro y testeado), así
 * que lo que el usuario revisó es exactamente lo que se escribe.
 *
 * Garantías:
 *   · Nunca se borra nada sin un snapshot previo en `.../presupuesto_snapshots`.
 *   · Un lote que falla NO borra lo anterior: los updates son idempotentes y se
 *     puede volver a correr el importador.
 *   · `avancePct` y los costos incurridos nunca se tocan en un update.
 *   · Las filas ilegibles se reportan con número de fila; no se vuelven cero.
 *
 * Archivos (dic-2026): acepta Excel (.xlsx, primera hoja) y CSV. El CSV se
 * decodifica detectando UTF-8 / Windows-1252 (Excel en Chile guarda en
 * Windows-1252 y las tildes llegaban rotas). Ver `lib/import/leerArchivoPresupuesto.ts`.
 */
import { useCallback, useRef, useState } from "react";
import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  writeBatch,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import {
  camposActualizacionPartida,
  detectarMapeoPresupuesto,
  planearImportacion,
  resumirPlan,
  type MapeoColumnas,
  type PartidaExistente,
  type FilaCruda,
  type PlanImportacion,
} from "@/lib/import/planPresupuesto";
import { leerArchivoPresupuesto } from "@/lib/import/leerArchivoPresupuesto";

export type { MapeoColumnas };
export type { PlanImportacion } from "@/lib/import/planPresupuesto";

const COLECCION_PARTIDAS = "presupuesto_partidas";
const COLECCION_SNAPSHOTS = "presupuesto_snapshots";
/** Firestore admite 500 escrituras por lote; 400 deja margen. */
const CHUNK_SIZE = 400;

/** Filas que muestra la previsualización del mapeo. */
const FILAS_VISTA_PREVIA = 5;

export function useImportadorPresupuesto(proyectoId: string) {
  const [file, setFile] = useState<File | null>(null);
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);
  const [rawPreview, setRawPreview] = useState<FilaCruda[]>([]);
  const [mapeo, setMapeo] = useState<Partial<MapeoColumnas>>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);

  /** Plan calculado en el dry-run. La página lo muestra antes de confirmar. */
  const [plan, setPlan] = useState<PlanImportacion | null>(null);

  /**
   * Filas completas del último archivo leído. Se leen UNA vez al subirlo
   * (CSV con detección de codificación o Excel .xlsx) y el dry-run y la
   * importación usan exactamente las mismas filas.
   */
  const filasRef = useRef<FilaCruda[] | null>(null);
  /** Evita que una lectura lenta pise la de un archivo elegido después. */
  const lecturaRef = useRef(0);

  /**
   * Lee el archivo (CSV o .xlsx), deja la vista previa y propone el mapeo.
   * Si el archivo no sirve, rechaza con un `ErrorArchivoPresupuesto` cuyo
   * mensaje está escrito para el usuario; la página lo muestra.
   */
  const handleFileUpload = useCallback(async (f: File): Promise<void> => {
    const lectura = ++lecturaRef.current;
    setPlan(null);
    const leido = await leerArchivoPresupuesto(f);
    if (lectura !== lecturaRef.current) return;

    filasRef.current = leido.filas;
    setFile(f);
    setRawHeaders(leido.encabezados);
    setRawPreview(leido.filas.slice(0, FILAS_VISTA_PREVIA));
    setMapeo(detectarMapeoPresupuesto(leido.encabezados));
  }, []);

  const filasDelArchivo = useCallback((): FilaCruda[] => {
    if (!file || !filasRef.current) {
      throw new Error("No hay archivo seleccionado");
    }
    return filasRef.current;
  }, [file]);

  const mapeoCompleto = useCallback((): MapeoColumnas => {
    const { codigo, descripcion, unidad, cantidad, precioUnitario } = mapeo;
    if (!codigo || !descripcion || !cantidad || !precioUnitario) {
      throw new Error("Faltan campos obligatorios en el mapeo");
    }
    return {
      codigo,
      descripcion,
      unidad: unidad ?? "",
      cantidad,
      precioUnitario,
    };
  }, [mapeo]);

  const refPartidas = useCallback(
    () => collection(db, `proyectos/${proyectoId}/${COLECCION_PARTIDAS}`),
    [proyectoId],
  );

  const leerExistentes = useCallback(async (): Promise<PartidaExistente[]> => {
    const snap = await getDocs(refPartidas());
    return snap.docs.map((d) => {
      const t = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        codigo: String(t.codigo ?? ""),
        descripcion: String(t.descripcion ?? ""),
        unidad: (t.unidad as string) ?? "UN",
        cantidad: Number(t.cantidad ?? 0),
        precioUnitario: Number(t.precioUnitario ?? 0),
        subtotal: Number(t.subtotal ?? 0),
        itemId: (t.itemId as string) ?? "",
        capituloNombre: t.capituloNombre as string | undefined,
        avancePct: t.avancePct as number | undefined,
        costoIncurridoTotal: t.costoIncurridoTotal as number | undefined,
        costoIncurridoMateriales: t.costoIncurridoMateriales as
          number | undefined,
        costoIncurridoManoObra: t.costoIncurridoManoObra as number | undefined,
      };
    });
  }, [refPartidas]);

  /**
   * Dry-run: parsea el archivo completo y arma el plan SIN escribir nada.
   * Devuelve el plan para que la interfaz muestre el resumen y los errores.
   */
  const simular = useCallback(async (): Promise<PlanImportacion> => {
    const filas = filasDelArchivo();
    const columnas = mapeoCompleto();

    const existentes = await leerExistentes();
    const calculado = planearImportacion(filas, columnas, existentes);
    setPlan(calculado);
    return calculado;
  }, [filasDelArchivo, mapeoCompleto, leerExistentes]);

  /**
   * Aplica el importador.
   *
   * @param confirmarRetiros si es `false` (por defecto), las partidas que ya
   *   existen y NO vienen en el archivo se conservan intactas. Solo se borran
   *   si el usuario lo pide explícitamente, y antes queda un snapshot.
   */
  const procesarImportacionFirebase = useCallback(
    async (confirmarRetiros = false): Promise<PlanImportacion> => {
      const filas = filasDelArchivo();
      const columnas = mapeoCompleto();

      setIsProcessing(true);
      setProgress(0);

      try {
        const existentes = await leerExistentes();
        const calculado = planearImportacion(filas, columnas, existentes);

        const refPart = refPartidas();

        // ── 0. Snapshot del estado actual, SIEMPRE antes de escribir ──────────
        // Es lo que hace que esto sea reversible. Sin esto, cualquier error de
        // red o de permisos a mitad del proceso dejaba el presupuesto a medias.
        if (existentes.length > 0) {
          // `doc(db, "a/b/c")` exige un número PAR de segmentos; la ruta de
          // la colección tiene 3 y lanzaba "Invalid document reference" justo
          // cuando el presupuesto ya tenía partidas. Se toma la colección y
          // `doc(coleccion)` genera el id del snapshot.
          const snapRef = doc(
            collection(db, `proyectos/${proyectoId}/${COLECCION_SNAPSHOTS}`),
          );
          const batchSnap = writeBatch(db);
          batchSnap.set(snapRef, {
            organizationId: null,
            proyectoId,
            tomadoEn: serverTimestamp(),
            totalPartidas: existentes.length,
            motivo: "Antes de importar presupuesto",
            partidas: existentes,
          });
          await batchSnap.commit();
        }

        // ── 1. Crear las partidas nuevas ────────────────────────────────────────
        for (let i = 0; i < calculado.aCrear.length; i += CHUNK_SIZE) {
          const lote = calculado.aCrear.slice(i, i + CHUNK_SIZE);
          const batch = writeBatch(db);
          for (const p of lote) {
            const nuevaRef = doc(refPart);
            batch.set(nuevaRef, {
              id: nuevaRef.id,
              codigo: p.codigo,
              descripcion: p.descripcion,
              unidad: p.unidad,
              cantidad: p.cantidad,
              precioUnitario: p.precioUnitario,
              subtotal: p.subtotal,
              itemId: "",
              ...(p.capituloNombre ? { capituloNombre: p.capituloNombre } : {}),
              // Solo en partidas NUEVAS: en una obra recién cargada el avance
              // es cero por definición. En las existentes nunca se toca.
              avancePct: 0,
              costoIncurridoTotal: 0,
              creadoPorImportacion: true,
              importadoEn: serverTimestamp(),
            });
          }
          await batch.commit();
          setProgress(
            Math.round(
              ((i + lote.length) / Math.max(1, calculado.aCrear.length)) * 60,
            ),
          );
        }

        // ── 2. Actualizar SOLO lo que cambió, sobre el doc existente ───────────
        // Se hace con `update`, no `set`: preserva todos los campos que no se
        // mencionan, en particular `avancePct` y los costos incurridos.
        for (let i = 0; i < calculado.aActualizar.length; i += CHUNK_SIZE) {
          const lote = calculado.aActualizar.slice(i, i + CHUNK_SIZE);
          const batch = writeBatch(db);
          for (const item of lote) {
            batch.update(
              doc(refPart, item.existente.id),
              camposActualizacionPartida(item),
            );
          }
          await batch.commit();
          setProgress(
            60 +
              Math.round(
                ((i + lote.length) /
                  Math.max(1, calculado.aActualizar.length)) *
                  30,
              ),
          );
        }

        // ── 3. Retiros: solo si el usuario lo confirmó explícitamente ─────────
        // Por defecto NO se borra nada. Hay un snapshot en el paso 0.
        if (confirmarRetiros && calculado.aRetirar.length > 0) {
          for (let i = 0; i < calculado.aRetirar.length; i += CHUNK_SIZE) {
            const lote = calculado.aRetirar.slice(i, i + CHUNK_SIZE);
            const batch = writeBatch(db);
            for (const p of lote) batch.delete(doc(refPart, p.id));
            await batch.commit();
          }
        }

        setProgress(100);
        setPlan(calculado);
        return calculado;
      } finally {
        setIsProcessing(false);
      }
    },
    [filasDelArchivo, mapeoCompleto, leerExistentes, refPartidas, proyectoId],
  );

  return {
    file,
    rawHeaders,
    rawPreview,
    mapeo,
    setMapeo,
    isProcessing,
    progress,
    plan,
    handleFileUpload,
    /** Dry-run: arma el plan y lo deja en `plan`, sin escribir nada. */
    simular,
    procesarImportacionFirebase,
    resumenPlan: plan ? resumirPlan(plan) : null,
  };
}
