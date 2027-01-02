"use client";

import { toast } from "sonner";
import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { Trabajador } from "@/types/rrhh";
import { nombreCompleto, inicial, cargoLabel, toDate } from "@/lib/shared/trabajador";
import { Loader2, Search, Gift, CalendarDays } from "lucide-react";
import {
  B2BHeader,
  B2BTable,
  B2BTableHeader,
  B2BTableBody,
  B2BTableRow,
  B2BInput,
} from "@/components/b2b";

const MESES = ["ENERO","FEBRERO","MARZO","ABRIL","MAYO","JUNIO","JULIO","AGOSTO","SEPTIEMBRE","OCTUBRE","NOVIEMBRE","DICIEMBRE"];

function getMesNacimiento(t: Trabajador): number | null {
  return toDate(t.fechaNacimiento)?.getMonth() ?? null;
}

function getDiaNacimiento(t: Trabajador): number | null {
  return toDate(t.fechaNacimiento)?.getDate() ?? null;
}

export default function CumpleanosPage() {
  const { sesion } = useAuth();
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const mesActual = new Date().getMonth();

  useEffect(() => {
    if (!sesion?.organizationId) return;
    rrhhDocumentosApplicationService
      .listTrabajadoresActivos(sesion.organizationId)
      .then(setTrabajadores)
      .catch((e) => {
        console.error("[Cumpleaños] No se pudo cargar la nómina:", e);
        toast.error("No se pudo cargar la nómina. La lista vacía no significa que no haya cumpleaños: reintenta.");
      })
      .finally(() => setLoading(false));
  }, [sesion]);

  const cumpleanosEsteMes = trabajadores
    .filter((t) => getMesNacimiento(t) === mesActual)
    .sort((a, b) => (getDiaNacimiento(a) ?? 0) - (getDiaNacimiento(b) ?? 0));
  const proximos = trabajadores
    .filter((t) => {
      const mes = getMesNacimiento(t);
      return mes !== null && mes !== mesActual;
    })
    .sort((a, b) => {
      const ma = getMesNacimiento(a) ?? 0;
      const mb = getMesNacimiento(b) ?? 0;
      const diff = (ma - mesActual + 12) % 12;
      const diffB = (mb - mesActual + 12) % 12;
      return diff - diffB;
    });

  const filtered = [...cumpleanosEsteMes, ...proximos].filter((t) =>
    nombreCompleto(t).toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="bg-[var(--bg-base)] text-[var(--text-primary)] pb-24">
      <div className="max-w-6xl mx-auto px-4 @md:px-6 pt-10 space-y-8">
        <B2BHeader 
          title="Calendario de cumpleaños" 
          subtitle="Natalicios del equipo para fomentar el clima laboral." 
        />

        {/* Este mes */}
        {cumpleanosEsteMes.length > 0 && (
          <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] p-4 @md:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Gift size={16} className="text-[var(--text-primary)] shrink-0" />
              <span className="text-caption font-mono font-black text-[var(--text-primary)] uppercase tracking-widest">CUMPLEAÑOS EN {MESES[mesActual]}</span>
            </div>
            <div className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-4">
              {cumpleanosEsteMes.map((t) => (
                <div key={t.id} className="flex items-center gap-4 bg-[var(--bg-elevated)] border border-[var(--text-primary)] p-4">
                  <div className="w-10 h-10 border border-[var(--text-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] flex items-center justify-center text-caption font-mono font-black shrink-0 uppercase">
                    {inicial(t)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-caption font-mono font-bold text-[var(--text-primary)] uppercase tracking-widest break-words">{nombreCompleto(t)}</p>
                    <p className="text-caption font-mono text-[var(--text-muted)] mt-2 flex items-center gap-2 uppercase">
                      <CalendarDays size={12} /> {getDiaNacimiento(t)} DE {MESES[mesActual]}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Buscar y todos */}
        <div className="flex flex-col md:flex-row gap-4 mb-4">
          <div className="w-full md:w-[400px]">
            <B2BInput aria-label="Buscar colaborador..." 
              icon={Search}
              type="text"
              placeholder="Buscar colaborador..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center p-12">
            <Loader2 size={24} className="animate-spin text-[var(--text-primary)]" />
          </div>
        ) : (
          <div className="mb-6">
            <h2 className="text-caption font-mono font-bold uppercase tracking-widest text-[var(--text-primary)] mb-4">Próximos cumpleaños</h2>
            <B2BTable>
              <B2BTableHeader className="@5xl:grid-cols-12">
                <div className="col-span-5">Colaborador</div>
                <div className="col-span-4">Cargo</div>
                <div className="col-span-3">Fecha de nacimiento</div>
              </B2BTableHeader>
              {filtered.length === 0 ? (
                <div className="p-12 text-center text-caption font-mono text-[var(--text-muted)] uppercase tracking-widest">
                  Sin registros de fechas de nacimiento.
                </div>
              ) : (
                <B2BTableBody>
                  {filtered.map((t) => {
                    const mes = getMesNacimiento(t);
                    const dia = getDiaNacimiento(t);
                    const esEsteMes = mes === mesActual;
                    return (
                      <B2BTableRow key={t.id} className="@5xl:grid-cols-12 items-center">
                        <div className="col-span-12 lg:col-span-5 flex items-center gap-4 min-w-0">
                          <div className={`w-8 h-8 flex items-center justify-center text-caption font-mono font-black shrink-0 border ${esEsteMes ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]" : "border-[var(--text-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"}`}>
                            {inicial(t)}
                          </div>
                          <p className="text-caption font-mono font-bold text-[var(--text-primary)] uppercase tracking-widest min-w-0 break-words">{nombreCompleto(t)}</p>
                        </div>
                        <div className="col-span-12 lg:col-span-4 text-caption font-mono text-[var(--text-muted)] uppercase mt-2 lg:mt-0">
                          {cargoLabel(t.cargoId)}
                        </div>
                        <div className="col-span-12 lg:col-span-3 text-caption font-mono text-[var(--text-muted)] uppercase mt-2 lg:mt-0 flex flex-wrap items-center gap-2">
                          {mes !== null && dia !== null
                            ? <span className={`font-bold ${esEsteMes ? "text-[var(--text-primary)]" : ""}`}>{dia} DE {MESES[mes]}</span>
                            : "—"}
                          {esEsteMes && <span className="text-caption bg-[var(--text-primary)] text-[var(--bg-surface)] px-2 py-0.5 border border-[var(--text-primary)] font-bold">Este mes</span>}
                        </div>
                      </B2BTableRow>
                    );
                  })}
                </B2BTableBody>
              )}
            </B2BTable>
          </div>
        )}
      </div>
    </div>
  );
}
