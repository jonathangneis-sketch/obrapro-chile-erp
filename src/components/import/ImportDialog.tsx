"use client";

import { useState, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { ImportMapping, ImportResult, ResourceType } from "@/types/import";
import { parseExcelFile } from "@/lib/import/parser";
import { importResources } from "@/lib/import/importer";
import { MappingStep } from "./MappingStep";
import { ImportProgress } from "./ImportProgress";

interface ImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resourceType: ResourceType;
  onImportComplete: (result: ImportResult) => void;
}

const RESOURCE_TYPE_LABEL: Record<ResourceType, string> = {
  material: "Materiales",
  mano_obra: "Mano de Obra",
  equipo: "Equipos",
  servicio: "Subcontratos",
};

const stepTransition = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.175, ease: [0.16, 1, 0.3, 1] as const },
};

export function ImportDialog({
  open,
  onOpenChange,
  resourceType,
  onImportComplete,
}: ImportDialogProps) {
  const [step, setStep] = useState<
    "upload" | "mapping" | "importing" | "complete"
  >("upload");
  const [mapping, setMapping] = useState<ImportMapping | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const handleFileSelect = useCallback(
    async (file: File) => {
      try {
        if (!file.name.match(/\.(xlsx|xls)$/i)) {
          toast.error("Formato inválido", {
            description: "Solo se aceptan archivos .xlsx o .xls",
          });
          return;
        }

        if (file.size > 5 * 1024 * 1024) {
          toast.error("Archivo muy grande", {
            description: "El límite es 5MB",
          });
          return;
        }

        setSelectedFile(file);
        const parsedMapping = await parseExcelFile(file, resourceType);
        setMapping(parsedMapping);
        setStep("mapping");
      } catch (error) {
        console.error("Error al parsear Excel:", error);
        toast.error("Error al leer el archivo", {
          description: "Verifica que el archivo no esté corrupto",
        });
      }
    },
    [resourceType],
  );

  const handleImport = async (validatedMapping: ImportMapping) => {
    if (!selectedFile) return;
    setStep("importing");

    const startTime = performance.now();
    try {
      const importResult = await importResources(
        validatedMapping,
        resourceType,
        selectedFile,
      );
      const duration = performance.now() - startTime;

      const finalResult = { ...importResult, duration };
      setResult(finalResult);
      setStep("complete");
      onImportComplete(finalResult);
    } catch (error: unknown) {
      console.error("Error importando:", error);
      toast.error("Error crítico al importar", {
        description:
          (error instanceof Error ? error.message : null) ||
          "No se pudo completar la importación.",
      });
      setStep("mapping");
    }
  };

  const handleClose = () => {
    setStep("upload");
    setMapping(null);
    setResult(null);
    setSelectedFile(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        className="w-[calc(100%-2rem)] max-w-4xl max-h-[90dvh] overflow-y-auto sm:max-w-4xl"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
        }}
      >
        <DialogHeader>
          <DialogTitle
            className="flex items-center gap-2.5"
            style={{
              color: "var(--text-primary)",
              fontFamily: "Sora, sans-serif",
            }}
          >
            <div
              className="flex items-center justify-center rounded-lg"
              style={{
                width: 32,
                height: 32,
                background: "rgba(45,107,228,0.1)",
              }}
            >
              <FileSpreadsheet size={16} style={{ color: "var(--primary)" }} />
            </div>
            Importar {RESOURCE_TYPE_LABEL[resourceType]}
          </DialogTitle>
        </DialogHeader>

        <AnimatePresence mode="wait">
          {step === "upload" && (
            <motion.div key="upload" {...stepTransition}>
              <UploadStep onFileSelect={handleFileSelect} />
            </motion.div>
          )}

          {step === "mapping" && mapping && (
            <motion.div key="mapping" {...stepTransition}>
              <MappingStep
                mapping={mapping}
                resourceType={resourceType}
                onConfirm={handleImport}
                onCancel={handleClose}
              />
            </motion.div>
          )}

          {step === "importing" && (
            <motion.div key="importing" {...stepTransition}>
              <ImportProgress />
            </motion.div>
          )}

          {step === "complete" && result && (
            <motion.div key="complete" {...stepTransition}>
              <CompleteStep result={result} onClose={handleClose} />
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}

// ── Upload Step ──────────────────────────────────────────────────────────────

function UploadStep({ onFileSelect }: { onFileSelect: (file: File) => void }) {
  const [dragging, setDragging] = useState(false);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) onFileSelect(file);
    },
    [onFileSelect],
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) onFileSelect(file);
    },
    [onFileSelect],
  );

  return (
    <div
      onDrop={handleDrop}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      className="rounded-2xl p-6 sm:p-12 text-center transition-all duration-200"
      style={{
        border: `2px dashed ${dragging ? "var(--primary)" : "var(--border-default)"}`,
        background: dragging ? "rgba(45,107,228,0.05)" : "var(--bg-elevated)",
      }}
    >
      <div
        className="mx-auto mb-4 flex items-center justify-center rounded-2xl"
        style={{ width: 64, height: 64, background: "rgba(45,107,228,0.1)" }}
      >
        <Upload
          size={28}
          style={{ color: "var(--primary)" }}
          strokeWidth={1.75}
        />
      </div>
      <p
        className="text-base font-semibold mb-1"
        style={{ color: "var(--text-primary)" }}
      >
        Arrastra tu archivo Excel aquí
      </p>
      <p className="text-sm mb-5" style={{ color: "var(--text-muted)" }}>
        o haz clic para seleccionar desde tu equipo
      </p>
      <input
        type="file"
        accept=".xlsx,.xls"
        onChange={handleFileInput}
        className="hidden"
        id="file-upload"
      />
      <label
        htmlFor="file-upload"
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl cursor-pointer text-sm font-semibold transition-opacity hover:opacity-90"
        style={{ background: "var(--primary)", color: "#fff" }}
      >
        <Upload size={14} />
        Seleccionar Archivo
      </label>
      <p className="text-xs mt-4" style={{ color: "var(--text-muted)" }}>
        Formatos: .xlsx, .xls · Máximo 5MB
      </p>
    </div>
  );
}

