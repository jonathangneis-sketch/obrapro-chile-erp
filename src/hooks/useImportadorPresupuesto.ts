import { useState } from 'react';
import Papa from 'papaparse';
import { db } from '@/lib/firebase';
import { collection, doc, writeBatch, getDocs } from 'firebase/firestore';

export type MapeoColumnas = {
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: string;
  precioUnitario: string;
};

export function useImportadorPresupuesto(proyectoId: string) {
  const [file, setFile] = useState<File | null>(null);
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);
  const [rawPreview, setRawPreview] = useState<any[]>([]);
  const [mapeo, setMapeo] = useState<Partial<MapeoColumnas>>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleFileUpload = (file: File) => {
    setFile(file);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      preview: 5,
      complete: (results) => {
        setRawHeaders(results.meta.fields || []);
        setRawPreview(results.data);
        
        // Auto-mapeo rudimentario
        const fields = results.meta.fields || [];
        const autoMapeo: Partial<MapeoColumnas> = {};
        
        const findField = (keywords: string[]) => 
          fields.find(f => keywords.some(k => f.toLowerCase().includes(k)));
          
        autoMapeo.codigo = findField(['codigo', 'item', 'código']) || '';
        autoMapeo.descripcion = findField(['descrip', 'nombre', 'partida', 'actividad']) || '';
        autoMapeo.unidad = findField(['und', 'unidad', 'uni']) || '';
        autoMapeo.cantidad = findField(['cant', 'metrado']) || '';
        autoMapeo.precioUnitario = findField(['precio', 'p.u', 'pu', 'costo']) || '';
        
        setMapeo(autoMapeo);
      }
    });
  };

  const procesarImportacionFirebase = async (): Promise<void> => {
    if (!file || !mapeo.codigo || !mapeo.descripcion || !mapeo.cantidad || !mapeo.precioUnitario) {
      throw new Error("Faltan campos obligatorios en el mapeo");
    }

    setIsProcessing(true);
    setProgress(0);

    return new Promise((resolve, reject) => {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: async (results) => {
          try {
            const data = results.data as any[];
            const total = data.length;
            const CHUNK_SIZE = 400; // Máximo 500 para firestore batch
            
            // 1. Borrar presupuesto existente (Fase 1 destructiva)
            const querySnap = await getDocs(collection(db, `proyectos/${proyectoId}/presupuesto_partidas`));
            let deleteBatch = writeBatch(db);
            let deleteCount = 0;
            for (const docSnap of querySnap.docs) {
              deleteBatch.delete(docSnap.ref);
              deleteCount++;
              if (deleteCount === CHUNK_SIZE) {
                await deleteBatch.commit();
                deleteBatch = writeBatch(db);
                deleteCount = 0;
              }
            }
            if (deleteCount > 0) {
              await deleteBatch.commit();
            }
            
            // 2. Insertar nuevas partidas
            for (let i = 0; i < total; i += CHUNK_SIZE) {
              const chunk = data.slice(i, i + CHUNK_SIZE);
              const batch = writeBatch(db);
              
              chunk.forEach((row, index) => {
                const itemDocRef = doc(collection(db, `proyectos/${proyectoId}/presupuesto_partidas`));
                
                const cantidadStr = String(row[mapeo.cantidad as string] || '0').replace(/,/g, '.');
                const precioStr = String(row[mapeo.precioUnitario as string] || '0').replace(/[^0-9.-]+/g, '');
                
                const cantidad = parseFloat(cantidadStr) || 0;
                const precioUnitario = parseFloat(precioStr) || 0;
                
                batch.set(itemDocRef, {
                  id: itemDocRef.id,
                  codigo: row[mapeo.codigo as string] || `P-${i + index + 1}`,
                  descripcion: row[mapeo.descripcion as string] || 'Sin descripción',
                  unidad: mapeo.unidad ? (row[mapeo.unidad as string] || 'UN') : 'UN',
                  cantidad,
                  precioUnitario,
                  subtotal: cantidad * precioUnitario,
                  itemId: '',
                  avancePct: 0,
                  costoIncurridoTotal: 0,
                });
              });
              
              await batch.commit();
              setProgress(Math.round(((i + chunk.length) / total) * 100));
            }
            
            setIsProcessing(false);
            resolve();
          } catch (error) {
            setIsProcessing(false);
            reject(error);
          }
        },
        error: (err) => {
          setIsProcessing(false);
          reject(err);
        }
      });
    });
  };

  return {
    file,
    rawHeaders,
    rawPreview,
    mapeo,
    setMapeo,
    isProcessing,
    progress,
    handleFileUpload,
    procesarImportacionFirebase
  };
}
