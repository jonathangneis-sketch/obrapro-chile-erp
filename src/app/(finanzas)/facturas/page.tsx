"use client";

import { useState } from "react";
import { InvoiceForm } from "@/components/finance/InvoiceForm";
import { InvoiceList } from "@/components/finance/InvoiceList";
import { InvoiceStats } from "@/components/finance/InvoiceStats";

export default function FacturasPage() {
  const [invoices, setInvoices] = useState<any[]>([]);

  const handleInvoiceCreated = (newInvoice: any) => {
    setInvoices((prev) => [newInvoice, ...prev]);
  };

  return (
    <div className="flex flex-col gap-6 p-6 md:p-8 w-full max-w-7xl mx-auto min-h-screen bg-background">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">
          Finanzas & Facturación
        </h1>
        <p className="text-muted-foreground">
          Gestiona la creación de facturas, retenciones e IVA.
        </p>
      </div>

      <InvoiceStats invoices={invoices} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <InvoiceForm onInvoiceCreated={handleInvoiceCreated} />
        </div>
        <div className="lg:col-span-2">
          <InvoiceList invoices={invoices} />
        </div>
      </div>
    </div>
  );
}
