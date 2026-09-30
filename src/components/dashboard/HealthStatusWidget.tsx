"use client";

import { useEffect, useState } from "react";
import { HealthCheckService, HealthStatus } from "@/lib/services/HealthCheckService";
import { Activity, ServerCrash, CheckCircle2, ServerCog } from "lucide-react";
import { motion } from "framer-motion";

export function HealthStatusWidget() {
  const [healthData, setHealthData] = useState<HealthStatus[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadHealth() {
      try {
        const data = await HealthCheckService.getSystemHealth();
        setHealthData(data);
      } catch (error) {
        console.error("Error fetching health data:", error);
      } finally {
        setLoading(false);
      }
    }
    loadHealth();
    // Simulate real-time polling every 60s
    const interval = setInterval(loadHealth, 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-5 flex flex-col justify-between h-full relative overflow-hidden group"
    >
      <div className="absolute top-0 right-0 p-4 opacity-[0.03] dark:opacity-10 group-hover:opacity-[0.06] dark:group-hover:opacity-20 transition-opacity">
        <ServerCog size={80} className="text-[var(--status-success)]" />
      </div>

      <div>
        <div className="flex items-center gap-2 mb-4">
          <Activity className="text-[var(--status-success)]" size={18} />
          <h3 className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-[0.14em]">
            System Health
          </h3>
        </div>

        <div className="flex flex-col gap-3 relative z-10">
          {loading ? (
            <div className="animate-pulse flex flex-col gap-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-10 bg-[color-mix(in_srgb,var(--bg-surface)_5%,transparent)] rounded-lg w-full"></div>
              ))}
            </div>
          ) : (
            healthData.map((service) => (
              <div 
                key={service.servicio} 
                className="flex items-center justify-between p-2.5 bg-[var(--bg-elevated)] rounded-xl border border-[var(--border-subtle)]"
              >
                <div className="flex items-center gap-3">
                  <div className="relative flex h-3 w-3">
                    {service.estado === 'ok' ? (
                      <>
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[color-mix(in_srgb,var(--status-success)_40%,transparent)] opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-[var(--status-success)]"></span>
                      </>
                    ) : (
                      <>
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[color-mix(in_srgb,var(--status-error)_40%,transparent)] opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-[var(--status-error)]"></span>
                      </>
                    )}
                  </div>
                  <div>
                    <div className="text-[13px] font-bold text-[var(--text-primary)]">{service.servicio}</div>
                    <div className="text-[10px] text-[var(--text-muted)] font-mono">Last run: {service.ultimoEjecucion}</div>
                  </div>
                </div>
                <div>
                  {service.estado === 'ok' ? (
                    <CheckCircle2 size={16} className="text-[var(--status-success)]" />
                  ) : (
                    <ServerCrash size={16} className="text-[var(--status-error)]" />
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </motion.div>
  );
}
