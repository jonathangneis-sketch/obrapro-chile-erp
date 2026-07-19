"use client";

import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { processOfflineQueue } from "@/lib/services/offlineQueueService";
import { useEffect, useRef, useState } from "react";
import { WifiOff, Wifi, Loader2 } from "lucide-react";

export function ConstructionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const isOnline = useNetworkStatus();
  const [isSyncing, setIsSyncing] = useState(false);
  const syncingRef = useRef(false);

  useEffect(() => {
    if (!isOnline || syncingRef.current) return;
    syncingRef.current = true;
    // Diferir el setState al siguiente tick para evitar cascading render (React Compiler)
    const timer = setTimeout(() => {
      setIsSyncing(true);
      processOfflineQueue().finally(() => {
        setIsSyncing(false);
        syncingRef.current = false;
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [isOnline]);

  return (
    <div className="min-h-screen bg-[var(--bg-surface)] text-[var(--text-primary)] font-sans">
      <div className="sticky top-0 z-50 bg-yellow-400 border-b-4 border-black p-3 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-2">
          {isOnline ? (
            <>
              <Wifi className="w-5 h-5 text-[var(--text-primary)]" />
              <span className="font-bold text-[var(--text-primary)] uppercase tracking-wide">
                En Línea
              </span>
            </>
          ) : (
            <>
              <WifiOff className="w-5 h-5 text-[var(--text-primary)]" />
              <span className="font-bold text-[var(--text-primary)] uppercase tracking-wide">
                Modo Sin Conexión
              </span>
            </>
          )}
        </div>

        {isSyncing && (
          <div className="flex items-center gap-2 bg-black text-yellow-400 px-3 py-1 rounded font-bold text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            Sincronizando...
          </div>
        )}
      </div>

      <main className="p-4 md:p-6 max-w-3xl mx-auto space-y-6">{children}</main>
    </div>
  );
}
