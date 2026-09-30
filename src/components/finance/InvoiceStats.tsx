"use client";

import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";
import { Wallet, Receipt, TrendingUp, PiggyBank } from "lucide-react";

export function InvoiceStats({ invoices }: { invoices: any[] }) {
  const totalNeto = invoices.reduce((acc, inv) => acc + inv.montoNeto, 0);
  const totalIva = invoices.reduce((acc, inv) => acc + inv.montoIva, 0);
  const totalRetencion = invoices.reduce(
    (acc, inv) => acc + inv.montoRetencion,
    0,
  );
  const totalPagos = invoices.reduce((acc, inv) => acc + inv.montoTotal, 0);

  const formatMoney = (amount: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
    }).format(amount);
  };

  const statCards = [
    {
      label: "Total Pagos",
      value: totalPagos,
      icon: <Wallet className="h-4 w-4 text-primary" />,
      color: "text-primary",
    },
    {
      label: "Total Neto",
      value: totalNeto,
      icon: <Receipt className="h-4 w-4 text-muted-foreground" />,
      color: "text-foreground",
    },
    {
      label: "Total IVA",
      value: totalIva,
      icon: <TrendingUp className="h-4 w-4 text-[var(--status-info)]" />,
      color: "text-[var(--status-info)]",
    },
    {
      label: "Retenciones",
      value: totalRetencion,
      icon: <PiggyBank className="h-4 w-4 text-[var(--status-warning)]" />,
      color: "text-[var(--status-warning)]",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {statCards.map((stat, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.1 }}
        >
          <Card className="border-border/50 shadow-sm overflow-hidden relative">
            <CardContent className="p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  {stat.label}
                </p>
                <div className="p-2 bg-muted/50 rounded-md">{stat.icon}</div>
              </div>
              <p className={`text-xl font-bold tracking-tight ${stat.color}`}>
                {formatMoney(stat.value)}
              </p>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  );
}
