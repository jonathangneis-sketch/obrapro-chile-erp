"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { motion } from "framer-motion";

export function InvoiceForm({
  onInvoiceCreated,
}: {
  onInvoiceCreated: (invoice: any) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    montoNeto: "",
    tasaIva: "0.19",
    retencion: "0",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Usamos un organizationId dummy porque el middleware de auth está simulado por ahora
      const payload = {
        organizationId: "123e4567-e89b-12d3-a456-426614174000",
        montoNeto: Number(formData.montoNeto),
        tasaIva: Number(formData.tasaIva),
        retencion: Number(formData.retencion),
      };

      const res = await fetch("/api/finance/invoices", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer DUMMY_TOKEN",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error("Error al crear factura", { description: data.error });
        return;
      }

      toast.success("Factura creada exitosamente");
      onInvoiceCreated(data.invoice);
      setFormData({ ...formData, montoNeto: "" });
    } catch (error) {
      toast.error("Error de red al conectar con el servidor");
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="border-border/50 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-semibold tracking-tight">
            Nueva Factura
          </CardTitle>
          <CardDescription>
            Emite una nueva factura o boleta de honorarios.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="montoNeto">Monto Neto ($)</Label>
              <Input
                id="montoNeto"
                type="number"
                required
                min="1"
                placeholder="Ej. 100000"
                value={formData.montoNeto}
                onChange={(e) =>
                  setFormData({ ...formData, montoNeto: e.target.value })
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="tasaIva">IVA</Label>
                <select
                  id="tasaIva"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                  value={formData.tasaIva}
                  onChange={(e) =>
                    setFormData({ ...formData, tasaIva: e.target.value })
                  }
                >
                  <option value="0.19">19% (Factura AFecta)</option>
                  <option value="0">0% (Exenta)</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="retencion">Retención</Label>
                <select
                  id="retencion"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                  value={formData.retencion}
                  onChange={(e) =>
                    setFormData({ ...formData, retencion: e.target.value })
                  }
                >
                  <option value="0">Sin Retención</option>
                  <option value="0.1375">13.75% (Honorarios 2024)</option>
                </select>
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Procesando..." : "Crear Documento"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </motion.div>
  );
}
