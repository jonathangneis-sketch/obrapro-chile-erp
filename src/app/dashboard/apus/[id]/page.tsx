"use client";
import { BackLink } from "@/components/kernel/BackLink";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { APU } from "@/types/apu";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import APUCanvas from "@/components/apus/APUCanvas";
import { Loader2 } from "lucide-react";
import { APURepository } from "@/lib/repositories/APURepository";

export default function APUBuilderPage() {
  const params = useParams();
  const router = useRouter();
  const [apu, setApu] = useState<APU | null>(null);
  const [loading, setLoading] = useState(true);
  const [noDisponible, setNoDisponible] = useState(false);

  useEffect(() => {
    const fetchApu = async () => {
      try {
        if (!params.id) return;
        const repo = new APURepository();
        const data = await repo.getById(params.id as string);
        if (data) {
          setApu(data);
        } else {
          setNoDisponible(true);
        }
      } catch (error) {
        // Las reglas niegan la lectura de un APU que no existe o que es de
        // otra organización: para el usuario ambos casos significan lo mismo.
        // Antes esto dejaba la pantalla en blanco con un aviso genérico.
        console.warn("[APU] no se pudo cargar", error);
        setNoDisponible(true);
      } finally {
        setLoading(false);
      }
    };
    fetchApu();
  }, [params.id, router]);

  if (loading) {
    return (
      <div
        className="flex min-h-[50dvh] items-center justify-center"
        style={{ color: "var(--primary)" }}
      >
        <Loader2 className="w-8 h-8 animate-spin" aria-hidden />
      </div>
    );
  }

  if (!apu) {
    if (!noDisponible) return null;
    return (
      <div className="p-6 text-center">
        <p className="mb-4 text-[var(--text-secondary)]">
          Este APU no existe o no tienes acceso a él.
        </p>
        <button
          type="button"
          onClick={() => router.push("/dashboard/apus")}
          className="font-medium text-[var(--primary)]"
        >
          Volver al catálogo de APU
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 @md:p-6 max-w-[1600px] mx-auto @3xl:h-full @3xl:min-h-[560px] flex flex-col">
      <BackLink href="/dashboard/apus" label="Volver al catálogo de APU" />

      <EncabezadoPagina seccion="APU" titulo="Constructor APU" className="shrink-0">
        <span
          className="mt-4 inline-block max-w-full break-all font-mono text-cuerpo px-2 py-0.5"
          style={{
            background: "color-mix(in srgb, var(--primary) 10%, transparent)",
            color: "var(--primary)",
          }}
        >
          {apu.codigo}
        </span>
      </EncabezadoPagina>

      <div
        className="flex-1 min-h-0 rounded-xl shadow-sm overflow-hidden flex flex-col"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
        }}
      >
        <APUCanvas initialApu={apu} />
      </div>
    </div>
  );
}
