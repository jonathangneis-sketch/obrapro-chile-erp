"use client";

import { useState, useRef } from "react";
import { X, Upload, FileSpreadsheet, CheckCircle2, AlertCircle } from "lucide-react";
import { importadorPreciosService } from "@/lib/services/importadorPreciosService";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: () => void;
}

export default function ImportModal({ isOpen, onClose, onImportComplete }: Props) {
  const { user, sesion } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ total: number, updated: number, errors: string[] } | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
      setResult(null);
    }
  };

  const handleImport = async () => {
    if (!file || !user?.uid || !sesion?.organizationId) return;
    setLoading(true);
    try {
      const res = await importadorPreciosService.importarXLSX(file, sesion.organizationId);
      setResult(res);
      if (res.errors.length === 0) {
        onImportComplete();
      }
    } catch (error: unknown) {
      setResult({ total: 0, updated: 0, errors: [(error instanceof Error ? error.message : null) || "Error al leer el archivo."] });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div
        className="rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]"
        style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)" }}
      >
        {/* HEADER */}
        <div
          className="px-6 py-4 flex items-center justify-between"
          style={{ borderBottom: "1px solid var(--border-subtle)", background: "var(--bg-elevated)" }}
        >
          <h2 className="text-lg font-semibold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
            <FileSpreadsheet className="w-5 h-5" style={{ color: "#16a34a" }} />
            Importar Recursos
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-full transition-colors"
            style={{ color: "var(--text-muted)" }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "var(--bg-base)")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* BODY */}
        <div className="p-6 overflow-y-auto">
          {!result ? (
            <div className="space-y-4">
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                Sube un archivo Excel (.xlsx) con las columnas: <b>Código, Descripción, Unidad, Categoría, Precio, Moneda</b>.
              </p>

              <div
                className="border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-colors"
                style={{
                  borderColor: file ? "#16a34a" : "var(--border-default)",
                  background: file ? "rgba(22,163,74,0.06)" : "transparent",
                }}
                onClick={() => fileInputRef.current?.click()}
                onMouseEnter={(e) => {
                  if (!file) {
                    (e.currentTarget as HTMLDivElement).style.borderColor = "var(--primary)";
                    (e.currentTarget as HTMLDivElement).style.background = "rgba(45,107,228,0.05)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!file) {
                    (e.currentTarget as HTMLDivElement).style.borderColor = "var(--border-default)";
                    (e.currentTarget as HTMLDivElement).style.background = "transparent";
                  }
                }}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".xlsx, .xls"
                  className="hidden"
                />

                {file ? (
                  <>
                    <FileSpreadsheet className="w-10 h-10 mb-2" style={{ color: "#16a34a" }} />
                    <p className="font-medium" style={{ color: "var(--text-primary)" }}>{file.name}</p>
                    <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{(file.size / 1024).toFixed(1)} KB</p>
                  </>
                ) : (
                  <>
                    <Upload className="w-10 h-10 mb-2" style={{ color: "var(--primary)" }} />
                    <p className="font-medium" style={{ color: "var(--text-primary)" }}>Haz clic para seleccionar archivo</p>
                    <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Solo archivos Excel (.xlsx)</p>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div
                className="p-4 rounded-xl flex items-start gap-3"
                style={{
                  background: result.errors.length === 0 ? "rgba(22,163,74,0.08)" : "rgba(234,179,8,0.08)",
                  border: `1px solid ${result.errors.length === 0 ? "rgba(22,163,74,0.2)" : "rgba(234,179,8,0.2)"}`,
                }}
              >
                {result.errors.length === 0 ? (
                  <CheckCircle2 className="w-6 h-6 shrink-0" style={{ color: "#16a34a" }} />
                ) : (
                  <AlertCircle className="w-6 h-6 shrink-0" style={{ color: "#ca8a04" }} />
                )}
                <div>
                  <h3
                    className="font-medium"
                    style={{ color: result.errors.length === 0 ? "#15803d" : "#92400e" }}
                  >
                    Importación Finalizada
                  </h3>
                  <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
                    Se procesaron {result.total} filas. {result.updated} recursos creados o actualizados.
                  </p>
                </div>
              </div>

              {result.errors.length > 0 && (
                <div
                  className="p-3 rounded-lg max-h-40 overflow-y-auto text-sm"
                  style={{
                    background: "rgba(239,68,68,0.08)",
                    border: "1px solid rgba(239,68,68,0.2)",
                    color: "#dc2626",
                  }}
                >
                  <p className="font-semibold mb-1">Errores encontrados ({result.errors.length}):</p>
                  <ul className="list-disc pl-5 space-y-1">
                    {result.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div
          className="px-6 py-4 flex justify-end gap-3"
          style={{ borderTop: "1px solid var(--border-subtle)", background: "var(--bg-elevated)" }}
        >
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg transition-colors"
            style={{ color: "var(--text-secondary)", border: "1px solid var(--border-default)" }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "var(--bg-base)")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
          >
            {result ? "Cerrar" : "Cancelar"}
          </button>

          {!result && (
            <button
              onClick={handleImport}
              disabled={!file || loading}
              className="px-4 py-2 text-sm font-medium rounded-lg transition-opacity disabled:opacity-50 flex items-center gap-2"
              style={{ background: "var(--primary)", color: "#fff" }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.88")}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Importando...
                </>
              ) : (
                "Importar Datos"
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
