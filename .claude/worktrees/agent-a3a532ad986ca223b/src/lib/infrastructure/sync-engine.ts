/**
 * ESTUDIOS MPV — MOTOR DE SINCRONIZACIÓN NORMATIVA
 * Monitorea actualizaciones en el Diario Oficial y actualiza la base vectorial (RAG).
 */

export interface NormativeUpdate {
  id: string;
  normativa: 'OGUC' | 'RIC' | 'RIDDA' | 'Ley 19.886';
  fechaPublicacion: string;
  resumen: string;
  status: 'PENDIENTE' | 'PROCESADO' | 'ERROR';
}

export class SyncEngine {
  private static instance: SyncEngine;

  private constructor() {}

  public static getInstance(): SyncEngine {
    if (!SyncEngine.instance) {
      SyncEngine.instance = new SyncEngine();
    }
    return SyncEngine.instance;
  }

  /**
   * Verifica nuevas publicaciones (Mock)
   */
  async checkForUpdates(): Promise<NormativeUpdate[]> {
    console.log('[Sync] Verificando Diario Oficial...');
    
    // Simulación de scraping o API del Diario Oficial
    return [
      {
        id: '2024-OGUC-01',
        normativa: 'OGUC',
        fechaPublicacion: new Date().toISOString(),
        resumen: 'Actualización Artículo 4.1.10 sobre eficiencia energética.',
        status: 'PENDIENTE'
      }
    ];
  }

  /**
   * Dispara el pipeline de re-vectorización en n8n
   */
  async triggerRevectorization(update: NormativeUpdate): Promise<boolean> {
    console.log(`[Sync] Disparando re-vectorización para ${update.normativa}...`);
    
    // Llamada al webhook de n8n configurado en el VPS
    const N8N_WEBHOOK_URL = process.env.N8N_SYNC_WEBHOOK;
    
    if (!N8N_WEBHOOK_URL) {
      console.warn('[Sync] Webhook de n8n no configurado.');
      return false;
    }

    try {
      const res = await fetch(N8N_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(update)
      });
      return res.ok;
    } catch (e) {
      console.error('[Sync] Error al conectar con n8n', e);
      return false;
    }
  }
}

export const syncEngine = SyncEngine.getInstance();
