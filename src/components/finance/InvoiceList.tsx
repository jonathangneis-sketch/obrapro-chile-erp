"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";

export function InvoiceList({ invoices }: { invoices: any[] }) {
  const formatMoney = (amount: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
    }).format(amount);
  };

  return (
    <Card className="border-border/50 shadow-sm h-full">
      <CardHeader>
        <CardTitle className="text-lg font-semibold tracking-tight">
          Historial de Documentos
        </CardTitle>
        <CardDescription>
          Últimas facturas y boletas registradas.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {invoices.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground text-sm">
            No hay documentos registrados aún.
          </div>
        ) : (
          <div className="space-y-4">
            {invoices.map((inv, i) => (
              <motion.div
                key={inv.id || i}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.1 }}
                className="flex items-center justify-between p-4 rounded-lg border border-border/50 bg-muted/20 hover:bg-muted/40 transition-colors"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">
                      Documento #
                      {inv.id?.substring(0, 6).toUpperCase() || "NUEVO"}
                    </span>
                    <Badge
                      variant="outline"
                      className="text-xs bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]"
                    >
                      {inv.estado || "EMITIDA"}
                    </Badge>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Neto: {formatMoney(inv.montoNeto)} | IVA:{" "}
                    {formatMoney(inv.montoIva)} | Ret:{" "}
                    {formatMoney(inv.montoRetencion)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="font-bold text-lg">
                    {formatMoney(inv.montoTotal)}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