// ── Complete Step ────────────────────────────────────────────────────────────

function CompleteStep({
  result,
  onClose,
}: {
  result: ImportResult;
  onClose: () => void;
}) {
  const { success, imported, skipped, errors, duration } = result;

  return (
    <div className="space-y-4">
      <div
        className="p-5 rounded-xl flex items-start gap-3"
        style={{
          background: success
            ? "rgba(16,185,129,0.08)"
            : "rgba(245,158,11,0.08)",
          border: `1px solid ${success ? "rgba(16,185,129,0.25)" : "rgba(245,158,11,0.25)"}`,
        }}
      >
        {success ? (
          <CheckCircle2
            size={20}
            style={{ color: "#059669", flexShrink: 0, marginTop: 2 }}
          />
        ) : (
          <AlertTriangle
            size={20}
            style={{ color: "#d97706", flexShrink: 0, marginTop: 2 }}
          />
        )}
        <div>
          <h3
            className="font-semibold mb-2"
            style={{ color: "var(--text-primary)" }}
          >
            {success ? "Importación completada" : "Importación con errores"}
          </h3>
          <div
            className="text-sm space-y-1"
            style={{ color: "var(--text-secondary)" }}
          >
            <p>{imported} recursos importados al catálogo</p>
            {skipped > 0 && <p>{skipped} filas omitidas</p>}
            <p
              style={{
                color: "var(--text-muted)",
                fontFamily: "JetBrains Mono, monospace",
                fontSize: 12,
              }}
            >
              {(duration / 1000).toFixed(2)}s
            </p>
          </div>
        </div>
      </div>

      {errors.length > 0 && (
        <div
          className="rounded-xl p-4"
          style={{
            border: "1px solid rgba(239,68,68,0.25)",
            background: "rgba(239,68,68,0.05)",
          }}
        >
          <h4
            className="font-semibold mb-2 text-sm"
            style={{ color: "#dc2626" }}
          >
            Errores ({errors.length})
          </h4>
          <div className="max-h-48 overflow-y-auto space-y-1.5 text-sm">
            {errors.slice(0, 10).map((error, i) => (
              <div key={i} style={{ color: "var(--text-secondary)" }}>
                <span
                  style={{
                    fontFamily: "JetBrains Mono, monospace",
                    color: "var(--text-muted)",
                  }}
                >
                  Fila {error.row}:
                </span>{" "}
                {error.message}
              </div>
            ))}
            {errors.length > 10 && (
              <p className="italic" style={{ color: "var(--text-muted)" }}>
                ... y {errors.length - 10} errores más
              </p>
            )}
          </div>
        </div>
      )}

      <Button onClick={onClose} className="w-full">
        Cerrar
      </Button>
    </div>
  );
}
