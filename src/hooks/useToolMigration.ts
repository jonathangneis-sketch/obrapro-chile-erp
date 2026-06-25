import { useEffect, useState } from 'react';
import { saveToolState, ToolStatePayload } from '@/lib/services/toolStateService';

export function useToolMigration<T>(
  projectId: string,
  toolType: string,
  localStorageKey: string,
  onMigrated?: (data: T) => void
) {
  const [isMigrating, setIsMigrating] = useState(false);

  useEffect(() => {
    const migrateAndLoad = async () => {
      if (!projectId) return;
      
      const localData = localStorage.getItem(localStorageKey);
      if (localData) {
        setIsMigrating(true);
        try {
          const parsed = JSON.parse(localData);
          
          // 3. Rescate: Subir a Firestore silenciosamente
          const payload: ToolStatePayload = {
            projectId,
            toolType: toolType as ToolStatePayload["toolType"],
            data: parsed,
          };
          await saveToolState(payload);
          
          // 4. Limpieza exitosa
          localStorage.removeItem(localStorageKey);
          console.log(`✅ Migrado ${toolType} de localStorage a Firestore`);
          
          // 5. Actualizar estado en memoria
          if (onMigrated) {
            onMigrated(parsed);
          }
        } catch (error) {
          console.error(`Error migrando ${toolType}:`, error);
        } finally {
          setIsMigrating(false);
        }
      }
    };

    migrateAndLoad();
  }, [projectId, toolType, localStorageKey, onMigrated]);

  return { isMigrating };
}
