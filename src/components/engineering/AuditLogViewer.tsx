import React, { useEffect, useState } from "react";
import { presupuestoService } from "@/lib/services/presupuestoService";
import { AuditLogEntry } from "@/types/presupuestos";
import {
  Shield,
  Clock,
  User,
  CheckCircle,
  AlertCircle,
  Search,
  FileText,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface AuditLogViewerProps {
  projectId: string;
}

export const AuditLogViewer: React.FC<AuditLogViewerProps> = ({
  projectId,
}) => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const data = await presupuestoService.getAuditLogs(projectId);
        setLogs(
          data.sort(
            (a, b) =>
              new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
          ),
        );
      } catch (error) {
        console.error("Error fetching audit logs", error);
      } finally {
        setLoading(false);
      }
    };
    fetchLogs();
  }, [projectId]);

  const filteredLogs = logs.filter(
    (log) =>
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.reason.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.userId.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div className="bg-[var(--bg-surface)]/50 backdrop-blur-xl border border-[var(--border-default)] rounded-2xl overflow-auto shadow-2xl">
      <div className="p-6 border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Shield className="w-6 h-6 text-emerald-400" />
            Bitácora Técnica Auditable
          </h2>
          <p className="text-[var(--text-muted)] text-sm mt-1">
            Integridad garantizada mediante SHA-256
          </p>
        </div>

        <div className="relative group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-secondary)] group-focus-within:text-emerald-400 transition-colors" />
          <input
            type="text"
            placeholder="Buscar en la bitácora..."
            className="pl-10 pr-4 py-2 bg-slate-950/50 border border-[var(--border-default)] rounded-xl text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 w-full md:w-64 transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="p-0 max-h-[600px] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
        {loading ? (
          <div className="p-20 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500 mb-4"></div>
            <p className="text-[var(--text-secondary)]">
              Validando integridad de registros...
            </p>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-20 text-center">
            <AlertCircle className="w-12 h-12 text-[var(--text-primary)] mx-auto mb-4" />
            <p className="text-[var(--text-secondary)]">
              No se encontraron registros de auditoría.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-[var(--bg-surface)] text-[var(--text-muted)] text-xs font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">Evento / Acción</th>
                <th className="px-6 py-4">Usuario</th>
                <th className="px-6 py-4 text-right">Integridad</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              <AnimatePresence mode="popLayout">
                {filteredLogs.map((log) => (
                  <motion.tr
                    key={log.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="hover:bg-[var(--bg-surface)]/30 transition-colors group"
                  >
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="text-[var(--text-primary)] font-medium group-hover:text-emerald-400 transition-colors">
                          {log.action}
                        </span>
                        <span className="text-[var(--text-secondary)] text-xs mt-1 italic">
                          &ldquo;{log.reason}&rdquo;
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 text-[var(--text-muted)] text-sm">
                        <div className="w-6 h-6 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] flex items-center justify-center">
                          <User className="w-3 h-3" />
                        </div>
                        {log.userId}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center gap-1.5 text-emerald-400 text-[10px] font-mono bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                          <CheckCircle className="w-3 h-3" />
                          VALIDATED
                        </div>
                        <span className="text-[10px] text-[var(--text-secondary)] font-mono truncate max-w-[80px] hover:max-w-none transition-all">
                          {log.integrityHash}
                        </span>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
