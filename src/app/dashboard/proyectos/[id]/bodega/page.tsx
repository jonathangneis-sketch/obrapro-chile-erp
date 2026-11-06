"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { AlertTriangle, Boxes, Plus, Warehouse } from "lucide-react";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BKpi } from "@/components/b2b/B2BKpi";
import { B2BErrorState } from "@/components/b2b/B2BStates";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { useBodega } from "@/hooks/useBodega";
import { usePartidasProyecto } from "@/hooks/usePartidasProyecto";
import { MovimientoBodegaModal } from "./components/MovimientoBodegaModal";
import { TablaInventarioBodega } from "./components/TablaInventarioBodega";

// ⚠ Auditoría 4-ago-2026: esta ruta lee y escribe la bodega real del PROYECTO
// de la ruta (el id de params, no el proyecto activo global).
export default function BodegaPage() {
  const params = useParams();
  const id = params?.id as string;

  const { items, alertas, loading, error, entrar, salir } = useBodega(id);
  const { partidas, loading: cargandoPartidas } = usePartidasProyecto(id);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
      <EncabezadoPagina
        seccion="Obra"
        icono={Warehouse}
        titulo="Bodega y pañol"
        descripcion="Inventario de materiales y movimientos de entrada y salida de la obra."
        acciones={
          <B2BButton icon={Plus} onClick={() => setModalOpen(true)}>
            Movimiento
          </B2BButton>
        }
      />

      <main className="space-y-6">
        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
          <B2BKpi
            etiqueta="Total SKUs"
            valor={loading ? "…" : items.length}
            nota="Materiales en catálogo"
            icono={Boxes}
          />
          <B2BKpi
            etiqueta="Quiebres de stock"
            valor={loading ? "…" : alertas.length}
            nota="Ítems bajo el mínimo operativo"
            icono={AlertTriangle}
            alerta={!loading && alertas.length > 0}
          />
        </div>

        {!loading && error && items.length === 0 && (
          <B2BErrorState mensaje={error} />
        )}

        <TablaInventarioBodega
          items={items}
          alertas={alertas}
          loading={loading}
          search={search}
          onSearchChange={setSearch}
        />
      </main>

      <MovimientoBodegaModal
        abierto={modalOpen}
        onCerrar={() => setModalOpen(false)}
        items={items}
        partidas={partidas}
        cargandoPartidas={cargandoPartidas}
        onEntrar={entrar}
        onSalir={salir}
      />
    </div>
  );
}
