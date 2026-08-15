"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { Trabajador } from "@/types/rrhh";
import {
  nombreCompleto,
  inicial,
  cargoLabel,
  antiguedadTexto,
  fechaCL,
} from "@/lib/shared/trabajador";
import { Award, ChevronRight, Loader2, Calendar, Search, Printer } from "lucide-react";
import Link from "next/link";

export default function CertificadosPage() {
  const { sesion } = useAuth();
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [generating, setGenerating] = useState<string | null>(null);

  useEffect(() => {
    if (!sesion?.organizationId) return;
    rrhhDocumentosApplicationService
      .listTrabajadoresActivos(sesion.organizationId)
      .then(setTrabajadores)
      .finally(() => setLoading(false));
  }, [sesion]);

  const filtered = trabajadores.filter((t) => {
    const q = search.toLowerCase();
    return (
      nombreCompleto(t).toLowerCase().includes(q) ||
      t.rut?.toLowerCase().includes(q)
    );
  });

  /**
   * Genera el Certificado de Antigüedad Laboral en PDF.
   *
   * Documento del Art. 67 del Código del Trabajo: el trabajador puede exigirlo
   * y lo presenta ante terceros (bancos, arriendos), así que el texto debe ser
   * el mínimo veraz y no incluir datos que la empresa no pueda acreditar.
   * jsPDF se carga con import diferido para no penalizar el bundle inicial
   * (mismo patrón que `rrhh/liquidaciones/page.tsx`).
   */
  const handleGenerar = async (t: Trabajador) => {
    setGenerating(t.id);
    try {
      const { default: JsPDF } = await import("jspdf");
      const doc = new JsPDF({ unit: "mm", format: "letter" });
      const lm = 25;
      let y = 30;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.text("CERTIFICADO DE ANTIGÜEDAD LABORAL", 108, y, { align: "center" });

      y += 18;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      const cuerpo =
        `Quien suscribe certifica que ${nombreCompleto(t)}, cédula de identidad ` +
        `N° ${t.rut ?? "—"}, se desempeña en esta empresa en el cargo de ` +
        `${cargoLabel(t.cargoId)}, bajo contrato ${(t.tipoContrato ?? "—").replace(/_/g, " ")}, ` +
        `desde el ${fechaCL(t.fechaIngreso)}, acumulando a la fecha una antigüedad de ` +
        `${antiguedadTexto(t.fechaIngreso)}.`;
      doc.text(doc.splitTextToSize(cuerpo, 160), lm, y);

      y += 40;
      // CORRECCIÓN 2026-08-13: antes decía "conforme al Art. 67 del Código del
      // Trabajo". El Art. 67 regula el FERIADO ANUAL, no la emisión de
      // certificados laborales — era una cita normativa incorrecta impresa en
      // un documento que el trabajador presenta ante terceros. Se elimina la
      // referencia en vez de sustituirla: la antigüedad se certifica como
      // declaración del empleador, sin un artículo específico que invocar.
      doc.text(
        doc.splitTextToSize(
          "Se extiende el presente certificado a solicitud del interesado, para los " +
            "fines que estime convenientes.",
          160,
        ),
        lm,
        y,
      );

      y += 40;
      doc.setFontSize(10);
      doc.text(`Fecha de emisión: ${new Date().toLocaleDateString("es-CL")}`, lm, y);

      y += 30;
      doc.line(lm, y, lm + 65, y);
      doc.setFontSize(9);
      doc.text("Firma y timbre del empleador", lm, y + 5);

      doc.save(`certificado-antiguedad-${t.rut ?? t.id}.pdf`);
    } finally {
      setGenerating(null);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans">
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <Link href="/dashboard/rrhh" className="hover:text-[var(--text-primary)] transition-colors">RRHH</Link>
          <ChevronRight size={14} />
          <span className="text-[var(--text-primary)] font-semibold">Certificados de Antigüedad</span>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 pt-8">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
              <Award size={18} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[var(--text-primary)]">Certificados de Antigüedad</h1>
              <p className="text-xs text-[var(--text-secondary)]">Emisión de certificados laborales, antigüedad y renta para trabajadores activos — Art. 67 Código del Trabajo.</p>
            </div>
          </div>
        </div>

        <div className="relative mb-5 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Buscar trabajador..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg py-2 pl-9 pr-4 text-sm placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)]"
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 size={24} className="animate-spin text-[var(--text-muted)]" /></div>
        ) : (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-hidden">
            <div className="grid grid-cols-12 gap-4 px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/60 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <div className="col-span-4">Trabajador</div>
              <div className="col-span-2">RUT</div>
              <div className="col-span-2">Cargo</div>
              <div className="col-span-2">Antigüedad</div>
              <div className="col-span-2 text-right">Acción</div>
            </div>
            {filtered.length === 0 ? (
              <div className="text-center py-16 text-[var(--text-secondary)] text-sm">No hay trabajadores activos.</div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((t) => (
                  <div key={t.id} className="grid grid-cols-12 gap-4 px-4 py-3 items-center hover:bg-[var(--bg-elevated)] transition-colors">
                    <div className="col-span-4 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-rose-500/10 text-rose-500 flex items-center justify-center text-xs font-black shrink-0">
                        {inicial(t)}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[var(--text-primary)]">{nombreCompleto(t)}</p>
                        <p className="text-[10px] text-[var(--text-muted)]">Ingreso: {fechaCL(t.fechaIngreso)}</p>
                      </div>
                    </div>
                    <div className="col-span-2 text-xs font-mono text-[var(--text-secondary)]">{t.rut ?? "—"}</div>
                    <div className="col-span-2 text-xs text-[var(--text-secondary)]">{cargoLabel(t.cargoId)}</div>
                    <div className="col-span-2 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                      <Calendar size={11} className="text-[var(--text-muted)]" />
                      {antiguedadTexto(t.fechaIngreso)}
                    </div>
                    <div className="col-span-2 flex justify-end">
                      <button
                        onClick={() => handleGenerar(t)}
                        disabled={generating === t.id}
                        className="flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 rounded-md border border-[var(--border-default)] hover:bg-rose-500 hover:text-white hover:border-rose-500 transition-colors text-[var(--text-secondary)]"
                      >
                        {generating === t.id ? <Loader2 size={11} className="animate-spin" /> : <Printer size={11} />}
                        Generar PDF
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
